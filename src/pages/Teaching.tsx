import {
  ArrowRight,
  BookOpen,
  Check,
  Download,
  FileText,
  Leaf,
  LoaderCircle,
  RefreshCw,
  Save,
  Share2,
  Sparkles,
  Target,
  Trophy,
  Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  difficultyLabel,
  Field,
  Formatted,
  levelLabel,
  PageTitle,
  SectionTitle,
  type Run,
  type T,
} from '../components/ui';
import { api, type Content, type Course, type Lang, type Material } from '../types';
export function Generator({
  courses,
  lang,
  t,
  run,
  busy,
  refresh,
  notify,
}: {
  courses: Course[];
  lang: Lang;
  t: T;
  run: Run;
  busy: boolean;
  refresh: () => Promise<void>;
  notify: () => void;
}) {
  const [result, setResult] = useState<Material | null>(null),
    [curriculum, setCurriculum] = useState(''),
    [materialLang, setMaterialLang] = useState<Lang>(lang),
    [attachedFile, setAttachedFile] = useState<{
      name: string;
      pages: number;
      method: string;
      chars: number;
    } | null>(null);
  useEffect(() => {
    setMaterialLang(lang);
  }, [lang]);

  const fileToBase64 = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('request_failed'));
      reader.readAsDataURL(file);
    });
  return (
    <>
      <PageTitle
        title={t(
          'Твојата идеја. Цел свет можности.',
          'Ideja jote. Një botë mundësish.',
          'Your idea. A world of possibilities.',
        )}
        sub={t(
          'Од тема до целосен час, со вашиот AI наставен асистент.',
          'Nga tema te një orë e plotë, me asistentin tuaj AI të mësimdhënies.',
          'From topic to a complete lesson, with your AI teaching assistant.',
        )}
      />
      {result ? (
        <>
          <button className="text-button spaced" onClick={() => setResult(null)}>
            ← {t('Нова подготовка', 'Përgatitje e re', 'New preparation')}
          </button>
          <MaterialView
            material={result}
            teacher
            lang={lang}
            t={t}
            run={run}
            busy={busy}
            refresh={refresh}
            notify={notify}
            back={() => setResult(null)}
          />
        </>
      ) : (
        <div className="generator-layout">
          <form
            className="panel generator-form"
            onSubmit={(e) => {
              e.preventDefault();
              const config = Object.fromEntries(new FormData(e.currentTarget));
              run(async () => {
                const m = await api<Material>('/generate', {
                  ...config,
                  lang: materialLang,
                  curriculum,
                });
                setResult(m);
                await refresh();
              });
            }}
          >
            <div className="form-section-heading">
              <span className="step-number">01</span>
              <div>
                <h3>
                  {t(
                    'Да почнеме со основите',
                    'Le të fillojmë me bazat',
                    "Let's start with the basics",
                  )}
                </h3>
                <p>
                  {t(
                    'Кажете ни што ќе учат вашите ученици.',
                    'Na tregoni çfarë do të mësojnë nxënësit tuaj.',
                    'Tell us what your students will learn.',
                  )}
                </p>
              </div>
            </div>
            <div className="form-grid">
              <Field label={t('Курс / предмет', 'Kursi / lënda', 'Course / subject')}>
                <select name="course_id" required>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {t(c.title, c.title_sq, c.title_en || c.title)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('Јазик на материјалот', 'Gjuha e materialit', 'Material language')}>
                <select
                  name="lang"
                  value={materialLang}
                  onChange={(e) => setMaterialLang(e.target.value as Lang)}
                >
                  <option value="mk">Македонски</option>
                  <option value="sq">Shqip</option>
                  <option value="en">English</option>
                </select>
              </Field>
              <div className="span-two">
                <Field
                  label={t(
                    'Тема или наслов на лекцијата',
                    'Tema ose titulli i mësimit',
                    'Lesson topic or title',
                  )}
                >
                  <input
                    name="topic"
                    required
                    minLength={3}
                    maxLength={160}
                    placeholder={t(
                      'На пр. Квадратни равенки',
                      'P.sh. Ekuacionet kuadratike',
                      'e.g. Quadratic equations',
                    )}
                  />
                </Field>
              </div>
              <Field label={t('Образовно ниво', 'Niveli arsimor', 'Education level')}>
                <select name="level" defaultValue="secondary">
                  {['secondary', 'university'].map((l) => (
                    <option key={l} value={l}>
                      {levelLabel(l, t)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('Одделение / година', 'Klasa / viti', 'Grade / year')}>
                <input name="grade" type="number" required min={1} max={12} defaultValue={1} />
              </Field>
              <Field
                label={t('Времетраење (минути)', 'Kohëzgjatja (minuta)', 'Duration (minutes)')}
              >
                <input
                  name="duration"
                  type="number"
                  required
                  min={15}
                  max={180}
                  defaultValue={45}
                />
              </Field>
            </div>
            <div className="divider" />
            <div className="form-section-heading">
              <span className="step-number">02</span>
              <div>
                <h3>{t('Додајте малку контекст', 'Shtoni pak kontekst', 'Add some context')}</h3>
                <p>
                  {t(
                    'Наставна програма, белешки или ваши насоки.',
                    'Program mësimor, shënime ose udhëzimet tuaja.',
                    'Curriculum, notes, or your guidelines.',
                  )}
                </p>
              </div>
            </div>
            <Field
              label={t(
                'Наставна програма (опционално)',
                'Programi mësimor (opsional)',
                'Curriculum (optional)',
              )}
            >
              <textarea
                rows={5}
                value={curriculum}
                onChange={(e) => setCurriculum(e.target.value)}
                maxLength={16000}
                placeholder={t(
                  'Внесете ги целите, концептите или текстот од вашиот материјал…',
                  'Shkruani objektivat, konceptet ose tekstin nga materiali juaj…',
                  'Enter objectives, concepts, or text from your material…',
                )}
              />
            </Field>
            <label className="upload">
              <Upload size={18} />
              {t(
                'Прикачи .pdf, .txt или .md (до 4 MB)',
                'Ngarko .pdf, .txt ose .md (deri 4 MB)',
                'Attach .pdf, .txt, or .md (up to 4 MB)',
              )}
              <input
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.currentTarget.value = '';
                  if (!f) return;
                  run(async () => {
                    const lower = f.name.toLowerCase();
                    if (f.size > 4 * 1024 * 1024) throw Error('file_too_large');
                    if (lower.endsWith('.pdf')) {
                      const dataBase64 = await fileToBase64(f);
                      const extracted = await api<{
                        text: string;
                        pages: number;
                        method: string;
                      }>('/extract-document', { filename: f.name, dataBase64 });
                      setCurriculum(extracted.text.slice(0, 16000));
                      setAttachedFile({
                        name: f.name,
                        pages: extracted.pages,
                        method: extracted.method,
                        chars: extracted.text.length,
                      });
                    } else if (lower.endsWith('.txt') || lower.endsWith('.md')) {
                      const content = (await f.text()).trim();
                      if (!content) throw Error('empty_document');
                      setCurriculum(content.slice(0, 16000));
                      setAttachedFile({
                        name: f.name,
                        pages: 1,
                        method: 'text',
                        chars: Math.min(content.length, 16000),
                      });
                    } else {
                      throw Error('unsupported_file');
                    }
                  });
                }}
              />
            </label>
            {attachedFile && (
              <div className="row between wrap">
                <span className="badge green">
                  <FileText size={13} />
                  {attachedFile.name} ·{' '}
                  {attachedFile.method === 'text'
                    ? `${attachedFile.chars} ${t('знаци', 'karaktere', 'chars')}`
                    : `${attachedFile.pages} ${t('стр.', 'faqe', 'pg.')} · ${attachedFile.chars} ${t('знаци', 'karaktere', 'chars')}`}
                </span>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setAttachedFile(null);
                    setCurriculum('');
                  }}
                >
                  {t('Отстрани датотека', 'Hiq skedarin', 'Remove file')}
                </button>
              </div>
            )}
            <Field
              label={t(
                'Дополнителни насоки (опционално)',
                'Udhëzime shtesë (opsionale)',
                'Additional instructions (optional)',
              )}
            >
              <textarea
                name="instructions"
                rows={2}
                maxLength={2000}
                placeholder={t(
                  'На пр. Вклучи групна работа и примери од секојдневието.',
                  'P.sh. Përfshi punë në grup dhe shembuj nga jeta e përditshme.',
                  'e.g. Include group work and everyday examples.',
                )}
              />
            </Field>
            <button className="button primary full" disabled={busy || !courses.length}>
              {busy ? <LoaderCircle size={18} className="spin" /> : <Sparkles size={18} />}
              {busy
                ? t(
                    'Ја подготвуваме вашата идеја…',
                    'Po përgatisim idenë tuaj…',
                    'Preparing your idea…',
                  )
                : t(
                    'Генерирај наставен пакет',
                    'Gjenero paketën mësimore',
                    'Generate teaching package',
                  )}
            </button>
            {!courses.length && (
              <p>
                {t('Прво создајте курс.', 'Krijoni fillimisht një kurs.', 'Create a course first.')}
              </p>
            )}
          </form>
          <aside>
            <div className="panel generation-info">
              <span className="mini-icon green">
                <Sparkles />
              </span>
              <h3>
                {t(
                  'Една идеја. Четири можности.',
                  'Një ide. Katër mundësi.',
                  'One idea. Four possibilities.',
                )}
              </h3>
              <p>
                {t(
                  'Вашиот наставен пакет вклучува:',
                  'Paketa juaj mësimore përfshin:',
                  'Your teaching package includes:',
                )}
              </p>
              {[
                [
                  BookOpen,
                  t('План за час', 'Plani i orës', 'Lesson plan'),
                  t('Цели, активности и временска рамка', 'Objektiva, aktivitete dhe kohëzgjatje'),
                ],
                [
                  Target,
                  t('Вежби со решенија', 'Ushtrime me zgjidhje'),
                  t('Од основни до напредни предизвици', 'Nga bazat te sfidat e avancuara'),
                ],
                [
                  Check,
                  t('Квиз за проверка', 'Kuiz kontrolli'),
                  t('Прашања, одговори и бодување', 'Pyetje, përgjigje dhe vlerësim'),
                ],
                [
                  FileText,
                  t('Материјали за учење', 'Materiale mësimore'),
                  t('Белешки, примери и домашна работа', 'Shënime, shembuj dhe detyra shtëpie'),
                ],
              ].map(([Icon, title, desc], i) => {
                const I = Icon as typeof BookOpen;
                return (
                  <div className="info-item" key={i}>
                    <I size={20} />
                    <div>
                      <b>{title as string}</b>
                      <small>{desc as string}</small>
                    </div>
                  </div>
                );
              })}
              <div className="tip">
                <Leaf size={18} />
                <p>
                  {t(
                    'Вие сте експертот. Прегледајте и приспособете го материјалот пред да го споделите.',
                    'Ju jeni eksperti. Rishikoni dhe përshtatni materialin përpara se ta ndani.',
                  )}
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

export function MaterialView({
  material,
  teacher,
  lang,
  t,
  run,
  busy,
  refresh,
  notify,
  back,
}: {
  material: Material;
  teacher: boolean;
  lang: Lang;
  t: T;
  run: Run;
  busy: boolean;
  refresh: () => Promise<void>;
  notify: () => void;
  back: () => void;
}) {
  const [m, setM] = useState(material),
    [tab, setTab] = useState<keyof Content>('lesson'),
    [editing, setEditing] = useState(false),
    [quiz, setQuiz] = useState(false);
  useEffect(() => {
    setM(material);
    setQuiz(false);
    setEditing(false);
  }, [material]);
  const tabs: [keyof Content, string][] = [
    ['lesson', t('План за час', 'Plani i orës', 'Lesson plan')],
    ['exercises', t('Вежби', 'Ushtrime', 'Exercises')],
    ['quiz', t('Квиз', 'Kuiz', 'Quiz')],
    ['notes', t('Белешки', 'Shënime', 'Notes')],
  ];
  const save = () =>
    run(async () => {
      await api(
        '/materials/' + m.id,
        { content: m.content, title: m.title, shared: m.shared },
        'PATCH',
      );
      await refresh();
      setEditing(false);
      notify();
    });
  return (
    <div className="material-view">
      <div className="row between wrap no-print">
        <button className="text-button" onClick={back}>
          ← {t('Назад', 'Kthehu', 'Back')}
        </button>
        <div className="row wrap">
          {teacher && (
            <>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => setEditing(!editing)}
              >
                {editing ? t('Преглед', 'Parapamje', 'Dashboard') : t('Уреди', 'Redakto', 'Edit')}
              </button>
              <button className="button secondary" disabled={busy} onClick={save}>
                <Save size={16} />
                {t('Зачувај', 'Ruaj')}
              </button>
              <button
                className="button primary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const next = await api<Material>(
                      '/materials/' + m.id,
                      { content: m.content, title: m.title, shared: m.shared ? 0 : 1 },
                      'PATCH',
                    );
                    setM(next);
                    await refresh();
                    notify();
                  })
                }
              >
                <Share2 size={16} />
                {m.shared
                  ? t('Повлечи споделување', 'Hiq ndarjen')
                  : t('Сподели со курсот', 'Ndaj me kursin')}
              </button>
            </>
          )}
          <button className="button secondary" onClick={() => window.print()}>
            <Download size={16} />
            {t('Печати / PDF', 'Printo / PDF')}
          </button>
        </div>
      </div>
      <div className="material-title">
        {editing ? (
          <input
            value={m.title}
            maxLength={160}
            onChange={(e) => setM({ ...m, title: e.target.value })}
          />
        ) : (
          <h2>{m.title}</h2>
        )}
        <div className="row wrap">
          <span className={'badge ' + (m.source === 'demo' ? 'yellow' : 'green')}>
            {m.source === 'demo'
              ? t(
                  'Демо пример · не е генериран од AI',
                  'Shembull demo · nuk është gjeneruar nga AI',
                )
              : 'Qwen AI'}
          </span>
          <span className="badge">
            {m.lang === 'mk' ? 'Македонски' : m.lang === 'sq' ? 'Shqip' : 'English'}
          </span>
          <span className="badge">
            {m.shared
              ? t('Споделено со запишаните ученици', 'Ndarë me nxënësit e regjistruar')
              : t('Приватен нацрт', 'Draft privat')}
          </span>
        </div>
        {m.source === 'demo' && (
          <p className="demo-notice">
            {t(
              'Демо содржината е однапред подготвен пример за предметот. За точна обработка на вашата тема, наставна програма и ниво, поврзете Qwen.',
              'Përmbajtja demo është një shembull i përgatitur për lëndën. Për trajtim të saktë të temës, programit dhe nivelit tuaj, lidhni Qwen.',
            )}
          </p>
        )}
      </div>
      <div className="tabs no-print">
        {tabs.map(([k, label]) => (
          <button
            className={tab === k ? 'active' : ''}
            onClick={() => {
              setTab(k);
              setQuiz(false);
            }}
            key={k}
          >
            {label}
          </button>
        ))}
      </div>
      {teacher && (
        <div className="row between spaced no-print">
          <span className="muted">
            {t(
              'Уреди ја содржината или пробај нов пристап.',
              'Redakto përmbajtjen ose provo një qasje të re.',
              'Edit the content or try a new approach.',
            )}
          </span>
          <div className="row">
            <select
              aria-label={t('Тежина', 'Vështirësia', 'Difficulty')}
              value={m.config.difficulty || 'intermediate'}
              onChange={(e) => setM({ ...m, config: { ...m.config, difficulty: e.target.value } })}
            >
              {['beginner', 'intermediate', 'advanced'].map((d) => (
                <option key={d} value={d}>
                  {difficultyLabel(d, t)}
                </option>
              ))}
            </select>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const regenerated = await api<Material>('/materials/' + m.id + '/regenerate', {
                    section: tab,
                    config: m.config,
                  });
                  setM({
                    ...m,
                    source: regenerated.source,
                    content: { ...m.content, [tab]: regenerated.content[tab] },
                  });
                  notify();
                })
              }
            >
              <RefreshCw size={15} className={busy ? 'spin' : ''} />
              {t('Регенерирај', 'Rigjenero', 'Regenerate')}
            </button>
          </div>
        </div>
      )}
      {tab === 'quiz' ? (
        quiz ? (
          <Quiz material={m} t={t} run={run} busy={busy} refresh={refresh} />
        ) : (
          <div className="panel quiz-preview">
            <div className="row between">
              <h3>{t('Провери го знаењето', 'Kontrollo njohuritë')}</h3>
              {!teacher && (
                <button className="button primary" onClick={() => setQuiz(true)}>
                  {t('Започни квиз', 'Fillo kuizin')}
                  <ArrowRight size={17} />
                </button>
              )}
            </div>
            {m.content.quiz.map((q, i) => (
              <div className="question-preview" key={i}>
                <div className="row between">
                  <span className="eyebrow">
                    {t('ПРАШАЊЕ', 'PYETJA')} {i + 1} · {q.points} {t('поени', 'pikë')}
                  </span>
                  <span className="badge">{difficultyLabel(q.difficulty, t)}</span>
                </div>
                {editing ? (
                  <>
                    <Field label={t('Прашање', 'Pyetja')}>
                      <input
                        value={q.prompt}
                        onChange={(e) =>
                          setM({
                            ...m,
                            content: {
                              ...m.content,
                              quiz: m.content.quiz.map((x, j) =>
                                j === i ? { ...x, prompt: e.target.value } : x,
                              ),
                            },
                          })
                        }
                      />
                    </Field>
                    <Field label={t('Опции (една по ред)', 'Opsionet (një për rresht)')}>
                      <textarea
                        value={q.options.join('\n')}
                        onChange={(e) =>
                          setM({
                            ...m,
                            content: {
                              ...m.content,
                              quiz: m.content.quiz.map((x, j) =>
                                j === i ? { ...x, options: e.target.value.split('\n') } : x,
                              ),
                            },
                          })
                        }
                      />
                    </Field>
                    <Field label={t('Точен одговор', 'Përgjigjja e saktë', 'Correct answer')}>
                      <input
                        value={q.answer}
                        onChange={(e) =>
                          setM({
                            ...m,
                            content: {
                              ...m.content,
                              quiz: m.content.quiz.map((x, j) =>
                                j === i ? { ...x, answer: e.target.value } : x,
                              ),
                            },
                          })
                        }
                      />
                    </Field>
                    <Field label={t('Објаснување', 'Shpjegimi')}>
                      <textarea
                        value={q.explanation}
                        onChange={(e) =>
                          setM({
                            ...m,
                            content: {
                              ...m.content,
                              quiz: m.content.quiz.map((x, j) =>
                                j === i ? { ...x, explanation: e.target.value } : x,
                              ),
                            },
                          })
                        }
                      />
                    </Field>
                  </>
                ) : (
                  <>
                    <h4>{q.prompt}</h4>
                    {q.options.map((o, j) => (
                      <p key={j}>
                        {String.fromCharCode(65 + j)}. {o}
                      </p>
                    ))}
                    {teacher && (
                      <div className="answer">
                        <b>
                          {t('Одговор', 'Përgjigjja')}: {q.answer}
                        </b>
                        <p>{q.explanation}</p>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="panel document">
          {editing ? (
            <textarea
              className="document-editor"
              value={m.content[tab]}
              onChange={(e) => setM({ ...m, content: { ...m.content, [tab]: e.target.value } })}
            />
          ) : (
            <Formatted text={m.content[tab]} />
          )}
        </div>
      )}
      {tab === 'exercises' && !teacher && (
        <div className="exercise-practice no-print">
          <SectionTitle title={t('Кратка вежба за проверка', 'Ushtrim i shkurtër kontrolli')} />
          <Quiz material={m} t={t} run={run} busy={busy} refresh={refresh} exercise />
        </div>
      )}
      <p className="muted no-print">
        {t(
          'За PDF, изберете „Зачувај како PDF“ во дијалогот за печатење. Се извезува избраниот дел.',
          'Për PDF, zgjidhni “Ruaj si PDF” në dialogun e printimit. Eksportohet pjesa e zgjedhur.',
        )}
      </p>
    </div>
  );
}

export function Quiz({
  material,
  t,
  run,
  busy,
  refresh,
  exercise = false,
}: {
  material: Material;
  t: T;
  run: Run;
  busy: boolean;
  refresh: () => Promise<void>;
  exercise?: boolean;
}) {
  const [answers, setAnswers] = useState<Record<number, string>>({}),
    [started] = useState(Date.now()),
    [result, setResult] = useState<{
      score: number;
      feedback: { correct: boolean; answer: string; explanation: string }[];
    } | null>(null);
  return (
    <form
      className="panel quiz-form"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          setResult(
            await api('/materials/' + material.id + '/submit', {
              answers,
              duration: Math.round((Date.now() - started) / 1000),
              kind: exercise ? 'exercise' : 'quiz',
            }),
          );
          await refresh();
        });
      }}
    >
      {result && (
        <div className="result-banner">
          <Trophy size={36} />
          <div>
            <h2>{result.score}%</h2>
            <p>
              {t(
                'Резултатот е зачуван. Препораките се ажурирани.',
                'Rezultati u ruajt. Rekomandimet u përditësuan.',
              )}
            </p>
          </div>
        </div>
      )}
      {(exercise ? material.content.quiz.slice(0, 1) : material.content.quiz).map((q, i) => (
        <fieldset key={i} disabled={!!result || busy}>
          <legend>
            <span className="step-number">{i + 1}</span>
            {q.prompt}
          </legend>
          {q.type === 'short' ? (
            <input
              aria-label={q.prompt}
              required
              value={answers[i] || ''}
              onChange={(e) => setAnswers({ ...answers, [i]: e.target.value })}
            />
          ) : (
            q.options.map((o, j) => (
              <label className={'quiz-option ' + (answers[i] === o ? 'selected' : '')} key={j}>
                <input
                  type="radio"
                  required
                  name={'q' + i}
                  value={o}
                  checked={answers[i] === o}
                  onChange={() => setAnswers({ ...answers, [i]: o })}
                />
                <span>{o}</span>
              </label>
            ))
          )}
          {result && (
            <div className={'feedback ' + (result.feedback[i].correct ? 'correct' : 'incorrect')}>
              <b>
                {result.feedback[i].correct
                  ? t('Точно!', 'Saktë!')
                  : t('Да го разгледаме повторно.', 'Le ta shikojmë përsëri.')}
              </b>
              <p>
                {result.feedback[i].answer} — {result.feedback[i].explanation}
              </p>
            </div>
          )}
        </fieldset>
      ))}
      {!result && (
        <button className="button primary" disabled={busy}>
          <Check size={17} />
          {t('Предај одговори', 'Dorëzo përgjigjet')}
        </button>
      )}
    </form>
  );
}
