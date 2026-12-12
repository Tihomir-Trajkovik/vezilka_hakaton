import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { demoPackage } from './demo.mjs';
export function passwordHash(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}
export function passwordMatches(password, stored) {
  try {
    const [salt, hash] = stored.split(':');
    return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(password, salt, 64));
  } catch {
    return false;
  }
}
export function createDb(path = process.env.DATABASE_PATH || './data/eduai.sqlite') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('teacher','student')),lang TEXT NOT NULL DEFAULT 'mk',active INTEGER NOT NULL DEFAULT 1,student_id TEXT,avatar TEXT);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS courses(id INTEGER PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),title TEXT NOT NULL,title_sq TEXT NOT NULL,title_en TEXT,description TEXT NOT NULL,description_sq TEXT NOT NULL,description_en TEXT,subject TEXT NOT NULL,level TEXT NOT NULL,color TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS enrollments(user_id INTEGER NOT NULL REFERENCES users(id),course_id INTEGER NOT NULL REFERENCES courses(id),PRIMARY KEY(user_id,course_id));
 CREATE TABLE IF NOT EXISTS materials(id INTEGER PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),course_id INTEGER NOT NULL REFERENCES courses(id),title TEXT NOT NULL,lang TEXT NOT NULL,shared INTEGER NOT NULL DEFAULT 0,source TEXT NOT NULL,content TEXT NOT NULL,config TEXT NOT NULL,target_user INTEGER REFERENCES users(id),created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
 CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),material_id INTEGER NOT NULL REFERENCES materials(id),course_id INTEGER NOT NULL REFERENCES courses(id),title TEXT NOT NULL,score INTEGER NOT NULL,duration INTEGER NOT NULL,difficulty TEXT NOT NULL,answers TEXT NOT NULL,feedback TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
 CREATE INDEX IF NOT EXISTS attempts_user_course ON attempts(user_id,course_id);
 CREATE INDEX IF NOT EXISTS materials_course ON materials(course_id);`);
  const userColumns = new Set(db.prepare('PRAGMA table_info(users)').all().map((column) => column.name));
  if (!userColumns.has('student_id')) db.exec('ALTER TABLE users ADD COLUMN student_id TEXT');
  if (!userColumns.has('avatar')) db.exec('ALTER TABLE users ADD COLUMN avatar TEXT');
  const courseColumns = new Set(db.prepare('PRAGMA table_info(courses)').all().map((column) => column.name));
  if (!courseColumns.has('title_en')) db.exec('ALTER TABLE courses ADD COLUMN title_en TEXT');
  if (!courseColumns.has('description_en')) db.exec('ALTER TABLE courses ADD COLUMN description_en TEXT');
  if (!db.prepare('SELECT id FROM users LIMIT 1').get()) seed(db);
  db.prepare("UPDATE courses SET title_en=CASE subject WHEN 'math' THEN 'Mathematics: The World of Numbers' WHEN 'code' THEN 'First Steps in Python' WHEN 'bio' THEN 'Biology: The Science of Life' WHEN 'history' THEN 'The Industrial Revolution' ELSE title END, description_en=CASE subject WHEN 'math' THEN 'From equations to new ways of thinking.' WHEN 'code' THEN 'Big ideas, written in a few lines of code.' WHEN 'bio' THEN 'Discover the small wonders of nature.' WHEN 'history' THEN 'Explore how industry transformed society.' ELSE description END WHERE title_en IS NULL OR description_en IS NULL").run();
  const oldEnglishTitles = new Set(['Квадратни равенки', 'Циклуси во Python', 'Фотосинтеза', 'Индустриска револуција']);
  const oldEnglishSeeds = db.prepare("SELECT m.id,m.title,m.config,c.subject FROM materials m JOIN courses c ON c.id=m.course_id WHERE m.lang='en' AND m.source='demo'").all();
  for (const item of oldEnglishSeeds) {
    if (!oldEnglishTitles.has(item.title)) continue;
    const config = { ...JSON.parse(item.config), subject: item.subject, lang: 'en' };
    const fresh = demoPackage(config);
    db.prepare('UPDATE materials SET title=?,content=?,config=? WHERE id=?').run(fresh.title, JSON.stringify(fresh.content), JSON.stringify(config), item.id);
  }
  return db;
}
function seed(db) {
  const addUser = db.prepare(
    'INSERT INTO users(id,name,email,password,role,lang) VALUES(?,?,?,?,?,?)',
  );
  addUser.run(
    1,
    'Ана Петровска',
    'teacher@eduai.demo',
    passwordHash(randomBytes(32).toString('hex')),
    'teacher',
    'mk',
  );
  addUser.run(
    2,
    'Леон Стојанов',
    'student@eduai.demo',
    passwordHash(randomBytes(32).toString('hex')),
    'student',
    'mk',
  );
  const courses = [
    [
      'Математика: светот на броевите',
      'Matematika: bota e numrave',
      'Од равенки до нови начини на размислување.',
      'Nga ekuacionet te mënyra të reja të të menduarit.',
      'math',
      'secondary',
      'green',
    ],
    [
      'Први чекори во Python',
      'Hapat e parë në Python',
      'Големи идеи, напишани со неколку линии код.',
      'Ide të mëdha, të shkruara me pak rreshta kodi.',
      'code',
      'secondary',
      'peach',
    ],
    [
      'Биологија: науката за животот',
      'Biologjia: shkenca e jetës',
      'Откриј ги малите чуда на природата.',
      'Zbulo mrekullitë e vogla të natyrës.',
      'bio',
      'secondary',
      'lavender',
    ],
  ];
  const insertCourse = db.prepare(
    'INSERT INTO courses(owner,title,title_sq,description,description_sq,subject,level,color) VALUES(1,?,?,?,?,?,?,?)',
  );
  const material = db.prepare(
    'INSERT INTO materials(owner,course_id,title,lang,shared,source,content,config) VALUES(1,?,?,?,1,?,?,?)',
  );
  courses.forEach((c, i) => {
    insertCourse.run(...c);
    db.prepare('INSERT INTO enrollments VALUES(2,?)').run(i + 1);
    for (const lang of ['mk', 'sq', 'en']) {
      const config = {
        course_id: String(i + 1),
        subject: c[4],
        lang,
        level: c[5],
        grade: '1',
        duration: '45',
        difficulty: 'intermediate',
        topic: '',
      };
      const d = demoPackage(config);
      config.topic = d.title;
      material.run(
        i + 1,
        d.title,
        lang,
        d.source,
        JSON.stringify(d.content),
        JSON.stringify(config),
      );
    }
  });
}
export function publicUser(user) {
  const { password, ...safe } = user;
  return safe;
}
export function decodeMaterial(row, student = false) {
  const material = { ...row, content: JSON.parse(row.content), config: JSON.parse(row.config) };
  if (student) {
    material.content.quiz = material.content.quiz.map(({ answer, explanation, ...q }) => q);
    material.content.exercises = material.content.exercises.split(
      /## (?:Решенија за наставникот|Zgjidhje për mësuesin|Teacher Solutions)/,
    )[0];
    const { curriculum, instructions, ...config } = material.config;
    material.config = config;
  }
  return material;
}
export function topicStats(attempts) {
  const recent = attempts.slice(0, 5);
  const score = recent.length
    ? Math.round(recent.reduce((s, a) => s + a.score, 0) / recent.length)
    : 0;
  const mistakes = recent.reduce(
    (s, a) => s + JSON.parse(a.feedback).filter((f) => !f.correct).length,
    0,
  );
  // A stronger result must be sustained; repeated mistakes keep foundational practice in focus.
  const difficulty =
    !recent.length || score < 60
      ? 'beginner'
      : score >= 85 && recent.length >= 2
        ? 'advanced'
        : 'intermediate';
  return { score, attempts: attempts.length, mistakes, difficulty };
}
