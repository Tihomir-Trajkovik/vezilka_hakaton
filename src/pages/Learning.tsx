import { ArrowUpRight, LoaderCircle, Send, Target } from 'lucide-react';
import { useState } from 'react';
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
import { api, type Lang, type Material, type Snapshot } from '../types';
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
        title={t('Твојот следен чекор започнува тука.', 'Hapi yt i radhës fillon këtu.', 'Your next step starts here.')}
        sub={t('Препораки што растат заедно со твоето знаење.', 'Rekomandime që rriten bashkë me njohuritë e tua.', 'Recommendations that grow with your knowledge.')}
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
                <span className="badge green">{difficultyLabel(topic.difficulty, t)}</span>
              </div>
              <h2>{t(topic.title, topic.title_sq, topic.title_en || topic.title)}</h2>
              <p>
                {!topic.attempts
                  ? t('Започни со краток квиз за да го откриеме твоето почетно ниво.', 'Fillo me një kuiz të shkurtër për të zbuluar nivelin tënd fillestar.', 'Start with a short quiz to discover your starting level.')
                  : topic.score < 60
                    ? t(
                        `Просекот ти е ${topic.score}%. Повтори ги основите и работи со поедноставни примери.`,
                        `Mesatarja jote është ${topic.score}%. Përsërit bazat dhe puno me shembuj më të thjeshtë.`,
                      )
                    : topic.score >= 85
                      ? t(
                          `Одлична основа: ${topic.score}%. Подготвен си за посложени предизвици.`,
                          `Baza të forta: ${topic.score}%. Je gati për sfida më të ndërlikuara.`,
                        )
                      : t(
                          `Напредуваш со ${topic.score}%. Продолжи со практична примена на знаењето.`,
                          `Po përparon me ${topic.score}%. Vazhdo me zbatimin praktik të njohurive.`,
                        )}
              </p>
              <div className="progress-track">
                <i style={{ width: topic.score + '%' }} />
              </div>
              <ol className="learning-steps">
                <li>{t('Прочитај ги клучните концепти', 'Lexo konceptet kryesore', 'Read the key concepts')}</li>
                <li>{t('Разгледај решен пример', 'Shiko një shembull të zgjidhur', 'Review a worked example')}</li>
                <li>
                  {topic.difficulty === 'beginner'
                    ? t('Реши ги основните вежби', 'Zgjidh ushtrimet bazë', 'Solve the basic exercises')
                    : topic.difficulty === 'advanced'
                      ? t('Пробај го напредниот предизвик', 'Provo sfidën e avancuar', 'Try the advanced challenge')
                      : t('Примени го знаењето во вежба', 'Zbato njohuritë në një ushtrim', 'Apply knowledge in an exercise')}
                </li>
                <li>{t('Провери се со квиз', 'Kontrollo veten me kuiz', 'Test yourself with a quiz')}</li>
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
                  {t('Наставникот сè уште нема споделено материјали.', 'Mësuesi ende nuk ka ndarë materiale.', 'The teacher has not shared any materials yet.')}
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
            {t('Запиши се за да добиваш персонализирани препораки.', 'Regjistrohu për të marrë rekomandime të personalizuara.', 'Enroll to receive personalized recommendations.')}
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
}: {
  data: Snapshot;
  lang: Lang;
  t: T;
  teacher: boolean;
}) {
  const results = [...data.attempts].reverse().slice(-12);
  return (
    <>
      <PageTitle
        title={t('Секој чекор раскажува приказна.', 'Çdo hap tregon një histori.', 'Every step tells a story.')}
        sub={
          teacher
            ? t('Следете го успехот на учениците во вашите курсеви.', 'Ndiqni suksesin e nxënësve në kurset tuaja.', 'Track student success in your courses.')
            : t('Погледни колку далеку стигна — и каде одиш понатаму.', 'Shiko sa larg ke arritur — dhe ku do të shkosh më tej.', 'See how far you have come — and where you are going next.')
        }
      />
      <div className="analytics-grid">
        <div className="panel">
          <SectionTitle title={t('Резултати низ времето', 'Rezultatet me kalimin e kohës', 'Scores over time')} />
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
              text={t('Првиот завршен квиз ја започнува приказната.', 'Kuizi i parë i përfunduar fillon historinë.', 'Your first completed quiz starts the story.')}
            />
          )}
        </div>
        <div className="panel">
          <SectionTitle title={t('Совладаност по предмет', 'Zotërimi sipas lëndës', 'Mastery by subject')} />
          {data.topics.map((topic) => (
            <div className="mastery" key={topic.course_id}>
              <div className="row between">
                <b>{t(topic.title, topic.title_sq, topic.title_en || topic.title)}</b>
                <b>{topic.score}%</b>
              </div>
              <div className="progress-track">
                <i style={{ width: topic.score + '%' }} />
              </div>
              <small>
                {!topic.attempts
                  ? t('Нема резултати', 'Pa rezultate', 'No results')
                  : topic.score >= 85
                    ? t('Силна страна', 'Pikë e fortë', 'Strong area')
                    : topic.score < 60
                      ? t('Потребно е вежбање', 'Nevojitet praktikë', 'Needs practice')
                      : t('Добар напредок', 'Progres i mirë', 'Good progress')}{' '}
                · {topic.attempts} {t('обиди', 'përpjekje', 'attempts')}
              </small>
            </div>
          ))}
        </div>
      </div>
      <SectionTitle title={t('Историја на активности', 'Historiku i aktiviteteve', 'Activity history')} />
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
                  {new Date(a.created_at).toLocaleDateString(lang === 'mk' ? 'mk-MK' : lang === 'sq' ? 'sq-AL' : 'en-US')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.attempts.length && (
          <Empty text={t('Нема завршени активности.', 'Nuk ka aktivitete të përfunduara.', 'No completed activities.')} />
        )}
      </div>
    </>
  );
}

export function Chat({
  lang,
  teacher,
  t,
  run,
  busy,
}: {
  lang: Lang;
  teacher: boolean;
  t: T;
  run: Run;
  busy: boolean;
}) {
  const [messages, setMessages] = useState<{ role: string; content: string; source?: string }[]>(
      [],
    ),
    [input, setInput] = useState('');
  const send = (message: string) => {
    if (!message.trim()) return;
    run(async () => {
      const next = [...messages, { role: 'user', content: message }];
      setMessages(next);
      setInput('');
      try {
        const result = await api('/chat', { messages: next.slice(-12), lang });
        setMessages([...next, { role: 'assistant', ...result }]);
      } catch (e) {
        setMessages(messages);
        setInput(message);
        throw e;
      }
    });
  };
  return (
    <>
      <PageTitle
        title={t('Добро прашање менува сè.', 'Një pyetje e mirë ndryshon gjithçka.', 'A good question changes everything.')}
        sub={t('Простор за идеи, објаснувања и нови перспективи.', 'Hapësirë për ide, shpjegime dhe këndvështrime të reja.', 'A space for ideas, explanations, and new perspectives.')}
      />
      <div className="panel chat-panel">
        <div className="chat-messages" aria-live="polite">
          {!messages.length ? (
            <div className="chat-welcome">
              <span className="chat-symbol">✳</span>
              <h2>{t('Што ќе истражуваме денес?', 'Çfarë do të eksplorojmë sot?', 'What shall we explore today?')}</h2>
              <p>
                {t('Прашај слободно. Љубопитноста е секогаш добредојдена.', 'Pyet lirisht. Kureshtja është gjithmonë e mirëpritur.', 'Ask freely. Curiosity is always welcome.')}
              </p>
              <div className="suggestion-grid">
                {(teacher
                  ? [
                      t('Предложи групна активност за равенки.', 'Sugjero një aktivitet në grup për ekuacionet.', 'Suggest a group activity for equations.'),
                      t('Како да ја објаснам фотосинтезата?', 'Si ta shpjegoj fotosintezën?', 'How should I explain photosynthesis?'),
                    ]
                  : [
                      t('Дај ми насока за решавање равенки.', 'Më jep një udhëzim për zgjidhjen e ekuacioneve.', 'Give me a hint for solving equations.'),
                      t('Објасни ми ги програмските циклуси.', 'Më shpjego ciklet në programim.', 'Explain programming loops to me.'),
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
            messages.map((m, i) => (
              <div key={i} className={'chat-message ' + m.role}>
                <span className="avatar small">{m.role === 'assistant' ? '✳' : '↗'}</span>
                <div>
                  {m.source && (
                    <span className="eyebrow">
                      {m.source === 'demo' ? t('ДЕМО ОДГОВОР', 'PËRGJIGJE DEMO', 'DEMO RESPONSE') : 'QWEN AI'}
                    </span>
                  )}
                  <Formatted text={m.content} />
                </div>
              </div>
            ))
          )}
          {busy && (
            <div className="row muted">
              <LoaderCircle size={18} className="spin" />
              {t('Размислуваме…', 'Po mendojmë…', 'Thinking…')}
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
            placeholder={t('Твоето следно добро прашање…', 'Pyetja jote e mirë e radhës…', 'Your next good question…')}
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
          {t('AI може да направи грешки. Проверете ги важните информации.', 'AI mund të bëjë gabime. Verifikoni informacionet e rëndësishme.', 'AI can make mistakes. Verify important information.')}
        </small>
      </div>
    </>
  );
}
