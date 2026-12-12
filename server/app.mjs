import express from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import {
  createDb,
  publicUser,
  passwordHash,
  passwordMatches,
  decodeMaterial,
  topicStats,
} from './db.mjs';
import { generate, chat, configured, validateContent } from './ai.mjs';
import { demoPackage } from './demo.mjs';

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
  app.use(express.json({ limit: '3mb' }));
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
    res.json({
      user: publicUser(req.user),
      courses,
      materials,
      attempts: attempts.map(({ answers, feedback, ...a }) => a),
      topics,
      users,
      aiConfigured: configured(),
    });
  });
  app.post('/api/courses', (req, res) => {
    teacher(req);
    const { title, title_sq, title_en, description, description_sq, description_en, subject, level } = req.body;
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
    ).run(values.title, values.title_sq, values.title_en, values.description, values.description_sq, values.description_en, course.id);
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
    const config = { ...body, subject: course.subject, course_id: String(course.id) };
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
      (req.body.kind === 'exercise' ? (m.lang === 'sq' ? 'Ushtrim: ' : m.lang === 'en' ? 'Exercise: ' : 'Вежба: ') : '') + m.title,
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
      topic: req.body.lang === 'sq' ? course.title_sq : req.body.lang === 'en' ? course.title_en : course.title,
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
  app.post('/api/chat', async (req, res) => {
    limit(req, 'ai', 20, 60000);
    const { messages, lang } = req.body;
    if (
      !['mk', 'sq', 'en'].includes(lang) ||
      !Array.isArray(messages) ||
      !messages.length ||
      messages.length > 12 ||
      !messages.every((m) => ['user', 'assistant'].includes(m.role) && text(m.content, 1, 12000))
    )
      fail(400, 'validation');
    res.json(
      await chat(
        messages.map(({ role, content }) => ({ role, content })),
        lang,
        req.user.role,
      ),
    );
  });
  app.patch('/api/profile', (req, res) => {
    const { name, email, lang, student_id = '', avatar = '' } = req.body;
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
