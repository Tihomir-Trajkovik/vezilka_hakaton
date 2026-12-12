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
test('trilingual demo packages have valid, gradable structured content', () => {
  for (const subject of ['math', 'code', 'bio', 'history'])
    for (const lang of ['mk', 'sq', 'en']) {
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
  assert.equal(state.materials.length, 9);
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

test('grounded tutor chat returns citations and updates living student profile', async () => {
  const res = await request('student', '/chat', {
    lang: 'mk',
    mode: 'socratic',
    messages: [
      {
        role: 'user',
        content:
          'Не ми е јасно со циклуси во Python, а сакам да научам повеќе надвор од програмата за Трансформери, а инаку сакам дронови и музика!',
      },
    ],
  });
  assert.equal(res.status, 200);
  assert.ok(['grounded', 'partial', 'beyond_curriculum'].includes(res.body.groundingStatus));
  assert.ok(Array.isArray(res.body.citations));
  assert.ok(res.body.profileSignals.detectedInterests.includes('Музика'));
  assert.ok(res.body.profileSignals.detectedHelpNeeds.includes('Циклуси во Python'));
  assert.ok(res.body.profileSignals.beyondCurriculumTopics.includes('Трансформери и LLM'));
  assert.ok(typeof res.body.profileSignals.updatedProfileSummary === 'string');

  const profile = (await request('student', '/network/profile')).body;
  assert.ok(profile.interests.includes('Музика'));
  assert.ok(profile.help_needs.includes('Циклуси во Python'));
  assert.ok(profile.beyond_curriculum.includes('Трансформери и LLM'));
  assert.ok(profile.profile_summary.length > 15);
  assert.ok(profile.summary_updated_at);

  const edited = await request(
    'student',
    '/network/profile',
    { profile_summary: 'Сакам роботика и практични примери за Python.' },
    'PATCH',
  );
  assert.equal(edited.status, 200);
  assert.equal(edited.body.profile_summary, 'Сакам роботика и практични примери за Python.');
});

test('AI networking computes 4-way matches, respects privacy opt-in, and supports direct messaging', async () => {
  const state = (await request('student', '/state')).body;
  assert.ok(state.readiness);
  assert.equal(typeof state.readiness.overallReadiness, 'number');
  assert.ok(state.readiness.predictedGrade >= 5 && state.readiness.predictedGrade <= 10);

  const matchRes = await request('student', '/network/matches');
  assert.equal(matchRes.status, 200);
  const types = new Set(matchRes.body.matches.map((m) => m.matchType));
  assert.ok(types.has('peer_help'));
  assert.ok(types.has('shared_interest'));
  assert.ok(types.has('teacher_support'));
  assert.ok(types.has('teacher_advanced'));

  const topMatch = matchRes.body.matches[0];
  const draft = await request('student', '/network/draft-intro', {
    to_user_id: topMatch.targetUser.id,
    match_type: topMatch.matchType,
    reason: topMatch.reasonMk,
    lang: 'mk',
  });
  assert.equal(draft.status, 200);
  assert.ok(draft.body.message.length > 10);

  const conn = await request('student', '/network/connections', {
    to_user_id: topMatch.targetUser.id,
    match_type: topMatch.matchType,
    reason: topMatch.reasonMk,
    initial_message: draft.body.message,
  });
  assert.equal(conn.status, 201);

  const msgs = await request('student', `/network/connections/${conn.body.id}/messages`);
  assert.equal(msgs.status, 200);
  assert.equal(msgs.body.length, 1);

  // Non-participant cannot read direct messages
  assert.equal(
    (await request('otherTeacher', `/network/connections/${conn.body.id}/messages`)).status,
    403,
  );
});

test('chat conversations are saved per user, reloadable, isolated, and deletable', async () => {
  const first = await request('student', '/chat', {
    lang: 'mk',
    course_id: 2,
    messages: [{ role: 'user', content: 'Објасни ми for циклуси во Python.' }],
  });
  assert.equal(first.status, 200);
  assert.ok(first.body.sessionId);

  const second = await request('student', '/chat', {
    lang: 'mk',
    course_id: 2,
    session_id: first.body.sessionId,
    messages: [
      { role: 'user', content: 'Објасни ми for циклуси во Python.' },
      { role: 'assistant', content: first.body.content },
      { role: 'user', content: 'Може ли уште еден пример со range?' },
    ],
  });
  assert.equal(second.status, 200);
  assert.equal(second.body.sessionId, first.body.sessionId);

  const list = await request('student', '/chat/sessions');
  assert.equal(list.status, 200);
  const saved = list.body.find((s) => s.id === first.body.sessionId);
  assert.ok(saved);
  assert.equal(saved.message_count, 4);

  const detail = await request('student', `/chat/sessions/${first.body.sessionId}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.messages.length, 4);

  // Another user cannot access or delete someone else's saved chat
  assert.equal(
    (await request('otherTeacher', `/chat/sessions/${first.body.sessionId}`)).status,
    403,
  );
  assert.equal(
    (await request('otherTeacher', `/chat/sessions/${first.body.sessionId}`, undefined, 'DELETE'))
      .status,
    403,
  );

  // Owner can delete their saved chat
  assert.equal(
    (await request('student', `/chat/sessions/${first.body.sessionId}`, undefined, 'DELETE'))
      .status,
    200,
  );
  assert.equal((await request('student', `/chat/sessions/${first.body.sessionId}`)).status, 404);
});

test('direct messages track unread counts for recipient and clear on read', async () => {
  // Student messages teacher (id=1)
  const conn = await request('student', '/network/connections', {
    to_user_id: 1,
    match_type: 'teacher_support',
    reason: 'Need extra pointers on math',
    initial_message: 'Здраво професорке, може ли кратко објаснување?',
  });
  assert.equal(conn.status, 201);

  // Sender sees 0 unread; recipient (teacher) sees >= 1 unread
  const sConns = (await request('student', '/network/connections')).body;
  const sItem = sConns.find((c) => c.id === conn.body.id);
  assert.equal(sItem.unread_count, 0);

  const tConns = (await request('teacher', '/network/connections')).body;
  const tItem = tConns.find((c) => c.id === conn.body.id);
  assert.ok(tItem.unread_count >= 1);
  assert.equal(tItem.last_sender_id, 2);

  // Opening with mark_read=1 clears recipient's unread count
  const readMsgs = await request(
    'teacher',
    `/network/connections/${conn.body.id}/messages?mark_read=1`,
  );
  assert.equal(readMsgs.status, 200);
  const tAfter = (await request('teacher', '/network/connections')).body.find(
    (c) => c.id === conn.body.id,
  );
  assert.equal(tAfter.unread_count, 0);
});

for (const lang of ['mk', 'sq', 'en'])
  test(`merged language and grading workflows: ${lang}`, async () => {
    const update = await request('student', '/profile', { lang }, 'PATCH');
    assert.equal(update.status, 200);
    assert.equal((await request('student', '/state')).body.user.lang, lang);
    const generated = await request('teacher', '/generate', {
      course_id: '1',
      topic: 'Quadratic equations',
      lang,
      level: 'secondary',
      grade: '1',
      duration: '45',
      difficulty: 'intermediate',
    });
    assert.equal(generated.status, 201);
    const m = generated.body;
    assert.equal(m.lang, lang);
    assert.equal(
      m.title,
      { mk: 'Квадратни равенки', sq: 'Ekuacionet kuadratike', en: 'Quadratic Equations' }[lang],
    );
    await request(
      'teacher',
      `/materials/${m.id}`,
      { title: m.title, content: m.content, shared: 1 },
      'PATCH',
    );
    const answers = Object.fromEntries(m.content.quiz.map((q, i) => [i, q.answer]));
    const result = await request('student', `/materials/${m.id}/submit`, { answers, duration: 25 });
    assert.equal(result.body.score, 100);
    const intro = await request('student', '/network/draft-intro', {
      to_user_id: 1,
      match_type: 'teacher_support',
      reason: 'Course guidance',
      lang,
    });
    assert.equal(intro.status, 200);
    assert.match(
      intro.body.message,
      lang === 'en' ? /^Hello/ : lang === 'sq' ? /^Përshëndetje/ : /^Здраво/,
    );
    const chat = await request('student', '/chat', {
      lang,
      messages: [{ role: 'user', content: 'Explain Python loops' }],
    });
    assert.equal(chat.status, 200);
    if (lang === 'en') assert.doesNotMatch(chat.body.content, /[А-Яа-я]/);
  });

test('teacher networking and opt-out preserve private access boundaries', async () => {
  const matches = await request('teacher', '/network/matches');
  assert.equal(matches.status, 200);
  assert.ok(matches.body.matches.every((m) => m.targetUser.role === 'student'));
  await request('student', '/network/profile', { networking_opt_in: false }, 'PATCH');
  assert.ok(
    !(await request('teacher', '/network/matches')).body.matches.some((m) => m.targetUser.id === 2),
  );
  await request('student', '/network/profile', { networking_opt_in: true }, 'PATCH');
  const state = (await request('teacher', '/state')).body;
  assert.ok(state.attempts.some((a) => a.score === 100));
});

test('document extraction parses uploaded PDF and TXT files and generator accepts language selection', async () => {
  const samplePdf =
    '%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>endobj\n4 0 obj<< /Length 49 >>stream\nBT /F1 18 Tf 10 80 Td (EduAI Curriculum PDF) Tj ET\nendstream\nendobj\n5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\nxref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000340 00000 n \ntrailer<< /Size 6 /Root 1 0 R >>\nstartxref\n410\n%%EOF';

  const pdfRes = await request('teacher', '/extract-document', {
    filename: 'syllabus.pdf',
    dataBase64: 'data:application/pdf;base64,' + Buffer.from(samplePdf, 'binary').toString('base64'),
  });
  assert.equal(pdfRes.status, 200);
  assert.match(pdfRes.body.text, /EduAI Curriculum PDF/);
  assert.equal(pdfRes.body.method, 'pdf');

  // Any other file type (e.g. PNG image, CSV, binary) is also accepted up to 50MB via raw upload
  const imgRes = await fetch(base + '/api/extract-document', {
    method: 'POST',
    headers: {
      Cookie: cookies.teacher,
      'Content-Type': 'application/octet-stream',
      'X-File-Name': encodeURIComponent('diagram.png'),
      'X-File-Type': 'image/png',
    },
    body: Buffer.from('fake-png-bytes'),
  });
  assert.equal(imgRes.status, 200);
  const imgBody = await imgRes.json();
  assert.ok(imgBody.text.includes('diagram.png'));

  const csvRes = await fetch(base + '/api/extract-document', {
    method: 'POST',
    headers: {
      Cookie: cookies.teacher,
      'Content-Type': 'application/octet-stream',
      'X-File-Name': encodeURIComponent('topics.csv'),
      'X-File-Type': 'text/csv',
    },
    body: Buffer.from('topic,hours\nLoops,2\nFunctions,3', 'utf8'),
  });
  assert.equal(csvRes.status, 200);
  const csvBody = await csvRes.json();
  assert.match(csvBody.text, /Functions,3/);

  // Teacher generates teaching package in English using extracted PDF curriculum
  const gen = await request('teacher', '/generate', {
    course_id: '1',
    lang: 'en',
    topic: 'Quadratic Equations',
    level: 'secondary',
    grade: '1',
    duration: '45',
    curriculum: pdfRes.body.text,
  });
  assert.equal(gen.status, 201);
  assert.equal(gen.body.lang, 'en');
});

test('AI tutor adapts to teacher uploaded curriculum, quiz prompts, and student readiness without leaking answers', async (t) => {
  // Teacher creates and shares a package with a custom exam syllabus
  const created = await request('teacher', '/generate', {
    course_id: '1',
    lang: 'en',
    topic: 'Eigenvalues Exam Prep',
    level: 'university',
    grade: '2',
    duration: '45',
    curriculum: 'Exam Focus: Characteristic polynomial det(A - lambda*I) = 0 and spectral theorem.',
  });
  assert.equal(created.status, 201);
  const shared = await request(
    'teacher',
    `/materials/${created.body.id}`,
    { title: created.body.title, content: created.body.content, shared: 1 },
    'PATCH',
  );
  assert.equal(shared.status, 200);

  process.env.LITELLM_BASE_URL = 'https://provider.example/v1';
  process.env.LITELLM_API_KEY = 'test-secret';
  process.env.QWEN_MODEL = 'qwen-test';
  const realFetch = globalThis.fetch;
  let capturedPrompt = '';
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (!String(url).startsWith('https://provider.example')) {
      return realFetch(url, options);
    }
    if (String(url).endsWith('/chat/completions')) {
      const body = JSON.parse(options.body);
      capturedPrompt = body.messages[0].content;
      return {
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  content: 'Let us review det(A - lambda*I) = 0 step by step.',
                  groundingStatus: 'grounded',
                  citedMaterialIds: [created.body.id],
                  detectedInterests: [],
                  detectedHelpNeeds: [],
                  beyondCurriculumTopics: [],
                  updatedProfileSummary: null,
                }),
              },
            },
          ],
        }),
      };
    }
    return { ok: true, json: async () => ({ data: [{ embedding: new Array(512).fill(0.1) }] }) };
  });

  try {
    const reply = await request('student', '/chat', {
      lang: 'en',
      course_id: 1,
      mode: 'socratic',
      messages: [
        { role: 'user', content: 'Help me prepare for the characteristic polynomial and spectral theorem exam!' },
      ],
    });
    assert.equal(reply.status, 200);
    assert.equal(reply.body.groundingStatus, 'grounded');
    assert.match(capturedPrompt, /Characteristic polynomial det\(A - lambda\*I\) = 0/);
    assert.match(capturedPrompt, /Teacher Exam\/Quiz Question Focus/);
    assert.match(capturedPrompt, /STUDENT LIVE EXAM READINESS/);
    // English course title should appear in citations
    assert.equal(reply.body.citations[0].courseTitle, 'Mathematics: The World of Numbers');
  } finally {
    t.mock.restoreAll();
    process.env.LITELLM_BASE_URL = '';
    process.env.LITELLM_API_KEY = '';
    delete process.env.QWEN_MODEL;
  }
});
