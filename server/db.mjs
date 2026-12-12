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

export function scoreToGrade(score) {
  const pct = Number(score) || 0;
  if (pct < 50) return 5;
  if (pct < 60) return 6;
  if (pct < 70) return 7;
  if (pct < 80) return 8;
  if (pct < 90) return 9;
  return 10;
}

export function parseJsonList(raw) {
  if (Array.isArray(raw)) return raw.filter((x) => typeof x === 'string' && x.trim());
  if (!raw || typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string' && x.trim()) : [];
  } catch {
    return [];
  }
}

export function parseEmbedding(raw) {
  if (!raw) return null;
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function ensureColumn(db, table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function createDb(path = process.env.DATABASE_PATH || './data/eduai.sqlite') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(
   id INTEGER PRIMARY KEY,
   name TEXT NOT NULL,
   email TEXT UNIQUE NOT NULL,
   password TEXT NOT NULL,
   role TEXT NOT NULL CHECK(role IN ('teacher','student')),
   lang TEXT NOT NULL DEFAULT 'mk',
   active INTEGER NOT NULL DEFAULT 1,
   student_id TEXT, avatar TEXT, bio TEXT NOT NULL DEFAULT '',
   profile_summary TEXT NOT NULL DEFAULT '',
   interests TEXT NOT NULL DEFAULT '[]',
   beyond_curriculum TEXT NOT NULL DEFAULT '[]',
   help_needs TEXT NOT NULL DEFAULT '[]',
   profile_embedding TEXT DEFAULT NULL,
   summary_updated_at TEXT DEFAULT NULL,
   office_hours TEXT NOT NULL DEFAULT '',
   networking_opt_in INTEGER NOT NULL DEFAULT 1
 );

 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS courses(id INTEGER PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),title TEXT NOT NULL,title_sq TEXT NOT NULL,title_en TEXT,description TEXT NOT NULL,description_sq TEXT NOT NULL,description_en TEXT,subject TEXT NOT NULL,level TEXT NOT NULL,color TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS enrollments(user_id INTEGER NOT NULL REFERENCES users(id),course_id INTEGER NOT NULL REFERENCES courses(id),PRIMARY KEY(user_id,course_id));
 CREATE TABLE IF NOT EXISTS materials(id INTEGER PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),course_id INTEGER NOT NULL REFERENCES courses(id),title TEXT NOT NULL,lang TEXT NOT NULL,shared INTEGER NOT NULL DEFAULT 0,source TEXT NOT NULL,content TEXT NOT NULL,config TEXT NOT NULL,target_user INTEGER REFERENCES users(id),created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
 CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),material_id INTEGER NOT NULL REFERENCES materials(id),course_id INTEGER NOT NULL REFERENCES courses(id),title TEXT NOT NULL,score INTEGER NOT NULL,duration INTEGER NOT NULL,difficulty TEXT NOT NULL,answers TEXT NOT NULL,feedback TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
 CREATE TABLE IF NOT EXISTS connections(
   id INTEGER PRIMARY KEY,
   from_user_id INTEGER NOT NULL REFERENCES users(id),
   to_user_id INTEGER NOT NULL REFERENCES users(id),
   match_type TEXT NOT NULL CHECK(match_type IN ('peer_help','shared_interest','teacher_support','teacher_advanced')),
   reason TEXT NOT NULL,
   status TEXT NOT NULL DEFAULT 'accepted' CHECK(status IN ('pending','accepted')),
   created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
 );
 CREATE TABLE IF NOT EXISTS direct_messages(
   id INTEGER PRIMARY KEY,
   connection_id INTEGER NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
   sender_id INTEGER NOT NULL REFERENCES users(id),
   content TEXT NOT NULL,
   read_at TEXT DEFAULT NULL,
   created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
 );
 CREATE TABLE IF NOT EXISTS chat_sessions(
   id INTEGER PRIMARY KEY,
   user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
   course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
   title TEXT NOT NULL,
   mode TEXT NOT NULL DEFAULT 'socratic',
   created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
   updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
 );
 CREATE TABLE IF NOT EXISTS chat_messages(
   id INTEGER PRIMARY KEY,
   session_id INTEGER NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
   role TEXT NOT NULL CHECK(role IN ('user','assistant')),
   content TEXT NOT NULL,
   source TEXT DEFAULT NULL,
   grounding_status TEXT DEFAULT NULL,
   citations TEXT NOT NULL DEFAULT '[]',
   profile_signals TEXT NOT NULL DEFAULT '{}',
   created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
 );
 CREATE INDEX IF NOT EXISTS attempts_user_course ON attempts(user_id,course_id);
 CREATE INDEX IF NOT EXISTS materials_course ON materials(course_id);
 CREATE INDEX IF NOT EXISTS connections_users ON connections(from_user_id,to_user_id);
 CREATE INDEX IF NOT EXISTS direct_messages_conn ON direct_messages(connection_id);
 CREATE INDEX IF NOT EXISTS chat_sessions_user ON chat_sessions(user_id,updated_at);
 CREATE INDEX IF NOT EXISTS chat_messages_session ON chat_messages(session_id,id);`);

  // Safe migrations for existing EduAI SQLite databases
  ensureColumn(db, 'users', 'bio', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'users', 'profile_summary', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'users', 'interests', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, 'users', 'beyond_curriculum', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, 'users', 'help_needs', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, 'users', 'profile_embedding', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'users', 'summary_updated_at', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'users', 'office_hours', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'users', 'networking_opt_in', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(db, 'direct_messages', 'read_at', 'TEXT DEFAULT NULL');

  const userColumns = new Set(
    db
      .prepare('PRAGMA table_info(users)')
      .all()
      .map((column) => column.name),
  );
  if (!userColumns.has('student_id')) db.exec('ALTER TABLE users ADD COLUMN student_id TEXT');
  if (!userColumns.has('avatar')) db.exec('ALTER TABLE users ADD COLUMN avatar TEXT');
  const courseColumns = new Set(
    db
      .prepare('PRAGMA table_info(courses)')
      .all()
      .map((column) => column.name),
  );
  if (!courseColumns.has('title_en')) db.exec('ALTER TABLE courses ADD COLUMN title_en TEXT');
  if (!courseColumns.has('description_en'))
    db.exec('ALTER TABLE courses ADD COLUMN description_en TEXT');

  if (!db.prepare('SELECT id FROM users LIMIT 1').get()) seed(db);
  db.prepare(
    "UPDATE courses SET title_en=CASE subject WHEN 'math' THEN 'Mathematics: The World of Numbers' WHEN 'code' THEN 'First Steps in Python' WHEN 'bio' THEN 'Biology: The Science of Life' WHEN 'history' THEN 'The Industrial Revolution' ELSE title END, description_en=CASE subject WHEN 'math' THEN 'From equations to new ways of thinking.' WHEN 'code' THEN 'Big ideas, written in a few lines of code.' WHEN 'bio' THEN 'Discover the small wonders of nature.' WHEN 'history' THEN 'Explore how industry transformed society.' ELSE description END WHERE title_en IS NULL OR description_en IS NULL",
  ).run();
  const oldEnglishTitles = new Set([
    'Квадратни равенки',
    'Циклуси во Python',
    'Фотосинтеза',
    'Индустриска револуција',
  ]);
  const oldEnglishSeeds = db
    .prepare(
      "SELECT m.id,m.title,m.config,c.subject FROM materials m JOIN courses c ON c.id=m.course_id WHERE m.lang='en' AND m.source='demo'",
    )
    .all();
  for (const item of oldEnglishSeeds) {
    if (!oldEnglishTitles.has(item.title)) continue;
    const config = { ...JSON.parse(item.config), subject: item.subject, lang: 'en' };
    const fresh = demoPackage(config);
    db.prepare('UPDATE materials SET title=?,content=?,config=? WHERE id=?').run(
      fresh.title,
      JSON.stringify(fresh.content),
      JSON.stringify(config),
      item.id,
    );
  }
  return db;
}

function seed(db) {
  const now = new Date().toISOString();
  const addUser = db.prepare(
    'INSERT INTO users(id,name,email,password,role,lang,bio,profile_summary,interests,beyond_curriculum,help_needs,summary_updated_at,office_hours,networking_opt_in) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1)',
  );
  addUser.run(
    1,
    'Ана Петровска',
    'teacher@eduai.demo',
    passwordHash(randomBytes(32).toString('hex')),
    'teacher',
    'mk',
    'Наставник по математика, програмирање и природни науки.',
    'Наставник по математика, Python и биологија со фокус на практично разбирање; менторира ученици за олимписка математика, напредни алгоритми и биоинформатика.',
    JSON.stringify(['Математика', 'Python', 'Образование', 'Алгоритми']),
    JSON.stringify(['Напредни алгоритми во Python', 'Олимписка математика', 'Биоинформатика']),
    JSON.stringify([]),
    now,
    'Вто & Чет 13:00–15:00',
  );
  addUser.run(
    2,
    'Леон Стојанов',
    'student@eduai.demo',
    passwordHash(randomBytes(32).toString('hex')),
    'student',
    'mk',
    'Ученик заинтересиран за роботика, програмирање и математички загатки.',
    'Љубопитен ученик кој сака роботика и практични Python проекти, истражува машинско учење надвор од програмата, и сака чекор-по-чекор објаснувања за квадратни равенки.',
    JSON.stringify(['Роботика', 'Python', 'Математика']),
    JSON.stringify(['Машинско учење и AI', 'Напредни алгоритми во Python']),
    JSON.stringify(['Квадратни равенки']),
    now,
    '',
  );

  addUser.run(
    3,
    'Бојан Димитровски',
    'bojan@eduai.demo',
    passwordHash(randomBytes(32).toString('hex')),
    'student',
    'mk',
    'Одличен во Python и автоматизација, сака роботика, но бара помош со квадратни равенки.',
    'Практично ориентиран ученик со одлично владеење на Python циклуси и автоматизација на роботи; бара партнер за вежбање математика и квадратни равенки.',
    JSON.stringify(['Роботика', 'Python', 'Електроника']),
    JSON.stringify(['Вградени системи и дронови']),
    JSON.stringify(['Квадратни равенки']),
    now,
    '',
  );
  addUser.run(
    4,
    'Маја Илиевска',
    'maja@eduai.demo',
    passwordHash(randomBytes(32).toString('hex')),
    'student',
    'mk',
    'Силна во математика и биологија, истражува биоинформатика и AI надвор од програмата.',
    'Аналитична ученичка со високи резултати по математика и биологија; радо им помага на врсници со равенки и истражува биоинформатика надвор од наставната програма.',
    JSON.stringify(['Математика', 'Биологија', 'Наука за податоци']),
    JSON.stringify(['Биоинформатика', 'Олимписка математика']),
    JSON.stringify([]),
    now,
    '',
  );
  addUser.run(
    5,
    'Ермал Бериша',
    'ermal@eduai.demo',
    passwordHash(randomBytes(32).toString('hex')),
    'student',
    'sq',
    'I apasionuar pas biologjisë dhe matematikës; kërkon ndihmë shtesë në ciklet Python.',
    'Nxënës i fortë në biologji dhe ekologji me interes për robotikën; kërkon ndihmë praktike me ciklet në Python dhe ekuacionet kuadratike.',
    JSON.stringify(['Биологија', 'Роботика', 'Екологија']),
    JSON.stringify(['Машинско учење и AI']),
    JSON.stringify(['Циклуси во Python']),
    now,
    '',
  );
  addUser.run(
    6,
    'Проф. Марко Николовски',
    'marko@eduai.demo',
    passwordHash(randomBytes(32).toString('hex')),
    'teacher',
    'mk',
    'Ментор за вештачка интелигенција, машинско учење и автономна роботика.',
    'Универзитетски ментор за вештачка интелигенција, трансформер архитектури, машинско учење и автономни дронови за амбициозни ученици надвор од редовната програма.',
    JSON.stringify(['Вештачка интелигенција', 'Роботика', 'Python']),
    JSON.stringify(['Машинско учење и AI', 'Трансформери и LLM', 'Вградени системи и дронови']),
    JSON.stringify([]),
    now,
    'Пон & Сре 14:00–16:00',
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
  const enroll = db.prepare('INSERT OR IGNORE INTO enrollments VALUES(?,?)');

  courses.forEach((c, i) => {
    const courseId = i + 1;
    insertCourse.run(...c);
    for (const sid of [2, 3, 4, 5]) enroll.run(sid, courseId);
    for (const lang of ['mk', 'sq', 'en']) {
      const config = {
        course_id: String(courseId),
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
        courseId,
        d.title,
        lang,
        d.source,
        JSON.stringify(d.content),
        JSON.stringify(config),
      );
    }
  });

  // Seed complementary peer quiz attempts for users 3, 4, 5 (NOT user 2!)
  const addAttempt = db.prepare(
    'INSERT INTO attempts(user_id,material_id,course_id,title,score,duration,difficulty,answers,feedback) VALUES(?,?,?,?,?,?,?,?,?)',
  );
  const okFb = JSON.stringify([{ correct: true }, { correct: true }, { correct: true }]);
  const weakFb = JSON.stringify([{ correct: true }, { correct: false }, { correct: false }]);
  addAttempt.run(3, 3, 2, 'Циклуси во Python', 92, 180, 'advanced', '{}', okFb);
  addAttempt.run(3, 1, 1, 'Квадратни равенки', 46, 240, 'beginner', '{}', weakFb);
  addAttempt.run(3, 5, 3, 'Фотосинтеза', 74, 200, 'intermediate', '{}', okFb);
  addAttempt.run(4, 1, 1, 'Квадратни равенки', 94, 150, 'advanced', '{}', okFb);
  addAttempt.run(4, 5, 3, 'Фотосинтеза', 91, 160, 'advanced', '{}', okFb);
  addAttempt.run(4, 3, 2, 'Циклуси во Python', 72, 210, 'intermediate', '{}', okFb);
  addAttempt.run(5, 6, 3, 'Fotosinteza', 89, 175, 'advanced', '{}', okFb);
  addAttempt.run(5, 4, 2, 'Ciklet në Python', 50, 260, 'beginner', '{}', weakFb);
  addAttempt.run(5, 2, 1, 'Ekuacionet kuadratike', 58, 220, 'beginner', '{}', weakFb);
}

export function publicUser(user) {
  const { password, profile_embedding, ...safe } = user;
  return {
    ...safe,
    bio: safe.bio || '',
    profile_summary: safe.profile_summary || safe.bio || '',
    interests: parseJsonList(safe.interests),
    beyond_curriculum: parseJsonList(safe.beyond_curriculum),
    help_needs: parseJsonList(safe.help_needs),
    summary_updated_at: safe.summary_updated_at || null,
    office_hours: safe.office_hours || '',
    networking_opt_in: safe.networking_opt_in !== 0,
  };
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
  const difficulty =
    !recent.length || score < 60
      ? 'beginner'
      : score >= 85 && recent.length >= 2
        ? 'advanced'
        : 'intermediate';
  const predictedGrade = recent.length ? scoreToGrade(score) : 5;
  return {
    score,
    attempts: attempts.length,
    mistakes,
    difficulty,
    predictedGrade,
    readyForExam: recent.length > 0 && score >= 65,
  };
}
