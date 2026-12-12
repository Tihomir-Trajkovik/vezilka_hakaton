import { parseEmbedding, parseJsonList, publicUser, scoreToGrade, topicStats } from './db.mjs';
import { cosineSimilarity, getEmbedding, localEmbedding } from './ai.mjs';

function sharedTags(a, b) {
  const bMap = new Map(b.map((x) => [x.trim().toLowerCase(), x.trim()]));
  return a.filter((x) => bMap.has(x.trim().toLowerCase())).map((x) => x.trim());
}

function fuzzyOverlap(a, b) {
  const found = [];
  for (const itemB of b) {
    const bWords = new Set(itemB.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []);
    for (const itemA of a) {
      const aWords = new Set(itemA.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []);
      let overlap = itemA.trim().toLowerCase() === itemB.trim().toLowerCase();
      if (!overlap) {
        for (const w of aWords) {
          if (bWords.has(w)) {
            overlap = true;
            break;
          }
        }
      }
      if (overlap) {
        if (!found.includes(itemB)) found.push(itemB);
        break;
      }
    }
  }
  return found;
}

export function buildProfileText(user, readiness = null) {
  const strong = readiness
    ? readiness.courses.filter((c) => c.attempts > 0 && c.score >= 75).map((c) => c.title)
    : [];
  const weak = readiness
    ? readiness.courses.filter((c) => c.attempts > 0 && c.score < 65).map((c) => c.title)
    : [];
  return [
    user.role === 'teacher' ? 'Teacher / Mentor:' : 'Student:',
    user.profile_summary || user.bio || '',
    user.interests?.length ? `Interests: ${user.interests.join(', ')}.` : '',
    user.beyond_curriculum?.length
      ? `Beyond curriculum: ${user.beyond_curriculum.join(', ')}.`
      : '',
    user.help_needs?.length ? `Help needs: ${user.help_needs.join(', ')}.` : '',
    strong.length ? `Strong courses: ${strong.join(', ')}.` : '',
    weak.length ? `Weak courses: ${weak.join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export async function refreshUserEmbedding(db, userId) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) return null;
  const user = publicUser(row);
  const readiness = row.role === 'student' ? getStudentReadiness(db, userId) : null;
  const text = buildProfileText(user, readiness);
  const vec = await getEmbedding(text);
  db.prepare('UPDATE users SET profile_embedding = ? WHERE id = ?').run(
    JSON.stringify(vec),
    userId,
  );
  return vec;
}

export function getStudentReadiness(db, userId) {
  const courses = db
    .prepare(
      `SELECT c.*, u.name AS teacher_name
       FROM courses c
       JOIN enrollments e ON e.course_id = c.id
       JOIN users u ON u.id = c.owner
       WHERE e.user_id = ?
       ORDER BY c.id`,
    )
    .all(userId);
  const attempts = db
    .prepare('SELECT * FROM attempts WHERE user_id = ? ORDER BY id DESC')
    .all(userId);

  const courseSummaries = [];
  const scoredCourses = [];

  for (const c of courses) {
    const cAttempts = attempts.filter((a) => a.course_id === c.id);
    const stats = topicStats(cAttempts);
    if (stats.attempts > 0) scoredCourses.push(stats.score);
    courseSummaries.push({
      course_id: c.id,
      title: c.title,
      title_sq: c.title_sq,
      title_en: c.title_en,
      subject: c.subject,
      teacher_id: c.owner,
      teacher_name: c.teacher_name,
      score: stats.score,
      attempts: stats.attempts,
      mistakes: stats.mistakes,
      difficulty: stats.difficulty,
      predictedGrade: stats.predictedGrade,
      readyForExam: stats.readyForExam,
      status:
        stats.attempts === 0
          ? 'not_started'
          : stats.score >= 82
            ? 'mastered'
            : stats.score >= 65
              ? 'ready'
              : stats.score >= 45
                ? 'review'
                : 'gap',
    });
  }

  const overallReadiness = scoredCourses.length
    ? Math.round(scoredCourses.reduce((s, x) => s + x, 0) / scoredCourses.length)
    : 0;
  return {
    overallReadiness,
    predictedGrade: scoredCourses.length ? scoreToGrade(overallReadiness) : 5,
    readyForExam: scoredCourses.length > 0 && overallReadiness >= 65,
    assessedCourses: scoredCourses.length,
    totalCourses: courses.length,
    courses: courseSummaries,
  };
}

export function getProfileDetails(db, userId) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) return null;
  const user = publicUser(row);
  const readiness = row.role === 'student' ? getStudentReadiness(db, userId) : null;
  const strengths = readiness
    ? readiness.courses.filter((c) => c.attempts > 0 && c.score >= 75)
    : [];
  const gaps = readiness ? readiness.courses.filter((c) => c.attempts === 0 || c.score < 65) : [];
  return {
    ...user,
    strengths,
    gaps,
    readiness,
  };
}

export function computeMatches(db, userId) {
  const meRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!meRow) return { user: null, matches: [] };
  const me = publicUser(meRow);

  const rawUsers = db.prepare('SELECT * FROM users WHERE active = 1').all();
  const allUsers = rawUsers.map((r) => ({
    card: publicUser(r),
    storedVec: parseEmbedding(r.profile_embedding),
  }));
  const courses = db.prepare('SELECT * FROM courses ORDER BY id').all();
  const enrollments = db.prepare('SELECT * FROM enrollments').all();
  const allAttempts = db.prepare('SELECT * FROM attempts ORDER BY id DESC').all();
  const existingConns = db
    .prepare('SELECT * FROM connections WHERE from_user_id = ? OR to_user_id = ?')
    .all(userId, userId);

  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const connMap = new Map();
  for (const c of existingConns) {
    const otherId = c.from_user_id === userId ? c.to_user_id : c.from_user_id;
    connMap.set(`${otherId}:${c.match_type}`, { connectionId: c.id, status: c.status });
  }

  const studentCourseScores = new Map();
  const studentEnrolled = new Map();
  for (const e of enrollments) {
    if (!studentEnrolled.has(e.user_id)) studentEnrolled.set(e.user_id, new Set());
    studentEnrolled.get(e.user_id).add(e.course_id);
  }
  for (const { card: u } of allUsers) {
    if (u.role !== 'student') continue;
    const scoreMap = new Map();
    const uAttempts = allAttempts.filter((a) => a.user_id === u.id);
    const enrolledIds = studentEnrolled.get(u.id) || new Set();
    for (const cid of enrolledIds) {
      scoreMap.set(cid, topicStats(uAttempts.filter((a) => a.course_id === cid)));
    }
    studentCourseScores.set(u.id, scoreMap);
  }

  const meStoredVec = parseEmbedding(meRow.profile_embedding);
  const meFallbackVec = localEmbedding(buildProfileText(me), 512);
  const profileSimilarity = (otherCard, otherStoredVec) => {
    if (meStoredVec && otherStoredVec && meStoredVec.length === otherStoredVec.length) {
      return Math.max(0, cosineSimilarity(meStoredVec, otherStoredVec));
    }
    return Math.max(
      0,
      cosineSimilarity(meFallbackVec, localEmbedding(buildProfileText(otherCard), 512)),
    );
  };

  const matches = [];

  if (me.role === 'student') {
    const myScores = studentCourseScores.get(me.id) || new Map();
    const myNeeds = [];
    const myStrengths = [];
    for (const [cid, st] of myScores.entries()) {
      const c = courseMap.get(cid);
      const chatNeedMatch =
        c && fuzzyOverlap(me.help_needs || [], [c.title, c.title_sq, c.description]).length > 0;
      if (st.attempts === 0 || st.score < 65 || chatNeedMatch) {
        myNeeds.push({ cid, score: st.score, attempts: st.attempts, fromChat: chatNeedMatch });
      }
      if (st.attempts > 0 && st.score >= 75) myStrengths.push({ cid, score: st.score });
    }

    for (const { card: other, storedVec: otherVec } of allUsers) {
      if (other.id === me.id || !other.networking_opt_in) continue;
      const semSim = profileSimilarity(other, otherVec);

      if (other.role === 'student') {
        const otherScores = studentCourseScores.get(other.id) || new Map();

        // 1. Peer Knowledge Exchange (Needs <-> Strengths)
        const theyHelp = [];
        for (const need of myNeeds) {
          const os = otherScores.get(need.cid);
          if (os && os.attempts > 0 && os.score >= 75) {
            const c = courseMap.get(need.cid);
            theyHelp.push({
              courseId: need.cid,
              title: c?.title || '',
              title_sq: c?.title_sq || '',
              title_en: c?.title_en || '',
              myScore: need.score,
              theirScore: os.score,
            });
          }
        }
        const iHelp = [];
        for (const str of myStrengths) {
          const os = otherScores.get(str.cid);
          if (os && (os.attempts === 0 || os.score < 65)) {
            const c = courseMap.get(str.cid);
            iHelp.push({
              courseId: str.cid,
              title: c?.title || '',
              title_sq: c?.title_sq || '',
              title_en: c?.title_en || '',
              myScore: str.score,
              theirScore: os.score,
            });
          }
        }

        if (theyHelp.length || iHelp.length) {
          const isMutual = theyHelp.length > 0 && iHelp.length > 0;
          const score = Math.min(
            99,
            Math.round(
              70 + theyHelp.length * 10 + iHelp.length * 6 + (isMutual ? 10 : 0) + semSim * 8,
            ),
          );
          const mkParts = [];
          const sqParts = [];
          if (theyHelp.length) {
            mkParts.push(
              `${other.name} има високо ниво и може да ти помогне со ${theyHelp.map((x) => `${x.title} (${x.theirScore}%)`).join(', ')}`,
            );
            sqParts.push(
              `${other.name} ka nivel të lartë dhe mund të të ndihmojë me ${theyHelp.map((x) => `${x.title_sq} (${x.theirScore}%)`).join(', ')}`,
            );
          }
          if (iHelp.length) {
            mkParts.push(
              `ти можеш да помогнеш со ${iHelp.map((x) => `${x.title} (${x.myScore}%)`).join(', ')}`,
            );
            sqParts.push(
              `ti mund të ndihmosh me ${iHelp.map((x) => `${x.title_sq} (${x.myScore}%)`).join(', ')}`,
            );
          }
          matches.push({
            matchType: 'peer_help',
            targetUser: other,
            score,
            semanticSimilarity: Math.round(semSim * 100),
            isMutual,
            theyCanHelpMe: theyHelp,
            iCanHelpThem: iHelp,
            sharedTags: sharedTags(me.interests, other.interests),
            reasonEn: `EduAI recommends connecting with ${other.name} for ${other.role === 'teacher' ? 'teacher guidance and mentorship' : 'shared interests and knowledge exchange'}. Compare the matching topics below before connecting.`,
            reasonMk: (isMutual ? 'Заемна размена на знаење: ' : '') + mkParts.join(' — ') + '.',
            reasonSq:
              (isMutual ? 'Shkëmbim i ndërsjellë njohurish: ' : '') + sqParts.join(' — ') + '.',
            connection: connMap.get(`${other.id}:peer_help`) || null,
          });
        }

        // 2. Shared Personal / Academic Interests + Summary Semantic Match
        const shared = sharedTags(me.interests, other.interests);
        if (shared.length > 0 || semSim >= 0.35) {
          const score = Math.min(98, Math.round(54 + shared.length * 12 + semSim * 32));
          matches.push({
            matchType: 'shared_interest',
            targetUser: other,
            score,
            semanticSimilarity: Math.round(semSim * 100),
            sharedTags: shared,
            reasonEn: `EduAI recommends connecting with ${other.name} for ${other.role === 'teacher' ? 'teacher guidance and mentorship' : 'shared interests and knowledge exchange'}. Compare the matching topics below before connecting.`,
            reasonMk: shared.length
              ? `Ти и ${other.name} делите слични интереси (${shared.join(', ')}) и компатибилен профил на учење.`
              : `Висока сличност на AI личните резимеа со ${other.name}.`,
            reasonSq: shared.length
              ? `Ti dhe ${other.name} ndani interesa të ngjashme (${shared.join(', ')}) dhe profil të përputhshëm.`
              : `Ngjashmëri e lartë e përmbledhjeve personale AI me ${other.name}.`,
            connection: connMap.get(`${other.id}:shared_interest`) || null,
          });
        }
      } else if (other.role === 'teacher') {
        // 3. Teacher Support (additional pointers on weak/unstarted courses or chat help_needs)
        const teacherCourseIds = new Set(
          courses.filter((c) => c.owner === other.id).map((c) => c.id),
        );
        const gapCourses = myNeeds
          .filter((n) => teacherCourseIds.has(n.cid))
          .map((n) => {
            const c = courseMap.get(n.cid);
            return {
              courseId: n.cid,
              title: c?.title || '',
              title_sq: c?.title_sq || '',
              title_en: c?.title_en || '',
              myScore: n.score,
              attempts: n.attempts,
            };
          });
        if (gapCourses.length) {
          const lowest = Math.min(...gapCourses.map((g) => g.myScore));
          const score = Math.min(97, Math.round(75 + (65 - lowest) * 0.28 + semSim * 8));
          matches.push({
            matchType: 'teacher_support',
            targetUser: other,
            score,
            semanticSimilarity: Math.round(semSim * 100),
            gapCourses,
            reasonEn: `EduAI recommends connecting with ${other.name} for ${other.role === 'teacher' ? 'teacher guidance and mentorship' : 'shared interests and knowledge exchange'}. Compare the matching topics below before connecting.`,
            reasonMk: `${other.name} ги предава курсевите каде ти требаат дополнителни насоки: ${gapCourses.map((g) => g.title).join(', ')}.`,
            reasonSq: `${other.name} jep mësim në kurset ku ke nevojë për udhëzime shtesë: ${gapCourses.map((g) => g.title_sq).join(', ')}.`,
            connection: connMap.get(`${other.id}:teacher_support`) || null,
          });
        }

        // 4. Teacher Advanced Mentorship (student wants higher knowledge beyond curriculum)
        const advOverlap = fuzzyOverlap(
          [...me.beyond_curriculum, ...me.interests, me.profile_summary || ''],
          other.beyond_curriculum,
        );
        if (advOverlap.length || (me.beyond_curriculum.length && semSim >= 0.3)) {
          const matchedTopics = advOverlap.length
            ? advOverlap
            : other.beyond_curriculum.slice(0, 2);
          const score = Math.min(99, Math.round(72 + matchedTopics.length * 8 + semSim * 16));
          matches.push({
            matchType: 'teacher_advanced',
            targetUser: other,
            score,
            semanticSimilarity: Math.round(semSim * 100),
            sharedTags: matchedTopics,
            studentCuriosity: me.beyond_curriculum,
            teacherMentorship: other.beyond_curriculum,
            reasonEn: `EduAI recommends connecting with ${other.name} for ${other.role === 'teacher' ? 'teacher guidance and mentorship' : 'shared interests and knowledge exchange'}. Compare the matching topics below before connecting.`,
            reasonMk: `Според твоето AI резиме, бараш напредно знаење надвор од програмата — ${other.name} менторира: ${matchedTopics.join(', ')}.`,
            reasonSq: `Sipas përmbledhjes tënde AI, kërkon njohuri të avancuara jashtë programit — ${other.name} mentoron: ${matchedTopics.join(', ')}.`,
            connection: connMap.get(`${other.id}:teacher_advanced`) || null,
          });
        }
      }
    }
  } else {
    // Teacher view: students needing pointers + students ready for advanced mentorship
    const teacherCourseIds = new Set(courses.filter((c) => c.owner === me.id).map((c) => c.id));
    for (const { card: other, storedVec: otherVec } of allUsers) {
      if (other.role !== 'student' || !other.networking_opt_in) continue;
      const otherScores = studentCourseScores.get(other.id) || new Map();
      const semSim = profileSimilarity(other, otherVec);

      const struggling = [];
      for (const [cid, st] of otherScores.entries()) {
        const c = courseMap.get(cid);
        const chatNeed =
          c &&
          fuzzyOverlap(other.help_needs || [], [c.title, c.title_sq, c.description]).length > 0;
        if (teacherCourseIds.has(cid) && ((st.attempts > 0 && st.score < 65) || chatNeed)) {
          struggling.push({
            courseId: cid,
            title: c?.title || '',
            title_sq: c?.title_sq || '',
            title_en: c?.title_en || '',
            studentScore: st.score,
          });
        }
      }
      if (struggling.length) {
        const lowest = Math.min(...struggling.map((s) => s.studentScore));
        matches.push({
          matchType: 'teacher_support',
          targetUser: other,
          score: Math.min(98, Math.round(77 + (65 - lowest) * 0.35 + semSim * 8)),
          semanticSimilarity: Math.round(semSim * 100),
          gapCourses: struggling,
          reasonEn: `EduAI recommends connecting with ${other.name} for ${other.role === 'teacher' ? 'teacher guidance and mentorship' : 'shared interests and knowledge exchange'}. Compare the matching topics below before connecting.`,
          reasonMk: `${other.name} има потреба од дополнителни насоки по: ${struggling.map((s) => `${s.title} (${s.studentScore}%)`).join(', ')}.`,
          reasonSq: `${other.name} ka nevojë për udhëzime shtesë në: ${struggling.map((s) => `${s.title_sq} (${s.studentScore}%)`).join(', ')}.`,
          connection: connMap.get(`${other.id}:teacher_support`) || null,
        });
      }

      const advOverlap = fuzzyOverlap(
        [...other.beyond_curriculum, ...other.interests, other.profile_summary || ''],
        me.beyond_curriculum,
      );
      if (advOverlap.length) {
        matches.push({
          matchType: 'teacher_advanced',
          targetUser: other,
          score: Math.min(99, Math.round(74 + advOverlap.length * 8 + semSim * 14)),
          semanticSimilarity: Math.round(semSim * 100),
          sharedTags: advOverlap,
          studentCuriosity: other.beyond_curriculum,
          reasonEn: `EduAI recommends connecting with ${other.name} for ${other.role === 'teacher' ? 'teacher guidance and mentorship' : 'shared interests and knowledge exchange'}. Compare the matching topics below before connecting.`,
          reasonMk: `${other.name} бара подлабоко знаење надвор од програмата: ${advOverlap.join(', ')}.`,
          reasonSq: `${other.name} kërkon njohuri më të thella jashtë programit: ${advOverlap.join(', ')}.`,
          connection: connMap.get(`${other.id}:teacher_advanced`) || null,
        });
      }
    }
  }

  matches.sort((a, b) => b.score - a.score);
  return { user: me, matches };
}

export function mergeUniqueTags(existing, incoming, limit = 12) {
  const seen = new Set();
  const out = [];
  for (const item of [...parseJsonList(existing), ...parseJsonList(incoming)]) {
    const clean = item.trim();
    const key = clean.toLowerCase();
    if (clean.length >= 2 && clean.length <= 60 && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
      if (out.length >= limit) break;
    }
  }
  return out;
}
