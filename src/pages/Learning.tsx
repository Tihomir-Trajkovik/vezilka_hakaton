import { tagLabel } from '../tags';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  LoaderCircle,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ReadinessGauge } from '../components/ReadinessGauge';
import {
  difficultyLabel,
  Empty,
  Formatted,
  PageTitle,
  SectionTitle,
  type Run,
  type T,
} from '../components/ui';
import { displayDate } from '../date';
import {
  api,
  type ChatSessionSummary,
  type Citation,
  type Course,
  type Lang,
  type Material,
  type ProfileSignals,
  type Snapshot,
} from '../types';

export function Learning({
  data,
  lang,
  t,
  open,
  courses,
  practice,
  busy,
}: {
  data: Snapshot;
  lang: Lang;
  t: T;
  open: (m: Material) => void;
  courses: () => void;
  practice: (id: number) => void;
  busy: boolean;
}) {
  return (
    <>
      <PageTitle
        title={t(
          'Твојот следен чекор започнува тука.',
          'Hapi yt i radhës fillon këtu.',
          'Your next step starts here.',
        )}
        sub={t(
          'Препораки што растат заедно со твоето знаење.',
          'Rekomandime që rriten bashkë me njohuritë e tua.',
          'Recommendations that grow with your knowledge.',
        )}
      />
      <div className="learning-grid">
        {data.topics.map((topic) => {
          const materials = data.materials.filter(
            (m) => m.course_id === topic.course_id && m.lang === lang,
          );
          const material = materials[0];
          return (
            <div className="panel recommendation" key={topic.course_id}>
              <div className="row between">
                <span className="mini-icon green">
                  <Target />
                </span>
                <div className="row">
                  {topic.attempts > 0 && topic.predictedGrade && (
                    <span className={'badge ' + (topic.readyForExam ? 'green' : 'peach')}>
                      {t('Оценка', 'Nota')}: {topic.predictedGrade}/10
                    </span>
                  )}
                  <span className="badge green">{difficultyLabel(topic.difficulty, t)}</span>
                </div>
              </div>
              <h2>{t(topic.title, topic.title_sq, topic.title_en || topic.title)}</h2>
              <p>
                {!topic.attempts
                  ? t(
                      'Започни со краток квиз за да го откриеме твоето почетно ниво.',
                      'Fillo me një kuiz të shkurtër për të zbuluar nivelin tënd fillestar.',
                      'Start with a short quiz to discover your starting level.',
                    )
                  : topic.score < 60
                    ? t(
                        `Просекот ти е ${topic.score}%. Повтори ги основите и работи со поедноставни примери.`,
                        `Mesatarja jote është ${topic.score}%. Përsërit bazat dhe puno me shembuj më të thjeshtë.`,
                        `Your average is ${topic.score}%. Review the basics and work with simpler examples.`,
                      )
                    : topic.score >= 85
                      ? t(
                          `Одлична основа: ${topic.score}%. Подготвен си за посложени предизвици.`,
                          `Baza të forta: ${topic.score}%. Je gati për sfida më të ndërlikuara.`,
                          `Strong foundation: ${topic.score}%. You are ready for more challenging tasks.`,
                        )
                      : t(
                          `Напредуваш со ${topic.score}%. Продолжи со практична примена на знаењето.`,
                          `Po përparon me ${topic.score}%. Vazhdo me zbatimin praktik të njohurive.`,
                          `You are progressing with ${topic.score}%. Keep applying your knowledge.`,
                        )}
              </p>
              <div className="progress-track">
                <i style={{ width: topic.score + '%' }} />
              </div>
              <ol className="learning-steps">
                <li>
                  {t(
                    'Прочитај ги клучните концепти',
                    'Lexo konceptet kryesore',
                    'Read the key concepts',
                  )}
                </li>
                <li>
                  {t(
                    'Разгледај решен пример',
                    'Shiko një shembull të zgjidhur',
                    'Review a worked example',
                  )}
                </li>
                <li>
                  {topic.difficulty === 'beginner'
                    ? t(
                        'Реши ги основните вежби',
                        'Zgjidh ushtrimet bazë',
                        'Solve the basic exercises',
                      )
                    : topic.difficulty === 'advanced'
                      ? t(
                          'Пробај го напредниот предизвик',
                          'Provo sfidën e avancuar',
                          'Try the advanced challenge',
                        )
                      : t(
                          'Примени го знаењето во вежба',
                          'Zbato njohuritë në një ushtrim',
                          'Apply knowledge in an exercise',
                        )}
                </li>
                <li>
                  {t('Провери се со квиз', 'Kontrollo veten me kuiz', 'Test yourself with a quiz')}
                </li>
              </ol>
              {material ? (
                <div className="row wrap">
                  <button
                    className="button primary"
                    disabled={busy}
                    onClick={() => practice(topic.course_id)}
                  >
                    {busy ? <LoaderCircle className="spin" size={17} /> : <Target size={17} />}
                    {t('Прилагодена вежба', 'Ushtrim i përshtatur', 'Adaptive exercise')}
                  </button>
                  <button className="text-button" onClick={() => open(material)}>
                    {t('Материјал за учење', 'Material mësimor', 'Learning material')}
                  </button>
                </div>
              ) : (
                <p>
                  {t(
                    'Наставникот сè уште нема споделено материјали.',
                    'Mësuesi ende nuk ka ndarë materiale.',
                    'The teacher has not shared any materials yet.',
                  )}
                </p>
              )}
            </div>
          );
        })}
      </div>
      {!data.topics.length && (
        <div className="panel empty">
          <Target size={36} />
          <h3>{t('Избери го првиот курс', 'Zgjidh kursin e parë', 'Choose your first course')}</h3>
          <p>
            {t(
              'Запиши се за да добиваш персонализирани препораки.',
              'Regjistrohu për të marrë rekomandime të personalizuara.',
              'Enroll to receive personalized recommendations.',
            )}
          </p>
          <button className="button primary" onClick={courses}>
            {t('Истражи курсеви', 'Eksploro kurset', 'Explore courses')}
          </button>
        </div>
      )}
    </>
  );
}

export function Progress({
  data,
  lang,
  t,
  teacher,
  onOpenNetwork,
}: {
  data: Snapshot;
  lang: Lang;
  t: T;
  teacher: boolean;
  onOpenNetwork?: () => void;
}) {
  const results = [...data.attempts].reverse().slice(-12);
  const readiness = data.readiness;
  return (
    <>
      <PageTitle
        title={t(
          'Секој чекор раскажува приказна.',
          'Çdo hap tregon një histori.',
          'Every step tells a story.',
        )}
        sub={
          teacher
            ? t(
                'Следете го успехот на учениците во вашите курсеви.',
                'Ndiqni suksesin e nxënësve në kurset tuaja.',
              )
            : t(
                'Погледни ја твојата испитна подготвеност со прогнозирана оценка пред самиот испит.',
                'Shiko gatishmërinë tënde për provim me notë të parashikuar para provimit.',
              )
        }
      />

      {!teacher && readiness && (
        <div className="panel readiness-hero spaced">
          <ReadinessGauge
            percentage={readiness.overallReadiness}
            grade={readiness.predictedGrade}
            ready={readiness.readyForExam}
            assessed={readiness.assessedCourses > 0}
            t={t}
          />
          <div className="readiness-hero-copy">
            <span className="eyebrow">
              {t('МЕРАЧ НА ИСПИТНА ПОДГОТВЕНОСТ', 'MATËSI I GATISHMËRISË PËR PROVIM')}
            </span>
            <h2>
              {readiness.assessedCourses === 0
                ? t(
                    'Започни со квиз за проценка на подготвеноста',
                    'Fillo me një kuiz për vlerësimin e gatishmërisë',
                  )
                : readiness.readyForExam
                  ? t(
                      `Подготвен си за испит (${readiness.overallReadiness}% · оценка ${readiness.predictedGrade}/10)`,
                      `Je gati për provim (${readiness.overallReadiness}% · nota ${readiness.predictedGrade}/10)`,
                      `Ready for an exam (${readiness.overallReadiness}% · estimated grade ${readiness.predictedGrade}/10)`,
                    )
                  : t(
                      `Потребна е дополнителна подготовка (${readiness.overallReadiness}%)`,
                      `Nevojitet përgatitje shtesë (${readiness.overallReadiness}%)`,
                      `More preparation needed (${readiness.overallReadiness}%)`,
                    )}
            </h2>
            <p className="muted">
              {t(
                'Оценките се пресметуваат директно според наставните квизови и прашањата од твоите професори, за однапред да знаеш каде стоиш.',
                'Notat llogariten drejtpërdrejt sipas kuizeve dhe pyetjeve të mësuesve, që të dish paraprakisht ku gjendesh.',
              )}
            </p>
            {onOpenNetwork && (
              <button className="button secondary" onClick={onOpenNetwork}>
                <Users size={16} />
                {t(
                  'Најди врсник или наставник за помош',
                  'Gjej bashkëmoshatar ose mësues për ndihmë',
                )}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="analytics-grid">
        <div className="panel">
          <SectionTitle
            title={t('Резултати низ времето', 'Rezultatet me kalimin e kohës', 'Scores over time')}
          />
          {results.length ? (
            <div
              className="bar-chart"
              role="img"
              aria-label={results.map((a) => `${a.title}: ${a.score}%`).join(', ')}
            >
              <div className="chart-scale">
                <span>100%</span>
                <span>50%</span>
                <span>0%</span>
              </div>
              <div className="chart-bars">
                {results.map((a) => (
                  <div className="chart-column" key={a.id}>
                    <span>{a.score}%</span>
                    <div
                      style={{ height: `${Math.max(2, a.score)}%` }}
                      className={a.score >= 85 ? 'excellent' : a.score < 60 ? 'needs-work' : ''}
                    />
                    <small>{displayDate(new Date(a.created_at), lang)}</small>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <Empty
              text={t(
                'Првиот завршен квиз ја започнува приказната.',
                'Kuizi i parë i përfunduar fillon historinë.',
                'Your first completed quiz starts the story.',
              )}
            />
          )}
        </div>
        <div className="panel">
          <SectionTitle
            title={t('Совладаност и прогноза по предмет', 'Zotërimi dhe parashikimi sipas lëndës')}
          />
          {data.topics.map((topic) => (
            <div className="mastery" key={topic.course_id}>
              <div className="row between">
                <b>{t(topic.title, topic.title_sq, topic.title_en || topic.title)}</b>
                <b>
                  {topic.score}%{' '}
                  {topic.attempts > 0 && topic.predictedGrade ? `· ${topic.predictedGrade}/10` : ''}
                </b>
              </div>
              <div className="progress-track">
                <i style={{ width: topic.score + '%' }} />
              </div>
              <small>
                {!topic.attempts
                  ? t('Нема резултати', 'Pa rezultate', 'No results')
                  : topic.score >= 85
                    ? t('Силна страна · Подготвен за испит', 'Pikë e fortë · Gati për provim')
                    : topic.score < 60
                      ? t('Потребно е вежбање', 'Nevojitet praktikë', 'Needs practice')
                      : t('Добар напредок', 'Progres i mirë', 'Good progress')}{' '}
                · {topic.attempts} {t('обиди', 'përpjekje', 'attempts')}
              </small>
            </div>
          ))}
        </div>
      </div>
      <SectionTitle
        title={t('Историја на активности', 'Historiku i aktiviteteve', 'Activity history')}
      />
      <div className="panel table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t('Активност', 'Aktiviteti', 'Activity')}</th>
              {teacher && <th>{t('Ученик', 'Nxënësi', 'Student')}</th>}
              <th>{t('Резултат', 'Rezultati', 'Score')}</th>
              <th>{t('Време', 'Koha', 'Time')}</th>
              <th>{t('Тежина', 'Vështirësia', 'Difficulty')}</th>
              <th>{t('Датум', 'Data', 'Date')}</th>
            </tr>
          </thead>
          <tbody>
            {data.attempts.map((a) => (
              <tr key={a.id}>
                <td>{a.title}</td>
                {teacher && <td>{a.name}</td>}
                <td>
                  <span className={'badge ' + (a.score >= 60 ? 'green' : 'peach')}>{a.score}%</span>
                </td>
                <td>
                  {Math.floor(a.duration / 60)}:{String(a.duration % 60).padStart(2, '0')}
                </td>
                <td>{difficultyLabel(a.difficulty, t)}</td>
                <td>
                  {new Date(a.created_at).toLocaleDateString(
                    lang === 'mk' ? 'mk-MK' : lang === 'sq' ? 'sq-AL' : 'en-US',
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.attempts.length && (
          <Empty
            text={t(
              'Нема завршени активности.',
              'Nuk ka aktivitete të përfunduara.',
              'No completed activities.',
            )}
          />
        )}
      </div>
    </>
  );
}

type ChatMessage = {
  role: string;
  content: string;
  source?: string;
  groundingStatus?: 'grounded' | 'partial' | 'beyond_curriculum';
  citations?: Citation[];
  profileSignals?: ProfileSignals;
};

export function Chat({
  lang,
  teacher,
  courses,
  t,
  run,
  busy,
  onProfileChanged,
}: {
  lang: Lang;
  teacher: boolean;
  courses: Course[];
  t: T;
  run: Run;
  busy: boolean;
  onProfileChanged?: () => Promise<void>;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [input, setInput] = useState('');
  const [courseId, setCourseId] = useState<string>('');
  const [mode, setMode] = useState<'socratic' | 'direct'>('socratic');
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});

  const loadSessions = async () => {
    try {
      const list = await api<ChatSessionSummary[]>('/chat/sessions');
      setSessions(list);
    } catch {}
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const openSession = (sessionId: number) =>
    run(async () => {
      const data = await api<{ session: ChatSessionSummary; messages: ChatMessage[] }>(
        `/chat/sessions/${sessionId}`,
      );
      setActiveSessionId(data.session.id);
      setMessages(data.messages || []);
      setCourseId(data.session.course_id ? String(data.session.course_id) : '');
      setMode(data.session.mode === 'direct' ? 'direct' : 'socratic');
      setExpanded({});
    });

  const startNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    setExpanded({});
    setInput('');
  };

  const deleteSession = (sessionId: number) =>
    run(async () => {
      await api(`/chat/sessions/${sessionId}`, undefined, 'DELETE');
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        startNewChat();
      }
    });

  const send = (message: string) => {
    if (!message.trim()) return;
    run(async () => {
      const next: ChatMessage[] = [...messages, { role: 'user', content: message }];
      setMessages(next);
      setInput('');
      try {
        const result = await api('/chat', {
          messages: next.slice(-12).map(({ role, content }) => ({ role, content })),
          lang,
          course_id: courseId ? Number(courseId) : undefined,
          mode,
          session_id: activeSessionId ?? undefined,
        });
        if (result.sessionId) setActiveSessionId(result.sessionId);
        setMessages([...next, { role: 'assistant', ...result }]);
        await loadSessions();
        if (
          result.profileSignals?.detectedInterests?.length ||
          result.profileSignals?.detectedHelpNeeds?.length ||
          result.profileSignals?.beyondCurriculumTopics?.length ||
          result.profileSignals?.updatedProfileSummary
        ) {
          await onProfileChanged?.();
        }
      } catch (e) {
        setMessages(messages);
        setInput(message);
        throw e;
      }
    });
  };

  const renderGrounding = (status?: ChatMessage['groundingStatus']) => {
    if (!status) return null;
    if (status === 'grounded') {
      return (
        <span className="grounding-pill grounded">
          <CheckCircle2 size={13} />
          {t('Поткрепено со наставна програма', 'Mbështetur në programin mësimor')}
        </span>
      );
    }
    if (status === 'beyond_curriculum') {
      return (
        <span className="grounding-pill beyond">
          <Sparkles size={13} />
          {t(
            'Надвор од програма · Сигнал за напредно менторство',
            'Jashtë programit · Sinjal për mentorim të avancuar',
          )}
        </span>
      );
    }
    return (
      <span className="grounding-pill partial">
        <AlertTriangle size={13} />
        {t('Делумно поткрепено', 'Pjesërisht e mbështetur')}
      </span>
    );
  };

  return (
    <>
      <PageTitle
        title={t(
          'Доверлив AI Тутор за твојата програма.',
          'Tutor AI i besueshëm për programin tënd.',
        )}
        sub={t(
          'Одговорите се потпираат на наставните материјали со цитати и автоматски го градат твојот профил за вмрежување.',
          'Përgjigjet mbështeten në materialet mësimore me citime dhe ndërtojnë automatikisht profilin tënd për rrjetëzim.',
        )}
      />

      <div className="panel tutor-toolbar spaced">
        <div className="row wrap">
          <div className="row">
            <BookOpen size={16} />
            <select
              aria-label={t('Фокус на курс', 'Fokusi i kursit')}
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="compact-select"
            >
              <option value="">{t('Сите мои курсеви', 'Të gjitha kurset e mia')}</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {t(c.title, c.title_sq, c.title_en || c.title)}
                </option>
              ))}
            </select>
          </div>
          {!teacher && (
            <div className="mode-switch">
              <button
                type="button"
                className={mode === 'socratic' ? 'active' : ''}
                onClick={() => setMode('socratic')}
              >
                {t('Сократовски тутор', 'Tutor Sokratik')}
              </button>
              <button
                type="button"
                className={mode === 'direct' ? 'active' : ''}
                onClick={() => setMode('direct')}
              >
                {t('Директен водич', 'Udhëzues direkt')}
              </button>
            </div>
          )}
        </div>
        <span className="trust-note">
          <ShieldCheck size={15} />
          {t(
            'Цитирани наставни извори + автоматско вмрежување',
            'Burime të cituara mësimore + rrjetëzim automatik',
          )}
        </span>
      </div>

      <div className="chat-workspace">
        <div className="panel chat-panel">
          <div className="chat-messages" aria-live="polite">
            {!messages.length ? (
              <div className="chat-welcome">
                <span className="chat-symbol">✳</span>
                <h2>
                  {t(
                    'Што ќе истражуваме денес?',
                    'Çfarë do të eksplorojmë sot?',
                    'What shall we explore today?',
                  )}
                </h2>
                <p>
                  {t(
                    'Прашај за материјалот од часот или сподели интерес надвор од програмата за AI препораки.',
                    'Pyet për materialin e orës ose ndaj një interes jashtë programit për rekomandime AI.',
                  )}
                </p>
                <div className="suggestion-grid">
                  {(teacher
                    ? [
                        t(
                          'Предложи групна активност за равенки.',
                          'Sugjero një aktivitet në grup për ekuacionet.',
                          'Suggest a group activity for equations.',
                        ),
                        t(
                          'Како да ја објаснам фотосинтезата?',
                          'Si ta shpjegoj fotosintezën?',
                          'How should I explain photosynthesis?',
                        ),
                      ]
                    : [
                        t(
                          'Дај ми насока за решавање квадратни равенки без веднаш да го кажеш решението.',
                          'Më jep një udhëzim për ekuacionet kuadratike pa ma dhënë menjëherë zgjidhjen.',
                        ),
                        t(
                          'Објасни ми ги циклусите во Python со пример.',
                          'Më shpjego ciklet në Python me shembull.',
                        ),
                        t(
                          'Сакам да научам повеќе надвор од програмата: како работат Трансформери и машинско учење? Инаку обожавам роботика и дронови!',
                          'Dua të mësoj jashtë programit: si funksionojnë Transformers dhe machine learning? Më pëlqen shumë robotika!',
                        ),
                      ]
                  ).map((s) => (
                    <button key={s} onClick={() => send(s)} disabled={busy}>
                      {s}
                      <ArrowUpRight size={16} />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => {
                const citations = m.citations || [];
                const signals = m.profileSignals || {};
                const hasSignals =
                  (signals.detectedInterests?.length || 0) +
                    (signals.detectedHelpNeeds?.length || 0) +
                    (signals.beyondCurriculumTopics?.length || 0) >
                    0 || Boolean(signals.updatedProfileSummary);
                return (
                  <div key={i} className={'chat-message ' + m.role}>
                    <span className="avatar small">{m.role === 'assistant' ? '✳' : '↗'}</span>
                    <div className="chat-bubble-body">
                      {m.role === 'assistant' && (
                        <div className="row wrap chat-meta-row">
                          {m.source && (
                            <span className="eyebrow">
                              {m.source === 'demo'
                                ? t('ДЕМО ОДГОВОР', 'PËRGJIGJE DEMO')
                                : 'QWEN AI'}
                            </span>
                          )}
                          {renderGrounding(m.groundingStatus)}
                        </div>
                      )}
                      <Formatted text={m.content} />

                      {m.role === 'assistant' && citations.length > 0 && (
                        <div className="citations-box">
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => setExpanded((prev) => ({ ...prev, [i]: !prev[i] }))}
                          >
                            <BookOpen size={14} />
                            {t('Цитирани наставни извори', 'Burime të cituara mësimore')} (
                            {citations.length})
                            {expanded[i] ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                          {expanded[i] && (
                            <div className="citations-list">
                              {citations.map((c, idx) => (
                                <div className="citation-item" key={idx}>
                                  <div className="row between">
                                    <b>
                                      {c.courseTitle} — {c.title}
                                    </b>
                                    <small>{Math.round((c.similarity || 0) * 100)}%</small>
                                  </div>
                                  <p>{c.excerpt}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {m.role === 'assistant' && hasSignals && (
                        <div className="profile-signal-bar">
                          <span className="signal-title">
                            <Sparkles size={13} />
                            {t(
                              'AI профилот за вмрежување е ажуриран:',
                              'Profili AI i rrjetëzimit u përditësua:',
                            )}
                          </span>
                          {signals.updatedProfileSummary && (
                            <p className="signal-summary">“{signals.updatedProfileSummary}”</p>
                          )}
                          <div className="tag-list">
                            {(signals.detectedInterests || []).map((tag) => (
                              <span className="tag-chip" key={'i-' + tag}>
                                ♥ {tagLabel(tag, lang)}
                              </span>
                            ))}
                            {(signals.detectedHelpNeeds || []).map((tag) => (
                              <span className="tag-chip" key={'h-' + tag}>
                                ? {tagLabel(tag, lang)}
                              </span>
                            ))}
                            {(signals.beyondCurriculumTopics || []).map((tag) => (
                              <span className="tag-chip accent" key={'b-' + tag}>
                                ★ {tagLabel(tag, lang)}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            {busy && (
              <div className="row muted">
                <LoaderCircle size={18} className="spin" />
                {t(
                  'Размислуваме и проверуваме наставни извори…',
                  'Po mendojmë dhe po kontrollojmë burimet…',
                )}
              </div>
            )}
          </div>
          <form
            className="chat-input"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              required
              maxLength={4000}
              placeholder={t(
                'Твоето следно добро прашање…',
                'Pyetja jote e mirë e radhës…',
                'Your next good question…',
              )}
              aria-label={t('Порака', 'Mesazhi', 'Message')}
            />
            <button
              className="button primary"
              aria-label={t('Испрати', 'Dërgo', 'Send')}
              disabled={busy || !input.trim()}
            >
              <Send size={19} />
            </button>
          </form>
          <small className="chat-disclaimer">
            {t(
              'AI може да направи грешки. Проверете ги цитираните наставни извори.',
              'AI mund të bëjë gabime. Verifikoni burimet e cituara mësimore.',
            )}
          </small>
        </div>

        {/* Right-side saved conversations sidebar */}
        <aside className="panel chat-history-sidebar">
          <div className="row between">
            <h3 className="chat-history-title">
              <History size={16} />
              {t('Зачувани разговори', 'Biseda të ruajtura')}
            </h3>
            <button
              type="button"
              className="button secondary chat-new-btn"
              disabled={busy}
              onClick={startNewChat}
            >
              <MessageSquarePlus size={15} />
              {t('Нов', 'E re')}
            </button>
          </div>
          {!sessions.length ? (
            <p className="muted chat-history-empty">
              {t(
                'Секој разговор со AI туторот автоматски се зачувува тука за лесен преглед.',
                'Çdo bisedë me tutorin AI ruhet automatikisht këtu për rishikim të lehtë.',
              )}
            </p>
          ) : (
            <div className="chat-history-list">
              {sessions.map((s) => {
                const isActive = s.id === activeSessionId;
                const courseLabel = t(
                  s.course_title || '',
                  s.course_title_sq || '',
                  s.course_title_en || s.course_title || '',
                );
                return (
                  <div key={s.id} className={'chat-history-item ' + (isActive ? 'active' : '')}>
                    <button
                      type="button"
                      className="chat-history-open"
                      disabled={busy}
                      onClick={() => openSession(s.id)}
                    >
                      <b>{s.title}</b>
                      <small className="muted">
                        {courseLabel ? `${courseLabel} · ` : ''}
                        {s.message_count} {t('пораки', 'mesazhe')} ·{' '}
                        {new Date(s.updated_at).toLocaleDateString(
                          lang === 'mk' ? 'mk-MK' : lang === 'sq' ? 'sq-AL' : 'en-US',
                        )}
                      </small>
                    </button>
                    <button
                      type="button"
                      className="icon-button chat-history-del"
                      aria-label={t('Избриши разговор', 'Fshi bisedën')}
                      disabled={busy}
                      onClick={() => deleteSession(s.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
