import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, passwordHash, passwordMatches, topicStats } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { validateContent, generate } from '../server/ai.mjs';
import { demoPackage } from '../server/demo.mjs';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { existsSync, unlinkSync } from 'node:fs';

let db, server, base;
const cookies = {};
before(async () => {
  process.env.LITELLM_BASE_URL = '';
  process.env.LITELLM_API_KEY = '';
  db = createDb(':memory:');
  server = createApp({ db }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((r) => server.close(r));
  db.close();
});
async function request(actor, path, body, method) {
  const res = await fetch(base + '/api' + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: {
      'Content-Type': 'application/json',
      ...(cookies[actor] ? { Cookie: cookies[actor] } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const cookie = res.headers.get('set-cookie');
  if (cookie) cookies[actor] = cookie.split(';')[0];
  return { status: res.status, body: await res.json(), headers: res.headers };
}

test('passwords are salted and checked without plaintext storage', () => {
  const a = passwordHash('correct-password');
  assert.notEqual(a, passwordHash('correct-password'));
  assert.ok(passwordMatches('correct-password', a));
  assert.ok(!passwordMatches('wrong-password', a));
});
test('bilingual demo packages have valid, gradable structured content', () => {
  for (const subject of ['math', 'code', 'bio', 'history'])
    for (const lang of ['mk', 'sq']) {
      const d = demoPackage({ subject, lang, duration: '45' });
      assert.equal(d.source, 'demo');
      validateContent(d.content);
      assert.equal(d.content.quiz.length, 3);
    }
});
test('protected endpoints reject unauthenticated users', async () => {
  assert.equal((await request('anon', '/state')).status, 401);
});
test('complete teacher-to-student workflow and access boundaries', async () => {
  assert.equal((await request('teacher', '/auth/demo', { role: 'teacher' })).status, 200);
  assert.match(cookies.teacher, /eduai_session=/);
  assert.equal((await request('student', '/auth/demo', { role: 'student' })).status, 200);
  let state = (await request('student', '/state')).body;
  assert.equal(state.courses.length, 3);
  assert.equal(state.materials.length, 6);
  assert.equal(state.attempts.length, 0);
  assert.ok(!('answer' in state.materials[0].content.quiz[0]));
  assert.ok(!state.materials[0].content.exercises.includes('## Zgjidhje për mësuesin'));
  const config = {
    course_id: '1',
    topic: 'Квадратни равенки',
    lang: 'mk',
    level: 'secondary',
    grade: '1',
    duration: '45',
    difficulty: 'intermediate',
    curriculum: '',
    instructions: '',
  };
  assert.equal((await request('student', '/generate', config)).status, 403);
  const generated = await request('teacher', '/generate', config);
  assert.equal(generated.status, 201);
  const m = generated.body;
  assert.equal(m.source, 'demo');
  assert.equal(m.shared, 0);
  assert.ok(!(await request('student', '/state')).body.materials.some((x) => x.id === m.id));
  assert.equal(
    (
      await request('student', `/materials/${m.id}/submit`, {
        answers: { 0: 'a', 1: 'b', 2: 'c' },
        duration: 20,
      })
    ).status,
    403,
  );
  m.content.notes += '\nУчиме заедно.';
  assert.equal(
    (
      await request(
        'teacher',
        `/materials/${m.id}`,
        { title: m.title, content: m.content, shared: 1 },
        'PATCH',
      )
    ).status,
    200,
  );
  assert.ok((await request('student', '/state')).body.materials.some((x) => x.id === m.id));
  const answers = Object.fromEntries(m.content.quiz.map((q, i) => [i, q.answer]));
  let result = await request('student', `/materials/${m.id}/submit`, { answers, duration: 42 });
  assert.equal(result.status, 200);
  assert.equal(result.body.score, 100);
  assert.equal(
    (await request('student', `/materials/${m.id}/submit`, { answers: {}, duration: 0 })).status,
    400,
  );
  state = (await request('student', '/state')).body;
  assert.equal(state.attempts.length, 1);
  assert.equal(state.attempts[0].duration, 42);
  assert.equal(state.topics[0].score, 100);
  assert.equal(state.topics[0].difficulty, 'intermediate');
  await request('student', `/materials/${m.id}/submit`, { answers, duration: 35 });
  state = (await request('student', '/state')).body;
  assert.equal(state.topics[0].difficulty, 'advanced');
  const practice = (await request('student', '/practice/1', { lang: 'sq' })).body;
  assert.equal(practice.lang, 'sq');
  assert.equal(practice.config.difficulty, 'advanced');
  assert.ok(!('answer' in practice.content.quiz[0]));
  assert.equal(
    (
      await request('stranger', '/auth/register', {
        name: 'Other Student',
        email: 'other@example.test',
        password: 'secure-test-password',
        role: 'student',
        lang: 'sq',
      })
    ).status,
    200,
  );
  assert.equal(
    (await request('stranger', `/materials/${m.id}/submit`, { answers, duration: 1 })).status,
    403,
  );
  await request('stranger', '/courses/1/enroll', {});
  assert.ok((await request('stranger', '/state')).body.materials.some((x) => x.id === m.id));
  assert.ok(
    !(await request('stranger', '/state')).body.materials.some((x) => x.id === practice.id),
  );
  assert.equal(
    (await request('stranger', `/materials/${practice.id}/submit`, { answers, duration: 1 }))
      .status,
    403,
  );
  assert.equal((await request('stranger', '/courses', { title: 'x' })).status, 403);
  assert.equal(
    (
      await request('otherTeacher', '/auth/register', {
        name: 'Other Teacher',
        email: 'teacher@example.test',
        password: 'secure-test-password',
        role: 'teacher',
        lang: 'mk',
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        'otherTeacher',
        `/materials/${m.id}`,
        { title: 'Stolen', content: m.content, shared: 1 },
        'PATCH',
      )
    ).status,
    403,
  );
  assert.equal((await request('otherTeacher', '/users/2', { active: false }, 'PATCH')).status, 403);
  assert.equal((await request('student', '/users/1', { active: false }, 'PATCH')).status, 403);
  assert.equal((await request('teacher', '/users/2', { active: false }, 'PATCH')).status, 200);
  assert.equal((await request('student', '/state')).status, 401);
  await request('teacher', '/users/2', { active: true }, 'PATCH');
  await request('student', '/auth/demo', { role: 'student' });
  assert.equal((await request('student', '/state')).body.attempts.length, 2);
  await request('stranger', '/courses/1/enroll', { leave: true });
  assert.equal((await request('stranger', '/state')).body.materials.length, 0);
});
test('registration, logout, login, validation and CSRF origin check', async () => {
  assert.equal(
    (await request('bad', '/auth/register', { name: 'a', email: 'bad', password: 'x' })).status,
    400,
  );
  assert.equal(
    (
      await request('new', '/auth/register', {
        name: 'Test User',
        email: 'test@example.test',
        password: 'strong-password',
        role: 'student',
        lang: 'mk',
      })
    ).status,
    200,
  );
  assert.equal(
    (await request('new', '/profile', { name: 'Updated Name', lang: 'sq' }, 'PATCH')).status,
    200,
  );
  assert.equal((await request('new', '/state')).body.user.name, 'Updated Name');
  await request('new', '/auth/logout', {});
  assert.equal((await request('new', '/state')).status, 401);
  assert.equal(
    (await request('new', '/auth/login', { email: 'test@example.test', password: 'wrong' })).status,
    401,
  );
  assert.equal(
    (
      await request('new', '/auth/login', {
        email: 'test@example.test',
        password: 'strong-password',
      })
    ).status,
    200,
  );
  const cross = await fetch(base + '/api/profile', {
    method: 'PATCH',
    headers: {
      Origin: 'https://evil.test',
      Cookie: cookies.new,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name: 'Evil', lang: 'mk' }),
  });
  assert.equal(cross.status, 403);
});
test('recommendations use recent results and require sustained mastery', () => {
  const attempts = (scores) =>
    scores.map((score) => ({ score, feedback: JSON.stringify([{ correct: score >= 60 }]) }));
  assert.equal(topicStats([]).difficulty, 'beginner');
  assert.equal(topicStats(attempts([40, 50])).difficulty, 'beginner');
  assert.equal(topicStats(attempts([75, 80])).difficulty, 'intermediate');
  assert.equal(topicStats(attempts([90, 95])).difficulty, 'advanced');
  assert.equal(topicStats(attempts([100])).difficulty, 'intermediate');
  assert.equal(topicStats(attempts([20, 30, 40, 40, 50, 100, 100])).score, 36);
});
test('chat has a visible demo source and responds in selected language', async () => {
  const response = await request('student', '/chat', {
    lang: 'sq',
    messages: [{ role: 'user', content: 'Më shpjego ciklet në Python.' }],
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.source, 'demo');
  assert.match(response.body.content, /Ciklet në Python/);
});
test('short exercises are evaluated and stored independently', async () => {
  const result = await request('student', '/materials/1/submit', {
    kind: 'exercise',
    answers: { 0: '−4 и 4' },
    duration: 15,
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.score, 100);
  assert.equal(result.body.feedback.length, 1);
  const state = (await request('student', '/state')).body;
  assert.match(state.attempts[0].title, /Вежба:/);
  assert.equal(state.attempts[0].duration, 15);
});
test('AI provider sends server-only credentials, validates JSON, and falls back on malformed output', async (t) => {
  process.env.LITELLM_BASE_URL = 'https://provider.example/v1';
  process.env.LITELLM_API_KEY = 'test-secret';
  process.env.QWEN_MODEL = 'qwen-test';
  const config = {
    subject: 'bio',
    lang: 'sq',
    topic: 'Fotosinteza',
    level: 'primary',
    grade: '5',
    duration: '30',
    difficulty: 'beginner',
  };
  const valid = demoPackage(config);
  let sent;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    sent = { url, options };
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify(valid) } }] }),
    };
  });
  try {
    const generated = await generate(config);
    assert.equal(generated.source, 'qwen');
    assert.equal(sent.url, 'https://provider.example/v1/chat/completions');
    assert.equal(sent.options.headers.Authorization, 'Bearer test-secret');
    const body = JSON.parse(sent.options.body);
    assert.equal(body.model, 'qwen-test');
    assert.match(body.messages[0].content, /Albanian/);
    assert.match(body.messages[1].content, /primary/);
    assert.ok(!JSON.stringify(generated).includes('test-secret'));
    globalThis.fetch.mock.mockImplementation(async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'not json' } }] }),
    }));
    assert.equal((await generate(config)).source, 'demo');
    globalThis.fetch.mock.mockImplementation(async () => ({ ok: false }));
    assert.equal((await generate(config)).source, 'demo');
  } finally {
    t.mock.restoreAll();
    process.env.LITELLM_BASE_URL = '';
    process.env.LITELLM_API_KEY = '';
    delete process.env.QWEN_MODEL;
  }
});
test('SQLite preserves saved data when the connection is reopened', () => {
  const filename = resolve('test-results', `persistence-${randomUUID()}.sqlite`);
  let persistent = createDb(filename);
  try {
    persistent.prepare('UPDATE users SET name=? WHERE id=2').run('Persistent Student');
    persistent
      .prepare(
        'INSERT INTO attempts(user_id,material_id,course_id,title,score,duration,difficulty,answers,feedback) VALUES(2,1,1,?,75,40,?,?,?)',
      )
      .run('Saved quiz', 'intermediate', '{}', '[]');
    persistent.close();
    persistent = createDb(filename);
    assert.equal(
      persistent.prepare('SELECT name FROM users WHERE id=2').get().name,
      'Persistent Student',
    );
    assert.equal(persistent.prepare('SELECT score FROM attempts WHERE user_id=2').get().score, 75);
  } finally {
    persistent.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const file = filename + suffix;
      if (existsSync(file)) unlinkSync(file);
    }
  }
});
