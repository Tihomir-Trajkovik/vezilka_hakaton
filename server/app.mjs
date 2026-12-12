import express from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { extractText } from 'unpdf';
import {
  createDb,
  publicUser,
  passwordHash,
  passwordMatches,
  decodeMaterial,
  topicStats,
} from './db.mjs';
import {
  generate,
  chat,
  configured,
  validateContent,
  draftNetworkIntro,
  ocrDocumentBase64,
} from './ai.mjs';
import { demoPackage } from './demo.mjs';
import {
  computeMatches,
  getProfileDetails,
  getStudentReadiness,
  mergeUniqueTags,
  refreshUserEmbedding,
} from './network.mjs';

const fail = (status, message) => {
  const e = Error(message);
  e.status = status;
  throw e;
};
const text = (value, min = 1, max = 200) =>
  typeof value === 'string' && value.trim().length >= min && value.length <= max;
const hash = (token) => createHash('sha256').update(token).digest('hex');
const normalize = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toLocaleLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[−–]/g, '-');
export function createApp({ db = createDb() } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.locals.db = db;
  app.use((req, res, next) => {
    if (req.path === '/api/extract-document') {
      if (req.is('application/octet-stream')) {
        return express.raw({ type: 'application/octet-stream', limit: '51mb' })(req, res, next);
      }
      return express.json({ limit: '70mb' })(req, res, next);
    }
    return express.json({ limit: '3mb' })(req, res, next);
  });
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy':
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'",
    });
    if (req.path.startsWith('/api')) res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin) {
      try {
        if (new URL(req.headers.origin).host !== req.headers.host)
          return res.status(403).json({ error: 'forbidden' });
      } catch {
        return res.status(403).json({ error: 'forbidden' });
      }
    }
    next();
  });
  const rate = new Map();
  function limit(req, category, max, windowMs) {
    const key = category + req.ip;
    const now = Date.now();
    let bucket = rate.get(key);
    if (!bucket || bucket.until < now) {
      bucket = { count: 0, until: now + windowMs };
      rate.set(key, bucket);
    }
    if (++bucket.count > max) fail(429, 'rate_limit');
    if (rate.size > 10000) for (const [k, v] of rate) if (v.until < now) rate.delete(k);
  }
  const cookie = (token, age = 604800) =>
    `eduai_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${age}${process.env.COOKIE_SECURE === 'true' ? '; Secure' : ''}`;
  function session(req, res, user) {
    const old = req.headers.cookie?.match(/(?:^|;\s*)eduai_session=([^;]+)/)?.[1];
    if (old) db.prepare('DELETE FROM sessions WHERE token=?').run(hash(old));
    const token = randomBytes(32).toString('hex');
    db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(
      hash(token),
      user.id,
      Date.now() + 7 * 86400000,
    );
    res.setHeader('Set-Cookie', cookie(token));
    res.json({ user: publicUser(user) });
  }
  app.get('/api/health', (_req, res) => res.json({ ok: true, aiConfigured: configured() }));
  app.post('/api/auth/register', (req, res) => {
    limit(req, 'auth', 30, 900000);
    const { name, email, password, role = 'student', lang = 'mk' } = req.body;
    if (
      !text(name, 2, 80) ||
      !text(email, 3, 254) ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      !text(password, 8, 128) ||
      !['teacher', 'student'].includes(role) ||
      !['mk', 'sq', 'en'].includes(lang)
    )
      fail(400, 'validation');
    const address = email.toLowerCase().trim();
    if (db.prepare('SELECT id FROM users WHERE email=?').get(address)) fail(409, 'email_exists');
    const result = db
      .prepare('INSERT INTO users(name,email,password,role,lang) VALUES(?,?,?,?,?)')
      .run(name.trim(), address, passwordHash(password), role, lang);
    session(req, res, db.prepare('SELECT * FROM users WHERE id=?').get(result.lastInsertRowid));
  });
  app.post('/api/auth/login', (req, res) => {
    limit(req, 'auth', 30, 900000);
    const { email, password } = req.body;
    if (!text(email, 3, 254) || !text(password, 1, 128)) fail(400, 'validation');
    const user = db.prepare('SELECT * FROM users WHERE email=?').get(email.toLowerCase().trim());
    if (!user || !passwordMatches(password, user.password) || !user.active)
      fail(401, 'invalid_credentials');
    session(req, res, user);
  });
  app.post('/api/auth/demo', (req, res) => {
    limit(req, 'auth', 30, 900000);
    if (!['teacher', 'student'].includes(req.body.role)) fail(400, 'validation');
    const user = db
      .prepare('SELECT * FROM users WHERE id=?')
      .get(req.body.role === 'teacher' ? 1 : 2);
    if (!user.active) fail(403, 'forbidden');
    session(req, res, user);
  });
  app.use('/api', (req, res, next) => {
    const token = req.headers.cookie?.match(/(?:^|;\s*)eduai_session=([^;]+)/)?.[1];
    if (!token) return res.status(401).json({ error: 'unauthorized' });
    const user = db
      .prepare(
        'SELECT u.* FROM users u JOIN sessions s ON u.id=s.user_id WHERE s.token=? AND s.expires>? AND u.active=1',
      )
      .get(hash(token), Date.now());
    if (!user) return res.status(401).json({ error: 'unauthorized' });
    req.user = user;
    req.token = token;
    next();
  });
  const teacher = (req) => {
    if (req.user.role !== 'teacher') fail(403, 'forbidden');
  };
  const student = (req) => {
    if (req.user.role !== 'student') fail(403, 'forbidden');
  };
  function courseAccess(req, id, write = false) {
    const c = db.prepare('SELECT * FROM courses WHERE id=?').get(Number(id));
    if (!c) fail(404, 'not_found');
    if (write) {
      teacher(req);
      if (c.owner !== req.user.id) fail(403, 'forbidden');
    } else if (
      req.user.role === 'teacher'
        ? c.owner !== req.user.id
        : !db
            .prepare('SELECT 1 FROM enrollments WHERE course_id=? AND user_id=?')
            .get(c.id, req.user.id)
    )
      fail(403, 'forbidden');
    return c;
  }
  function materialAccess(req, id, write = false) {
    const m = db.prepare('SELECT * FROM materials WHERE id=?').get(Number(id));
    if (!m) fail(404, 'not_found');
    courseAccess(req, m.course_id, write);
    if (
      req.user.role === 'student' &&
      (!m.shared || (m.target_user && m.target_user !== req.user.id))
    )
      fail(403, 'forbidden');
    return m;
  }
  function attemptsFor(req) {
    return req.user.role === 'teacher'
      ? db
          .prepare(
            'SELECT a.*,u.name FROM attempts a JOIN users u ON u.id=a.user_id JOIN courses c ON c.id=a.course_id WHERE c.owner=? ORDER BY a.id DESC',
          )
          .all(req.user.id)
      : db.prepare('SELECT * FROM attempts WHERE user_id=? ORDER BY id DESC').all(req.user.id);
  }
  app.post('/api/auth/logout', (req, res) => {
    db.prepare('DELETE FROM sessions WHERE token=?').run(hash(req.token));
    res.setHeader('Set-Cookie', cookie('', 0));
    res.json({ ok: true });
  });
  app.get('/api/state', (req, res) => {
    const isTeacher = req.user.role === 'teacher';
    const courses = db
      .prepare(
        `SELECT c.*,EXISTS(SELECT 1 FROM enrollments e WHERE e.course_id=c.id AND e.user_id=?) AS enrolled,(SELECT COUNT(*) FROM enrollments e WHERE e.course_id=c.id) AS students,(SELECT COUNT(*) FROM materials m WHERE m.course_id=c.id AND m.target_user IS NULL ${isTeacher ? '' : 'AND m.shared=1'}) AS materials FROM courses c ${isTeacher ? 'WHERE c.owner=?' : ''} ORDER BY c.id`,
      )
      .all(...(isTeacher ? [req.user.id, req.user.id] : [req.user.id]))
      .map((c) => ({ ...c, enrolled: Boolean(c.enrolled) }));
    const materials = (
      isTeacher
        ? db
            .prepare(
              'SELECT * FROM materials WHERE owner=? AND target_user IS NULL ORDER BY id DESC',
            )
            .all(req.user.id)
        : db
            .prepare(
              'SELECT m.* FROM materials m JOIN enrollments e ON e.course_id=m.course_id AND e.user_id=? WHERE m.shared=1 AND (m.target_user IS NULL OR m.target_user=?) ORDER BY m.id DESC',
            )
            .all(req.user.id, req.user.id)
    ).map((m) => decodeMaterial(m, !isTeacher));
    const attempts = attemptsFor(req);
    const topics = courses
      .filter((c) => isTeacher || c.enrolled)
      .map((c) => ({
        course_id: c.id,
        title: c.title,
        title_sq: c.title_sq,
        title_en: c.title_en || c.title,
        ...topicStats(attempts.filter((a) => a.course_id === c.id)),
      }));
    const users = isTeacher
      ? db
          .prepare(
            'SELECT DISTINCT u.id,u.name,u.email,u.role,u.lang,u.active FROM users u LEFT JOIN enrollments e ON e.user_id=u.id LEFT JOIN courses c ON c.id=e.course_id WHERE c.owner=? OR u.id=? ORDER BY u.id',
          )
          .all(req.user.id, req.user.id)
      : [];
    const readiness = isTeacher ? null : getStudentReadiness(db, req.user.id);
    res.json({
      user: publicUser(req.user),
      courses,
      materials,
      attempts: attempts.map(({ answers, feedback, ...a }) => a),
      topics,
      readiness,
      users,
      aiConfigured: configured(),
    });
  });
  app.post('/api/courses', (req, res) => {
    teacher(req);
    const {
      title,
      title_sq,
      title_en,
      description,
      description_sq,
      description_en,
      subject,
      level,
    } = req.body;
    if (
      !text(title, 1, 100) ||
      !text(title_sq, 1, 100) ||
      !text(title_en, 1, 100) ||
      !text(description, 1, 500) ||
      !text(description_sq, 1, 500) ||
      !text(description_en, 1, 500) ||
      !['math', 'code', 'bio', 'history'].includes(subject) ||
      !['primary', 'secondary', 'university'].includes(level)
    )
      fail(400, 'validation');
    const id = db
      .prepare(
        'INSERT INTO courses(owner,title,title_sq,title_en,description,description_sq,description_en,subject,level,color) VALUES(?,?,?,?,?,?,?,?,?,?)',
      )
      .run(
        req.user.id,
        title,
        title_sq,
        title_en,
        description,
        description_sq,
        description_en,
        subject,
        level,
        { math: 'green', code: 'peach', bio: 'lavender', history: 'yellow' }[subject],
      ).lastInsertRowid;
    res.status(201).json({ id: Number(id) });
  });
  app.patch('/api/courses/:id', (req, res) => {
    const course = courseAccess(req, req.params.id, true);
    const values = { ...course, ...req.body };
    if (
      !['title', 'title_sq', 'title_en'].every((k) => text(values[k], 1, 100)) ||
      !['description', 'description_sq', 'description_en'].every((k) => text(values[k], 1, 500))
    )
      fail(400, 'validation');
    db.prepare(
      'UPDATE courses SET title=?,title_sq=?,title_en=?,description=?,description_sq=?,description_en=? WHERE id=?',
    ).run(
      values.title,
      values.title_sq,
      values.title_en,
      values.description,
      values.description_sq,
      values.description_en,
      course.id,
    );
    res.json({ ok: true });
  });
  app.post('/api/courses/:id/enroll', (req, res) => {
    student(req);
    const course = db.prepare('SELECT id FROM courses WHERE id=?').get(Number(req.params.id));
    if (!course) fail(404, 'not_found');
    if (req.body.leave)
      db.prepare('DELETE FROM enrollments WHERE user_id=? AND course_id=?').run(
        req.user.id,
        course.id,
      );
    else db.prepare('INSERT OR IGNORE INTO enrollments VALUES(?,?)').run(req.user.id, course.id);
    res.json({ ok: true });
  });
  function configFor(body, course) {
    const config = {
      ...body,
      difficulty: body.difficulty || 'intermediate',
      subject: course.subject,
      course_id: String(course.id),
    };
    if (
      !text(config.topic, 3, 160) ||
      !['mk', 'sq', 'en'].includes(config.lang) ||
      !['primary', 'secondary', 'university'].includes(config.level) ||
      !['beginner', 'intermediate', 'advanced'].includes(config.difficulty) ||
      !Number.isInteger(Number(config.grade)) ||
      Number(config.grade) < 1 ||
      Number(config.grade) > 12 ||
      !Number.isInteger(Number(config.duration)) ||
      Number(config.duration) < 15 ||
      Number(config.duration) > 180 ||
      (config.curriculum && !text(config.curriculum, 0, 16000)) ||
      (config.instructions && !text(config.instructions, 0, 2000))
    )
      fail(400, 'validation');
    return config;
  }

  app.post('/api/extract-document', async (req, res) => {
    limit(req, 'upload', 30, 60000);
    const MAX_BYTES = 50 * 1024 * 1024;
    let filename = '';
    let mimeType = '';
    let buffer = null;

    if (Buffer.isBuffer(req.body)) {
      try {
        filename = decodeURIComponent(String(req.headers['x-file-name'] || 'upload'));
      } catch {
        filename = String(req.headers['x-file-name'] || 'upload');
      }
      mimeType = String(req.headers['x-file-type'] || '').toLowerCase();
      buffer = req.body;
    } else {
      const { filename: bodyName, dataBase64, mimeType: bodyMime } = req.body || {};
      if (!text(bodyName, 1, 200) || typeof dataBase64 !== 'string' || !dataBase64.trim()) {
        fail(400, 'validation');
      }
      filename = bodyName.trim();
      mimeType = String(bodyMime || '').toLowerCase();
      const cleanB64 = dataBase64.includes(',') ? dataBase64.split(',').pop() : dataBase64;
      buffer = Buffer.from(cleanB64, 'base64');
    }

    if (!filename || !buffer || !buffer.length) fail(400, 'validation');
    if (buffer.length > MAX_BYTES) fail(400, 'file_too_large');

    const lower = filename.trim().toLowerCase();
    const isPdf = lower.endsWith('.pdf') || mimeType === 'application/pdf';
    const imageMimes = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.bmp': 'image/bmp',
    };
    const imgExt = Object.keys(imageMimes).find((ext) => lower.endsWith(ext));
    const isImage = Boolean(imgExt) || mimeType.startsWith('image/');

    if (isPdf) {
      let extracted = '';
      let pages = 1;
      let method = 'pdf';
      try {
        const parsed = await extractText(new Uint8Array(buffer), { mergePages: true });
        extracted = String(parsed?.text || '').trim();
        pages = Number(parsed?.totalPages) || 1;
      } catch {
        extracted = '';
      }
      if (extracted.length < 20 && configured() && buffer.length <= 15 * 1024 * 1024) {
        const ocrText = await ocrDocumentBase64(buffer.toString('base64'), 'application/pdf');
        if (ocrText) {
          extracted = ocrText;
          method = 'paddleocr-v8';
        }
      }
      if (!extracted) {
        extracted = `[PDF attached: ${filename} (${(buffer.length / (1024 * 1024)).toFixed(2)} MB)]`;
      }
      return res.json({
        text: extracted.slice(0, 16000),
        pages,
        method,
        truncated: extracted.length > 16000,
      });
    }

    if (isImage) {
      let extracted = '';
      let method = 'file';
      if (configured() && buffer.length <= 15 * 1024 * 1024) {
        const imgMime = mimeType.startsWith('image/') ? mimeType : imageMimes[imgExt] || 'image/png';
        const ocrText = await ocrDocumentBase64(buffer.toString('base64'), imgMime);
        if (ocrText) {
          extracted = ocrText;
          method = 'paddleocr-v8';
        }
      }
      if (!extracted) {
        extracted = `[Image attached: ${filename} (${Math.max(1, Math.round(buffer.length / 1024))} KB)]`;
      }
      return res.json({
        text: extracted.slice(0, 16000),
        pages: 1,
        method,
        truncated: extracted.length > 16000,
      });
    }

    // Any other file type: read UTF-8 text if mostly printable, otherwise attach reference summary
    const sample = buffer.subarray(0, Math.min(buffer.length, 65536));
    let nullBytes = 0;
    for (let i = 0; i < sample.length; i++) {
      if (sample[i] === 0) nullBytes++;
    }
    const isLikelyText = nullBytes === 0;
    if (isLikelyText) {
      const fullText = buffer.toString('utf8').replace(/\u0000/g, '').trim();
      if (fullText) {
        return res.json({
          text: fullText.slice(0, 16000),
          pages: 1,
          method: 'text',
          truncated: fullText.length > 16000,
        });
      }
    }

    const sizeLabel =
      buffer.length >= 1024 * 1024
        ? `${(buffer.length / (1024 * 1024)).toFixed(2)} MB`
        : `${Math.max(1, Math.round(buffer.length / 1024))} KB`;
    res.json({
      text: `[Attached file: ${filename} (${sizeLabel})]`,
      pages: 1,
      method: 'file',
      truncated: false,
    });
  });
  function insertMaterial(owner, course, result, config, shared = 0, target = null) {
    const id = db
      .prepare(
        'INSERT INTO materials(owner,course_id,title,lang,shared,source,content,config,target_user) VALUES(?,?,?,?,?,?,?,?,?)',
      )
      .run(
        owner,
        course.id,
        result.title,
        config.lang,
        shared,
        result.source,
        JSON.stringify(result.content),
        JSON.stringify(config),
        target,
      ).lastInsertRowid;
    return db.prepare('SELECT * FROM materials WHERE id=?').get(id);
  }
  app.post('/api/generate', async (req, res) => {
    const course = courseAccess(req, req.body.course_id, true);
    limit(req, 'ai', 20, 60000);
    const config = configFor(req.body, course);
    const generated = await generate(config);
    res.status(201).json(decodeMaterial(insertMaterial(req.user.id, course, generated, config)));
  });
  app.patch('/api/materials/:id', (req, res) => {
    const m = materialAccess(req, req.params.id, true);
    const { title, content, shared } = req.body;
    if (!text(title, 1, 160) || ![0, 1].includes(shared)) fail(400, 'validation');
    try {
      validateContent(content);
    } catch {
      fail(400, 'validation');
    }
    db.prepare('UPDATE materials SET title=?,content=?,shared=? WHERE id=?').run(
      title,
      JSON.stringify(content),
      shared,
      m.id,
    );
    res.json(decodeMaterial(db.prepare('SELECT * FROM materials WHERE id=?').get(m.id)));
  });
  app.post('/api/materials/:id/regenerate', async (req, res) => {
    const m = materialAccess(req, req.params.id, true);
    limit(req, 'ai', 20, 60000);
    const section = req.body.section;
    if (!['lesson', 'exercises', 'quiz', 'notes'].includes(section)) fail(400, 'validation');
    const course = courseAccess(req, m.course_id, true);
    const config = configFor({ ...JSON.parse(m.config), ...req.body.config }, course);
    const generated = await generate(config);
    const result = decodeMaterial(m);
    result.content[section] = generated.content[section];
    result.source = generated.source;
    result.config = config;
    db.prepare('UPDATE materials SET content=?,source=?,config=? WHERE id=?').run(
      JSON.stringify(result.content),
      result.source,
      JSON.stringify(config),
      m.id,
    );
    res.json(result);
  });
  app.post('/api/materials/:id/submit', (req, res) => {
    student(req);
    limit(req, 'submit', 30, 60000);
    const m = materialAccess(req, req.params.id);
    const { answers, duration } = req.body;
    const allQuestions = JSON.parse(m.content).quiz;
    const quiz = req.body.kind === 'exercise' ? allQuestions.slice(0, 1) : allQuestions;
    if (
      !answers ||
      typeof answers !== 'object' ||
      Array.isArray(answers) ||
      !Number.isInteger(duration) ||
      duration < 0 ||
      duration > 86400 ||
      !quiz.every((q, i) => text(answers[i], 1, 1000))
    )
      fail(400, 'validation');
    const feedback = quiz.map((q, i) => ({
      correct: normalize(answers[i]) === normalize(q.answer),
      answer: q.answer,
      explanation: q.explanation,
      difficulty: q.difficulty,
    }));
    const total = quiz.reduce((s, q) => s + q.points, 0);
    const score = Math.round(
      (100 * quiz.reduce((s, q, i) => s + (feedback[i].correct ? q.points : 0), 0)) / total,
    );
    const config = JSON.parse(m.config);
    db.prepare(
      'INSERT INTO attempts(user_id,material_id,course_id,title,score,duration,difficulty,answers,feedback) VALUES(?,?,?,?,?,?,?,?,?)',
    ).run(
      req.user.id,
      m.id,
      m.course_id,
      (req.body.kind === 'exercise'
        ? m.lang === 'sq'
          ? 'Ushtrim: '
          : m.lang === 'en'
            ? 'Exercise: '
            : 'Вежба: '
        : '') + m.title,
      score,
      duration,
      config.difficulty || 'intermediate',
      JSON.stringify(answers),
      JSON.stringify(feedback),
    );
    res.json({ score, feedback });
  });
  app.post('/api/practice/:id', async (req, res) => {
    student(req);
    const course = courseAccess(req, req.params.id);
    limit(req, 'ai', 20, 60000);
    const attempts = db
      .prepare('SELECT * FROM attempts WHERE user_id=? AND course_id=? ORDER BY id DESC')
      .all(req.user.id, course.id);
    const stats = topicStats(attempts);
    const config = {
      subject: course.subject,
      course_id: String(course.id),
      topic:
        req.body.lang === 'sq'
          ? course.title_sq
          : req.body.lang === 'en'
            ? course.title_en
            : course.title,
      lang: ['mk', 'sq', 'en'].includes(req.body.lang) ? req.body.lang : 'mk',
      level: course.level,
      grade: '1',
      duration: '30',
      difficulty: stats.difficulty,
      instructions: `Personalized practice: focus on ${stats.difficulty} tasks. Recent average ${stats.score}%, repeated errors ${stats.mistakes}. Provide a worked example and practice at the selected difficulty.`,
    };
    const generated = await generate(config);
    if (generated.source === 'demo') {
      const base = demoPackage(config);
      const index = ['beginner', 'intermediate', 'advanced'].indexOf(stats.difficulty);
      generated.content.quiz = base.content.quiz.filter((q, i) => i <= index);
      generated.content.notes = base.content.notes;
    }
    res.json(
      decodeMaterial(insertMaterial(course.owner, course, generated, config, 1, req.user.id), true),
    );
  });
  app.get('/api/chat/sessions', (req, res) => {
    const rows = db
      .prepare(
        `SELECT cs.*,
                c.title AS course_title,
                c.title_sq AS course_title_sq, c.title_en AS course_title_en,
                (SELECT COUNT(*) FROM chat_messages cm WHERE cm.session_id = cs.id) AS message_count,
                (SELECT content FROM chat_messages cm WHERE cm.session_id = cs.id ORDER BY cm.id DESC LIMIT 1) AS last_message
         FROM chat_sessions cs
         LEFT JOIN courses c ON c.id = cs.course_id
         WHERE cs.user_id = ?
         ORDER BY cs.updated_at DESC, cs.id DESC
         LIMIT 40`,
      )
      .all(req.user.id);
    res.json(rows);
  });

  app.get('/api/chat/sessions/:id', (req, res) => {
    const id = Number(req.params.id);
    const sessionRow = db.prepare('SELECT * FROM chat_sessions WHERE id=?').get(id);
    if (!sessionRow) fail(404, 'not_found');
    if (sessionRow.user_id !== req.user.id) fail(403, 'forbidden');
    const msgs = db
      .prepare('SELECT * FROM chat_messages WHERE session_id=? ORDER BY id ASC')
      .all(id)
      .map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        source: m.source || undefined,
        groundingStatus: m.grounding_status || undefined,
        citations: (() => {
          try {
            return JSON.parse(m.citations || '[]');
          } catch {
            return [];
          }
        })(),
        profileSignals: (() => {
          try {
            return JSON.parse(m.profile_signals || '{}');
          } catch {
            return {};
          }
        })(),
        created_at: m.created_at,
      }));
    res.json({ session: sessionRow, messages: msgs });
  });

  app.delete('/api/chat/sessions/:id', (req, res) => {
    const id = Number(req.params.id);
    const sessionRow = db.prepare('SELECT * FROM chat_sessions WHERE id=?').get(id);
    if (!sessionRow) fail(404, 'not_found');
    if (sessionRow.user_id !== req.user.id) fail(403, 'forbidden');
    db.prepare('DELETE FROM chat_sessions WHERE id=?').run(id);
    res.json({ ok: true });
  });

  app.post('/api/chat', async (req, res) => {
    limit(req, 'ai', 20, 60000);
    const { messages, lang, course_id, mode = 'socratic', session_id } = req.body;
    if (
      !['mk', 'sq', 'en'].includes(lang) ||
      !['socratic', 'direct'].includes(mode) ||
      !Array.isArray(messages) ||
      !messages.length ||
      messages.length > 12 ||
      !messages.every((m) => ['user', 'assistant'].includes(m.role) && text(m.content, 1, 12000))
    )
      fail(400, 'validation');

    const isTeacher = req.user.role === 'teacher';
    const selectedCourseId = course_id ? Number(course_id) : null;
    const courses = isTeacher
      ? db.prepare('SELECT * FROM courses WHERE owner=?').all(req.user.id)
      : db
          .prepare(
            'SELECT c.* FROM courses c JOIN enrollments e ON e.course_id=c.id WHERE e.user_id=?',
          )
          .all(req.user.id);
    const allowedIds = new Set(courses.map((c) => c.id));
    const safeCourseId =
      selectedCourseId && allowedIds.has(selectedCourseId) ? selectedCourseId : null;
    let materials = isTeacher
      ? db.prepare('SELECT * FROM materials WHERE owner=? AND target_user IS NULL').all(req.user.id)
      : db
          .prepare(
            'SELECT m.* FROM materials m JOIN enrollments e ON e.course_id=m.course_id AND e.user_id=? WHERE m.shared=1 AND (m.target_user IS NULL OR m.target_user=?)',
          )
          .all(req.user.id, req.user.id);
    if (safeCourseId) {
      materials = materials.filter((m) => m.course_id === safeCourseId);
    }

    // Resolve or create persistent chat session for this user
    let activeSessionId = session_id ? Number(session_id) : null;
    let activeSessionTitle = '';
    const lastUserMessage =
      [...messages]
        .reverse()
        .find((m) => m.role === 'user')
        ?.content?.trim() || '';
    if (activeSessionId) {
      const existing = db.prepare('SELECT * FROM chat_sessions WHERE id=?').get(activeSessionId);
      if (!existing || existing.user_id !== req.user.id) fail(403, 'forbidden');
      activeSessionTitle = existing.title;
    } else {
      activeSessionTitle =
        lastUserMessage.replace(/\s+/g, ' ').slice(0, 56) +
        (lastUserMessage.length > 56 ? '…' : '');
      const created = db
        .prepare('INSERT INTO chat_sessions(user_id,course_id,title,mode) VALUES(?,?,?,?)')
        .run(req.user.id, safeCourseId, activeSessionTitle || 'Chat', mode);
      activeSessionId = Number(created.lastInsertRowid);
    }

    const result = await chat(
      messages.map(({ role, content }) => ({ role, content })),
      lang,
      req.user.role,
      {
        materials,
        courses,
        mode,
        userProfile: publicUser(req.user),
        studentReadiness: isTeacher ? null : getStudentReadiness(db, req.user.id),
      },
    );

    // Save the latest user turn + assistant response to the persistent conversation
    if (lastUserMessage) {
      db.prepare('INSERT INTO chat_messages(session_id,role,content) VALUES(?,?,?)').run(
        activeSessionId,
        'user',
        lastUserMessage,
      );
    }
    db.prepare(
      'INSERT INTO chat_messages(session_id,role,content,source,grounding_status,citations,profile_signals) VALUES(?,?,?,?,?,?,?)',
    ).run(
      activeSessionId,
      'assistant',
      result.content,
      result.source || null,
      result.groundingStatus || null,
      JSON.stringify(result.citations || []),
      JSON.stringify(result.profileSignals || {}),
    );
    db.prepare(
      "UPDATE chat_sessions SET course_id=?,mode=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?",
    ).run(safeCourseId, mode, activeSessionId);

    // Transparently enrich the student's living profile summary, tags, and embedding
    const signals = result.profileSignals || {};
    const hasProfileUpdate =
      signals.detectedInterests?.length ||
      signals.beyondCurriculumTopics?.length ||
      signals.detectedHelpNeeds?.length ||
      signals.updatedProfileSummary;
    if (hasProfileUpdate && req.user.role === 'student') {
      const nextInterests = mergeUniqueTags(req.user.interests, signals.detectedInterests || []);
      const nextBeyond = mergeUniqueTags(
        req.user.beyond_curriculum,
        signals.beyondCurriculumTopics || [],
      );
      const nextNeeds = mergeUniqueTags(req.user.help_needs, signals.detectedHelpNeeds || []);
      const nextSummary =
        typeof signals.updatedProfileSummary === 'string' && signals.updatedProfileSummary.trim()
          ? signals.updatedProfileSummary.trim().slice(0, 500)
          : req.user.profile_summary || req.user.bio || '';
      db.prepare(
        'UPDATE users SET profile_summary=?,interests=?,beyond_curriculum=?,help_needs=?,summary_updated_at=? WHERE id=?',
      ).run(
        nextSummary,
        JSON.stringify(nextInterests),
        JSON.stringify(nextBeyond),
        JSON.stringify(nextNeeds),
        new Date().toISOString(),
        req.user.id,
      );
      await refreshUserEmbedding(db, req.user.id);
    }

    res.json({ ...result, sessionId: activeSessionId, sessionTitle: activeSessionTitle });
  });

  // -------------------- AI Networking ("Middleman") & Direct Messaging --------------------

  app.get('/api/network/profile', (req, res) => {
    const profile = getProfileDetails(db, req.user.id);
    if (!profile) fail(404, 'not_found');
    res.json(profile);
  });

  app.patch('/api/network/profile', async (req, res) => {
    const {
      bio,
      profile_summary,
      interests,
      beyond_curriculum,
      help_needs,
      office_hours,
      networking_opt_in,
    } = req.body;
    const nextBio = bio !== undefined ? String(bio).slice(0, 600) : req.user.bio || '';
    const nextSummary =
      profile_summary !== undefined
        ? String(profile_summary).trim().slice(0, 500)
        : req.user.profile_summary || req.user.bio || '';
    const nextOffice =
      office_hours !== undefined ? String(office_hours).slice(0, 120) : req.user.office_hours || '';
    const nextInterests =
      interests !== undefined
        ? JSON.stringify(mergeUniqueTags([], interests, 12))
        : req.user.interests || '[]';
    const nextBeyond =
      beyond_curriculum !== undefined
        ? JSON.stringify(mergeUniqueTags([], beyond_curriculum, 12))
        : req.user.beyond_curriculum || '[]';
    const nextNeeds =
      help_needs !== undefined
        ? JSON.stringify(mergeUniqueTags([], help_needs, 12))
        : req.user.help_needs || '[]';
    const nextOptIn =
      typeof networking_opt_in === 'boolean'
        ? networking_opt_in
          ? 1
          : 0
        : req.user.networking_opt_in;
    db.prepare(
      'UPDATE users SET bio=?,profile_summary=?,interests=?,beyond_curriculum=?,help_needs=?,office_hours=?,networking_opt_in=?,summary_updated_at=? WHERE id=?',
    ).run(
      nextBio,
      nextSummary,
      nextInterests,
      nextBeyond,
      nextNeeds,
      nextOffice,
      nextOptIn,
      new Date().toISOString(),
      req.user.id,
    );
    await refreshUserEmbedding(db, req.user.id);
    res.json(getProfileDetails(db, req.user.id));
  });

  app.get('/api/network/matches', (req, res) => {
    res.json(computeMatches(db, req.user.id));
  });

  app.post('/api/network/draft-intro', async (req, res) => {
    limit(req, 'ai', 20, 60000);
    const { to_user_id, match_type, reason, lang = 'mk' } = req.body;
    if (
      !Number.isInteger(Number(to_user_id)) ||
      !['peer_help', 'shared_interest', 'teacher_support', 'teacher_advanced'].includes(
        match_type,
      ) ||
      !text(reason, 2, 600) ||
      !['mk', 'sq', 'en'].includes(lang)
    )
      fail(400, 'validation');
    const target = db
      .prepare('SELECT * FROM users WHERE id=? AND active=1')
      .get(Number(to_user_id));
    if (!target) fail(404, 'not_found');
    const message = await draftNetworkIntro({
      fromUser: req.user,
      toUser: target,
      matchType: match_type,
      reason,
      lang,
    });
    res.json({ message });
  });

  app.get('/api/network/connections', (req, res) => {
    const rows = db
      .prepare(
        `SELECT c.*,
                u_from.name AS from_name, u_from.role AS from_role,
                u_to.name AS to_name, u_to.role AS to_role,
                (SELECT content FROM direct_messages dm WHERE dm.connection_id=c.id ORDER BY dm.id DESC LIMIT 1) AS last_message,
                (SELECT id FROM direct_messages dm WHERE dm.connection_id=c.id ORDER BY dm.id DESC LIMIT 1) AS last_message_id,
                (SELECT sender_id FROM direct_messages dm WHERE dm.connection_id=c.id ORDER BY dm.id DESC LIMIT 1) AS last_sender_id,
                (SELECT u.name FROM direct_messages dm JOIN users u ON u.id=dm.sender_id WHERE dm.connection_id=c.id ORDER BY dm.id DESC LIMIT 1) AS last_sender_name,
                (SELECT created_at FROM direct_messages dm WHERE dm.connection_id=c.id ORDER BY dm.id DESC LIMIT 1) AS last_message_at,
                (SELECT COUNT(*) FROM direct_messages dm WHERE dm.connection_id=c.id) AS message_count,
                (SELECT COUNT(*) FROM direct_messages dm WHERE dm.connection_id=c.id AND dm.sender_id != ? AND dm.read_at IS NULL) AS unread_count
         FROM connections c
         JOIN users u_from ON u_from.id = c.from_user_id
         JOIN users u_to ON u_to.id = c.to_user_id
         WHERE c.from_user_id = ? OR c.to_user_id = ?
         ORDER BY COALESCE((SELECT created_at FROM direct_messages dm WHERE dm.connection_id=c.id ORDER BY dm.id DESC LIMIT 1), c.created_at) DESC, c.id DESC`,
      )
      .all(req.user.id, req.user.id, req.user.id);
    res.json(rows);
  });

  app.post('/api/network/connections', (req, res) => {
    const { to_user_id, match_type, reason, initial_message } = req.body;
    const toId = Number(to_user_id);
    if (
      !Number.isInteger(toId) ||
      toId === req.user.id ||
      !['peer_help', 'shared_interest', 'teacher_support', 'teacher_advanced'].includes(
        match_type,
      ) ||
      !text(reason, 2, 600)
    )
      fail(400, 'validation');
    const target = db
      .prepare('SELECT id FROM users WHERE id=? AND active=1 AND networking_opt_in=1')
      .get(toId);
    if (!target) fail(404, 'not_found');

    let conn = db
      .prepare(
        `SELECT * FROM connections
         WHERE ((from_user_id=? AND to_user_id=?) OR (from_user_id=? AND to_user_id=?))
           AND match_type=?`,
      )
      .get(req.user.id, toId, toId, req.user.id, match_type);
    if (!conn) {
      const id = db
        .prepare(
          'INSERT INTO connections(from_user_id,to_user_id,match_type,reason,status) VALUES(?,?,?,?,?)',
        )
        .run(req.user.id, toId, match_type, reason.trim(), 'accepted').lastInsertRowid;
      conn = db.prepare('SELECT * FROM connections WHERE id=?').get(id);
    }
    if (text(initial_message, 1, 2000)) {
      db.prepare('INSERT INTO direct_messages(connection_id,sender_id,content) VALUES(?,?,?)').run(
        conn.id,
        req.user.id,
        initial_message.trim(),
      );
    }
    res.status(201).json(conn);
  });

  app.get('/api/network/connections/:id/messages', (req, res) => {
    const id = Number(req.params.id);
    const conn = db.prepare('SELECT * FROM connections WHERE id=?').get(id);
    if (!conn) fail(404, 'not_found');
    if (conn.from_user_id !== req.user.id && conn.to_user_id !== req.user.id)
      fail(403, 'forbidden');
    if (req.query.mark_read === '1') {
      db.prepare(
        "UPDATE direct_messages SET read_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE connection_id=? AND sender_id!=? AND read_at IS NULL",
      ).run(id, req.user.id);
    }
    const msgs = db
      .prepare(
        `SELECT dm.*, u.name AS sender_name, u.role AS sender_role
         FROM direct_messages dm
         JOIN users u ON u.id = dm.sender_id
         WHERE dm.connection_id = ?
         ORDER BY dm.id ASC`,
      )
      .all(id);
    res.json(msgs);
  });

  app.post('/api/network/connections/:id/read', (req, res) => {
    const id = Number(req.params.id);
    const conn = db.prepare('SELECT * FROM connections WHERE id=?').get(id);
    if (!conn) fail(404, 'not_found');
    if (conn.from_user_id !== req.user.id && conn.to_user_id !== req.user.id)
      fail(403, 'forbidden');
    db.prepare(
      "UPDATE direct_messages SET read_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE connection_id=? AND sender_id!=? AND read_at IS NULL",
    ).run(id, req.user.id);
    res.json({ ok: true });
  });

  app.post('/api/network/connections/:id/messages', (req, res) => {
    const id = Number(req.params.id);
    const conn = db.prepare('SELECT * FROM connections WHERE id=?').get(id);
    if (!conn) fail(404, 'not_found');
    if (conn.from_user_id !== req.user.id && conn.to_user_id !== req.user.id)
      fail(403, 'forbidden');
    if (!text(req.body.content, 1, 2000)) fail(400, 'validation');
    const mid = db
      .prepare('INSERT INTO direct_messages(connection_id,sender_id,content) VALUES(?,?,?)')
      .run(id, req.user.id, req.body.content.trim()).lastInsertRowid;
    const msg = db
      .prepare(
        `SELECT dm.*, u.name AS sender_name, u.role AS sender_role
         FROM direct_messages dm JOIN users u ON u.id = dm.sender_id WHERE dm.id = ?`,
      )
      .get(mid);
    res.status(201).json(msg);
  });
  app.patch('/api/profile', (req, res) => {
    const {
      name = req.user.name,
      email = req.user.email,
      lang = req.user.lang,
      student_id = req.user.student_id || '',
      avatar = req.user.avatar || '',
    } = req.body;
    if (
      !text(name, 2, 80) ||
      !text(email, 3, 254) ||
      !/^\S+@\S+\.\S+$/.test(email.trim()) ||
      !['mk', 'sq', 'en'].includes(lang) ||
      (student_id !== '' && !text(student_id, 1, 40)) ||
      (avatar !== '' &&
        (typeof avatar !== 'string' ||
          avatar.length > 2_100_000 ||
          !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(avatar)))
    )
      fail(400, 'validation');
    const normalizedEmail = email.trim().toLowerCase();
    if (
      db.prepare('SELECT id FROM users WHERE email=? AND id<>?').get(normalizedEmail, req.user.id)
    )
      fail(409, 'email_exists');
    db.prepare('UPDATE users SET name=?,email=?,lang=?,student_id=?,avatar=? WHERE id=?').run(
      name.trim(),
      normalizedEmail,
      lang,
      String(student_id).trim() || null,
      avatar || null,
      req.user.id,
    );
    res.json({ ok: true });
  });
  app.patch('/api/users/:id', (req, res) => {
    teacher(req);
    const id = Number(req.params.id);
    if (typeof req.body.active !== 'boolean') fail(400, 'validation');
    const target = db
      .prepare(
        "SELECT u.id FROM users u JOIN enrollments e ON e.user_id=u.id JOIN courses c ON c.id=e.course_id WHERE u.id=? AND c.owner=? AND u.role='student'",
      )
      .get(id, req.user.id);
    if (!target) fail(403, 'forbidden');
    db.prepare('UPDATE users SET active=? WHERE id=?').run(req.body.active ? 1 : 0, id);
    if (!req.body.active) db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);
    res.json({ ok: true });
  });
  app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));
  app.use(express.static(resolve('dist')));
  app.get('/{*path}', (_req, res) => res.sendFile(resolve('dist/index.html')));
  app.use((err, req, res, _next) => {
    if (!err.status) console.error('Request failed:', err.message);
    res.status(err.status || 500).json({ error: err.status ? err.message : 'request_failed' });
  });
  return app;
}
