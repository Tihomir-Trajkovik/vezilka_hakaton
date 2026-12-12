import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Camera,
  ChartNoAxesCombined,
  Check,
  ChevronRight,
  CircleHelp,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Leaf,
  LoaderCircle,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Plus,
  Save,
  Settings,
  Sparkles,
  Sun,
  Target,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FloatingMessages } from './components/FloatingMessages';
import { ReadinessGauge } from './components/ReadinessGauge';

import {
  CourseArt,
  Empty,
  Field,
  levelLabel,
  Logo,
  MaterialList,
  PageTitle,
  SectionTitle,
  Stat,
  subjectLabel,
} from './components/ui';
import { displayDate } from './date';
import { english } from './english';
import { Courses, Library } from './pages/Courses';
import { Chat, Learning, Progress } from './pages/Learning';
import { Networking } from './pages/Networking';
import { Generator, MaterialView } from './pages/Teaching';
import { api, type Course, type Lang, type Material, type Snapshot, type User } from './types';
const errors: Record<string, [string, string, string]> = {
  invalid_credentials: [
    'Неточна е-пошта или лозинка.',
    'Email ose fjalëkalim i pasaktë.',
    'Incorrect email or password.',
  ],
  email_exists: [
    'Е-поштата веќе се користи.',
    'Email-i është në përdorim.',
    'This email is already in use.',
  ],
  validation: [
    'Проверете ги внесените податоци.',
    'Kontrolloni të dhënat.',
    'Check the information you entered.',
  ],
  forbidden: [
    'Немате пристап до оваа содржина.',
    'Nuk keni qasje në këtë përmbajtje.',
    'You do not have access to this content.',
  ],
  rate_limit: [
    'Премногу обиди. Обидете се подоцна.',
    'Shumë përpjekje. Provoni më vonë.',
    'Too many attempts. Try again later.',
  ],
  request_failed: [
    'Барањето не успеа. Обидете се повторно.',
    'Kërkesa dështoi. Provoni përsëri.',
    'The request failed. Try again.',
  ],
  unauthorized: ['Најавете се повторно.', 'Hyni përsëri.', 'Please log in again.'],
  not_found: ['Содржината не е пронајдена.', 'Përmbajtja nuk u gjet.', 'Content not found.'],
  invalid_ai: [
    'Одговорот не е валиден. Обидете се повторно.',
    'Përgjigjja nuk është e vlefshme. Provoni përsëri.',
    'The response is invalid. Please try again.',
  ],
  unsupported_file: [
    'Поддржани се само .pdf, .txt и .md датотеки.',
    'Mbështeten vetëm skedarë .pdf, .txt dhe .md.',
    'Only .pdf, .txt, and .md files are supported.',
  ],
  file_too_large: [
    'Датотеката е преголема (максимум 50 MB).',
    'Skedari është shumë i madh (maksimumi 50 MB).',
    'The file is too large (maximum 50 MB).',
  ],
  empty_document: [
    'Не можевме да извлечеме текст од датотеката.',
    'Nuk mundëm të nxjerrim tekst nga skedari.',
    'Could not extract text from the uploaded document.',
  ],
};
export default function App() {
  const [lang, setLang] = useState<Lang>((localStorage.getItem('eduai-lang') as Lang) || 'mk');
  const [dark, setDark] = useState(localStorage.getItem('eduai-dark') === 'true');
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 760px)');
    const update = () => setCompact(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const [user, setUser] = useState<User | null>(null),
    [data, setData] = useState<Snapshot | null>(null),
    [page, setPage] = useState('dashboard');
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [toast, setToast] = useState(''),
    [mobile, setMobile] = useState(false),
    [accountOpen, setAccountOpen] = useState(false),
    [profileAvatar, setProfileAvatar] = useState('');
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const [auth, setAuth] = useState('landing'),
    [selectedCourse, setSelectedCourse] = useState<number | null>(null),
    [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const t = (mk: string, sq: string, en?: string) =>
    lang === 'mk' ? mk : lang === 'sq' ? sq : en || english[mk] || mk;
  useEffect(() => {
    localStorage.setItem('eduai-lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    localStorage.setItem('eduai-dark', String(dark));
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  useEffect(() => setProfileAvatar(user?.avatar || ''), [user?.avatar]);
  useEffect(() => {
    if (!accountOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!accountMenuRef.current?.contains(event.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [accountOpen]);
  const refresh = async () => {
    const d = await api<Snapshot>('/state');
    setData(d);
    setUser(d.user);
  };
  useEffect(() => {
    refresh()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => setToast(''), 4000);
      return () => clearTimeout(id);
    }
  }, [toast]);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const notify = () =>
    setToast(t('Промените се зачувани.', 'Ndryshimet u ruajtën.', 'Changes saved.'));
  const logout = () =>
    run(async () => {
      await api('/auth/logout', {});
      setUser(null);
      setData(null);
      setAuth('landing');
      setPage('dashboard');
      setAccountOpen(false);
    });
  const go = (p: string) => {
    setPage(p);
    setMobile(false);
    setAccountOpen(false);
    setError('');
    setSelectedMaterial(null);
  };
  const teacher = user?.role === 'teacher';
  const nameParts = user?.name.trim().split(/\s+/) || [];
  const firstName = nameParts[0] || '';
  const lastName = nameParts.slice(1).join(' ');
  const initials = nameParts
    .map((part) => part[0])
    .slice(0, 2)
    .join('');
  const title = (c: Course) =>
    lang === 'mk' ? c.title : lang === 'sq' ? c.title_sq : c.title_en || c.title;
  const nav: [string, typeof BookOpen, string][] = [
    ['dashboard', LayoutDashboard, t('Преглед', 'Përmbledhje', 'Dashboard')],
    ['courses', BookOpen, t('Мои курсеви', 'Kurset e mia', 'My Courses')],
    [
      'assistant',
      Sparkles,
      teacher
        ? t('AI наставник', 'Asistenti AI', 'AI Tutor')
        : t('Мој пат на учење', 'Rruga ime e të nxënit', 'My Learning Path'),
    ],
    ['materials', FileText, t('Библиотека', 'Biblioteka', 'Library')],
    [
      'progress',
      ChartNoAxesCombined,
      t('Напредок и аналитика', 'Progresi dhe analiza', 'Progress & Analytics'),
    ],
    ['chat', MessageCircle, t('Разговарај со AI', 'Bisedo me AI', 'Chat with AI')],
    ['network', Users, t('Мрежа и поврзување', 'Rrjeti dhe lidhjet', 'Networking')],

    ...(teacher
      ? [
          ['users', Users, t('Ученици', 'Nxënësit', 'Students')] as [
            string,
            typeof BookOpen,
            string,
          ],
        ]
      : []),
  ];
  const languageControl = (
    <select
      aria-label={t('Јазик', 'Gjuha', 'Language')}
      value={lang}
      onChange={(e) => setLang(e.target.value as Lang)}
      className="language"
    >
      <option value="mk">МК · Македонски</option>
      <option value="sq">SQ · Shqip</option>
      <option value="en">EN · English</option>
    </select>
  );
  const themeControl = (
    <button
      className="icon-button"
      aria-label={t('Промени тема', 'Ndrysho temën', 'Toggle theme')}
      onClick={() => setDark(!dark)}
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
  const errorBox = error && (
    <div className="alert" role="alert">
      {errors[error]?.[lang === 'mk' ? 0 : lang === 'sq' ? 1 : 2] ||
        t(
          'Врската не успеа. Проверете дали серверот работи и обидете се повторно.',
          'Lidhja dështoi. Kontrolloni serverin dhe provoni përsëri.',
        )}
      <button aria-label={t('Затвори', 'Mbyll')} onClick={() => setError('')}>
        <X size={16} />
      </button>
    </div>
  );
  if (loading)
    return (
      <div className="loading-screen">
        <Logo
          onClick={() => {
            setSelectedCourse(null);
            go('dashboard');
          }}
        />
        <LoaderCircle className="spin" />
      </div>
    );
  if (!user)
    return (
      <div className="landing">
        <header>
          <Logo onClick={() => setAuth('landing')} />
          <div className="row">
            {languageControl}
            {themeControl}
            <button
              className="button secondary"
              onClick={() => setAuth(auth === 'landing' ? 'login' : 'landing')}
            >
              {auth === 'landing' ? t('Најави се', 'Hyr', 'Log in') : t('Почетна', 'Kryefaqja')}
            </button>
          </div>
        </header>
        <main className="landing-main">
          <div className="landing-copy">
            <span className="eyebrow">
              <span className="status-dot" />
              {t('ПОМАЛКУ ПРЕЧКИ. ПОВЕЌЕ МОЖНОСТИ.', 'MË PAK PENGESA. MË SHUMË MUNDËSI.')}
            </span>
            <h1>
              {t('Големите идеи почнуваат со', 'Idetë e mëdha fillojnë me')}{' '}
              <em>{t('љубопитност.', 'kureshtje.')}</em>
            </h1>
            <p>
              {t(
                'Вашиот простор за подобро учење. Подгответе инспиративни часови и откријте го патот до знаењето — со малку помош од AI.',
                'Hapësira juaj për të mësuar më mirë. Përgatitni orë frymëzuese dhe zbuloni rrugën drejt dijes — me pak ndihmë nga AI.',
              )}
            </p>
            <div className="row wrap">
              <button
                className="button primary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api('/auth/demo', { role: 'teacher', lang });
                    await refresh();
                  })
                }
              >
                {t('Истражи како наставник', 'Eksploro si mësues', 'Explore as teacher')}
                <ArrowUpRight size={18} />
              </button>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api('/auth/demo', { role: 'student', lang });
                    await refresh();
                  })
                }
              >
                {t('Јас сум ученик', 'Unë jam nxënës')}
                <ArrowRight size={18} />
              </button>
            </div>
            <small>
              {t(
                'Демо пристап · Без регистрација · На македонски и албански',
                'Qasje demo · Pa regjistrim · Në maqedonisht dhe shqip',
              )}
            </small>
            {errorBox}
            <div className="landing-features">
              <span>
                <Sparkles />
                {t('Идеи за секој час', 'Ide për çdo orë')}
              </span>
              <span>
                <Target />
                {t('Учење по твоја мерка', 'Mësim sipas nevojave')}
              </span>
              <span>
                <Leaf />
                {t('Раст, чекор по чекор', 'Rritje, hap pas hapi')}
              </span>
            </div>
          </div>
          {auth === 'landing' ? (
            <div className="landing-art">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <div className="art-center">
                <BookOpen size={72} strokeWidth={1.2} />
                <span>EduAI</span>
              </div>
              <div className="floating-note note-one">
                <span className="mini-icon peach">
                  <Sparkles />
                </span>
                <div>
                  <b>{t('Твојата следна голема идеја', 'Ideja jote e ardhshme')}</b>
                  <small>{t('Почнува токму тука.', 'Fillon pikërisht këtu.')}</small>
                </div>
              </div>
              <div className="floating-note note-two">
                <div className="mini-icon green">
                  <Check />
                </div>
                <div>
                  <b>{t('Секој чекор е напредок', 'Çdo hap është progres')}</b>
                  <div className="progress-track">
                    <i style={{ width: '78%' }} />
                  </div>
                </div>
              </div>
              <span className="art-star">✳</span>
              <span className="art-label">{t('УЧИ. СОЗДАВАЈ. РАСТИ.', 'MËSO. KRIJO. RRITU.')}</span>
            </div>
          ) : (
            <form
              className="auth-card panel"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                run(async () => {
                  await api('/auth/' + auth, {
                    email: f.get('email'),
                    password: f.get('password'),
                    name: f.get('name'),
                    role: f.get('role') || 'student',
                    lang,
                  });
                  await refresh();
                });
              }}
            >
              <span className="eyebrow">
                {t('ДОБРЕДОЈДОВТЕ ВО EDUAI', 'MIRË SE VINI NË EDUAI')}
              </span>
              <h2>
                {auth === 'login'
                  ? t('Продолжете го патувањето.', 'Vazhdoni udhëtimin.')
                  : t('Ново поглавје започнува.', 'Një kapitull i ri fillon.')}
              </h2>
              {auth === 'register' && (
                <>
                  <Field label={t('Име и презиме', 'Emri dhe mbiemri', 'Full name')}>
                    <input name="name" required minLength={2} maxLength={80} />
                  </Field>
                  <Field label={t('Улога', 'Roli', 'Role')}>
                    <select name="role">
                      <option value="student">{t('Ученик', 'Nxënës', 'Student')}</option>
                      <option value="teacher">{t('Наставник', 'Mësues', 'Teacher')}</option>
                    </select>
                  </Field>
                </>
              )}
              <Field label={t('Е-пошта', 'Email', 'Email')}>
                <input name="email" type="email" required autoComplete="email" />
              </Field>
              <Field label={t('Лозинка (најмалку 8 знаци)', 'Fjalëkalimi (të paktën 8 karaktere)')}>
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete={auth === 'login' ? 'current-password' : 'new-password'}
                />
              </Field>
              <button className="button primary full" disabled={busy}>
                {busy ? <LoaderCircle className="spin" size={18} /> : t('Продолжи', 'Vazhdo')}
                <ArrowRight size={18} />
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() => setAuth(auth === 'login' ? 'register' : 'login')}
              >
                {auth === 'login'
                  ? t('Немате профил? Регистрирајте се', 'Nuk keni llogari? Regjistrohuni')
                  : t('Имате профил? Најавете се', 'Keni llogari? Hyni')}
              </button>
            </form>
          )}
        </main>
        <footer>
          © {new Date().getFullYear()} EduAI{' '}
          <span>{t('Создадено за љубопитни умови.', 'Krijuar për mendje kureshtare.')}</span>
        </footer>
      </div>
    );
  if (!data) return null;
  const average = data.attempts.length
    ? Math.round(data.attempts.reduce((a, b) => a + b.score, 0) / data.attempts.length)
    : 0;
  const myCourses = data.courses.filter((c) => (teacher ? c.owner === user.id : c.enrolled));
  const languageMaterials = data.materials
    .filter((m) => m.lang === lang)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const courseCards = (courses: Course[]) =>
    courses.length ? (
      <div className="course-grid">
        {courses.map((c) => (
          <article className="course-card" key={c.id}>
            <button
              className={'course-cover ' + c.color}
              onClick={() => {
                setSelectedCourse(c.id);
                go('courses');
              }}
              aria-label={title(c)}
            >
              <span className="course-level">{levelLabel(c.level, t)}</span>
              <CourseArt subject={c.subject} />
              <span className="cover-number">0{c.id}</span>
            </button>
            <div className="course-body">
              <div className="row between">
                <span className="eyebrow">{subjectLabel(c.subject, t)}</span>
                <MoreHorizontal size={18} />
              </div>
              <h3>
                <button
                  className="plain"
                  onClick={() => {
                    setSelectedCourse(c.id);
                    go('courses');
                  }}
                >
                  {title(c)}
                </button>
              </h3>
              <p>{t(c.description, c.description_sq, c.description_en || c.description)}</p>
              <div className="course-meta">
                <span>
                  <FileText size={14} />
                  {languageMaterials.filter((m) => m.course_id === c.id).length}{' '}
                  {t('материјали', 'materiale', 'materials')}
                </span>
                <span>
                  <Users size={14} />
                  {c.students}
                </span>
              </div>
              <div className="divider" />
              <button
                className="course-link"
                disabled={busy}
                onClick={() => {
                  if (!teacher && !c.enrolled)
                    run(async () => {
                      await api('/courses/' + c.id + '/enroll', {});
                      await refresh();
                      setSelectedCourse(c.id);
                      go('courses');
                    });
                  else {
                    setSelectedCourse(c.id);
                    go('courses');
                  }
                }}
              >
                {teacher
                  ? t('Отвори курс', 'Hap kursin')
                  : c.enrolled
                    ? t('Продолжи со учење', 'Vazhdo mësimin')
                    : t('Запиши се на курс', 'Regjistrohu në kurs')}
                <ArrowUpRight size={17} />
              </button>
            </div>
          </article>
        ))}
      </div>
    ) : (
      <Empty text={t('Тука ќе се појават вашите курсеви.', 'Kurset tuaja do të shfaqen këtu.')} />
    );
  return (
    <div className="app-shell">
      <aside className={'sidebar ' + (mobile ? 'open' : '')} inert={compact && !mobile}>
        <Logo
          onClick={() => {
            setSelectedCourse(null);
            go('dashboard');
          }}
        />
        <button
          type="button"
          className="workspace-badge"
          onClick={() => {
            setSelectedCourse(null);
            go('courses');
          }}
        >
          <span className="workspace-icon">
            <GraduationCap size={20} />
          </span>
          <div>
            <b>{t('Мој простор', 'Hapësira ime')}</b>
            <small>
              {teacher
                ? t('Наставнички профил', 'Profili i mësuesit')
                : t('Ученички профил', 'Profili i nxënësit')}
            </small>
          </div>
          <ChevronRight size={15} />
        </button>
        <span className="nav-label">{t('РАБОТЕН ПРОСТОР', 'HAPËSIRA E PUNËS')}</span>
        <nav>
          {nav.map(([id, Icon, label]) => (
            <button
              key={id}
              className={page === id ? 'active' : ''}
              onClick={() => {
                setSelectedCourse(null);
                go(id);
              }}
            >
              <Icon size={19} />
              {label}
              {(id === 'assistant' || id === 'network') && <span className="new-badge">AI</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="growth-note">
            <span>✳</span>
            <b>{t('Мали чекори. Големи идеи.', 'Hapa të vegjël. Ide të mëdha.')}</b>
            <p>
              {t(
                'Секој ден е нова можност да научите нешто.',
                'Çdo ditë është një mundësi e re për të mësuar.',
              )}
            </p>
            <button onClick={() => go('chat')}>
              {t('Најди инспирација', 'Gjej frymëzim')}
              <ArrowUpRight size={15} />
            </button>
          </div>
        </div>
      </aside>
      {mobile && (
        <button
          className="scrim"
          aria-label={t('Затвори мени', 'Mbyll menynë', 'Close menu')}
          onClick={() => setMobile(false)}
        />
      )}
      <div className="app-main">
        <header className="topbar">
          <div className="row">
            <button
              className="icon-button mobile-menu"
              aria-label={t('Мени', 'Menyja')}
              aria-expanded={mobile}
              onClick={() => setMobile(!mobile)}
            >
              <Menu size={21} />
            </button>
          </div>
          <div className="row">
            {languageControl}
            {themeControl}
            <span className="topbar-divider" />
            <button
              className="icon-button"
              aria-label={t('Помош', 'Ndihmë')}
              onClick={() => go('chat')}
            >
              <CircleHelp size={20} />
            </button>
            <div className="account-menu" ref={accountMenuRef}>
              <button
                type="button"
                className="avatar small account-trigger"
                aria-label={t('Профил и сметка', 'Profili dhe llogaria', 'Profile and account')}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen(!accountOpen)}
              >
                {user.avatar ? <img src={user.avatar} alt="" /> : initials}
              </button>
              {accountOpen && (
                <div className="account-dropdown" role="menu">
                  <div className="account-summary">
                    <b>{user.name}</b>
                    <small>{user.email}</small>
                  </div>
                  <button role="menuitem" onClick={() => go('profile')}>
                    {t('Профил', 'Profili', 'Profile')}
                  </button>
                  <button role="menuitem" onClick={() => go('settings')}>
                    <Settings size={16} />
                    {t('Поставки', 'Cilësimet', 'Settings')}
                  </button>
                  <button role="menuitem" onClick={logout}>
                    <LogOut size={16} />
                    {t('Одјави се', 'Dil', 'Log out')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="main-content">
          {errorBox}
          {page === 'dashboard' && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">{displayDate(new Date(), lang, true)}</span>
                  <h1>
                    {t('Добредојде', 'Mirë se erdhe')}, {user.name.split(' ')[0]}{' '}
                    <span className="wave">✳</span>
                  </h1>
                  <p>
                    {teacher
                      ? t(
                          'Да создадеме нешто што ќе разбуди љубопитност.',
                          'Le të krijojmë diçka që zgjon kureshtjen.',
                        )
                      : t(
                          'Мал чекор денес. Голема разлика утре.',
                          'Një hap i vogël sot. Një ndryshim i madh nesër.',
                        )}
                  </p>
                </div>
                <button
                  className="button secondary"
                  onClick={() => go(teacher ? 'assistant' : 'courses')}
                >
                  <Plus size={17} />
                  {teacher
                    ? t('Нов материјал', 'Material i ri')
                    : t('Истражи курсеви', 'Eksploro kurset', 'Explore courses')}
                </button>
              </div>
              <section className="hero">
                <div className="hero-copy">
                  <span className="hero-tag">
                    <Sparkles size={14} />
                    {teacher
                      ? t('ВАШИОТ AI ПАРТНЕР ВО НАСТАВАТА', 'PARTNERI JUAJ AI NË MËSIMDHËNIE')
                      : t('УЧЕЊЕ СО ВАШЕ ТЕМПО', 'MËSIM ME RITMIN TUAJ')}
                  </span>
                  <h2>
                    {teacher
                      ? t('Повеќе инспирација.', 'Më shumë frymëzim.')
                      : t('Твојот потенцијал.', 'Potenciali yt.')}
                    <br />
                    <em>
                      {teacher
                        ? t('Помалку подготовка.', 'Më pak përgatitje.')
                        : t('Твојот пат до знаење.', 'Rruga jote drejt dijes.')}
                    </em>
                  </h2>
                  <p>
                    {teacher
                      ? t(
                          'Претворете една идеја во целосен час. Планови, вежби и квизови — прилагодени на вашите ученици.',
                          'Kthejeni një ide në një orë të plotë. Plane, ushtrime dhe kuize — të përshtatura për nxënësit tuaj.',
                        )
                      : t(
                          'Откриј што ти оди од рака и што можеш да подобриш. Твојот следен предизвик те чека.',
                          'Zbulo pikat e tua të forta dhe çfarë mund të përmirësosh. Sfida jote e radhës të pret.',
                        )}
                  </p>
                  <button className="button cream" onClick={() => go('assistant')}>
                    {teacher
                      ? t('Создај со AI', 'Krijo me AI')
                      : t('Откриј го следниот чекор', 'Zbulo hapin e radhës')}
                    <ArrowUpRight size={18} />
                  </button>
                </div>
                <div className="hero-art" aria-hidden="true">
                  <div className="hero-orbit" />
                  <div className="paper paper-back" />
                  <div className="paper paper-front">
                    <div className="paper-icon">
                      <Sparkles size={22} />
                    </div>
                    <b>{t('Од идеја до знаење', 'Nga ideja te dija')}</b>
                    <i />
                    <i />
                    <i className="short" />
                    <div className="paper-check">
                      <Check size={14} />
                      {t('Можностите се бескрајни', 'Mundësitë janë të pafundme')}
                    </div>
                  </div>
                  <div className="floating-spark">✳</div>
                  <div className="floating-book">
                    <BookOpen size={27} />
                  </div>
                  <span className="art-dots">✦</span>
                </div>
              </section>
              <div className="stats-grid">
                <Stat
                  icon={<BookOpen />}
                  label={t('Активни курсеви', 'Kurse aktive')}
                  value={myCourses.length}
                  detail={t('Простор за нови знаења', 'Hapësirë për dije të reja')}
                  color="green"
                />
                <Stat
                  icon={<FileText />}
                  label={
                    teacher
                      ? t('Создадени материјали', 'Materiale të krijuara')
                      : t('Завршени активности', 'Aktivitete të përfunduara')
                  }
                  value={teacher ? languageMaterials.length : data.attempts.length}
                  detail={t('Секој чекор се брои', 'Çdo hap ka rëndësi')}
                  color="peach"
                />
                <Stat
                  icon={<Users />}
                  label={
                    teacher
                      ? t('Запишани ученици', 'Nxënës të regjistruar')
                      : t('Достапни материјали', 'Materiale në dispozicion')
                  }
                  value={
                    teacher
                      ? data.users.filter((u) => u.role === 'student').length
                      : languageMaterials.length
                  }
                  detail={t('Заедно учиме подобро', 'Së bashku mësojmë më mirë')}
                  color="lavender"
                />
                <Stat
                  icon={<ChartNoAxesCombined />}
                  label={t('Просечен успех', 'Suksesi mesatar')}
                  value={average + '%'}
                  detail={
                    data.attempts.length
                      ? t('Врз основа на резултатите', 'Bazuar në rezultatet')
                      : t('Подготвени за првиот квиз', 'Gati për kuizin e parë')
                  }
                  color="yellow"
                />
              </div>
              <div className="dashboard-columns">
                <section>
                  <SectionTitle
                    title={t('Твоите курсеви', 'Kurset e tua')}
                    sub={t('Добри идеи почнуваат тука.', 'Idetë e mira fillojnë këtu.')}
                    action={t('Сите курсеви', 'Të gjitha kurset', 'All courses')}
                    onClick={() => {
                      setSelectedCourse(null);
                      go('courses');
                    }}
                  />
                  {courseCards(myCourses.slice(0, 3))}
                  <SectionTitle
                    title={t('Последни материјали', 'Materialet e fundit')}
                    action={t('Библиотека', 'Biblioteka', 'Library')}
                    onClick={() => go('materials')}
                  />
                  <MaterialList
                    materials={languageMaterials.slice(0, 3)}
                    t={t}
                    onOpen={(m) => {
                      setSelectedMaterial(m);
                      setPage('materials');
                    }}
                  />
                </section>
                <aside className="right-rail">
                  {!teacher && data.readiness && (
                    <div className="panel readiness-card">
                      <span className="eyebrow">
                        <Target size={14} />
                        {t('ИСПИТНА ПОДГОТВЕНОСТ', 'GATISHMËRIA PËR PROVIM')}
                      </span>
                      <ReadinessGauge
                        percentage={data.readiness.overallReadiness}
                        grade={data.readiness.predictedGrade}
                        ready={data.readiness.readyForExam}
                        assessed={data.readiness.assessedCourses > 0}
                        size={128}
                        t={t}
                      />
                      <div className="row between wrap">
                        <button className="text-button" onClick={() => go('progress')}>
                          {t('Детален мерач', 'Matësi detal')}
                          <ArrowRight size={14} />
                        </button>
                        <button className="text-button" onClick={() => go('network')}>
                          {t('Најди помош', 'Gjej ndihmë')}
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="panel insight">
                    <span className="eyebrow">
                      <Sparkles size={14} />
                      {t('МАЛКУ ИНСПИРАЦИЈА', 'PAK FRYMËZIM')}
                    </span>
                    <h3>
                      {teacher
                        ? t('Секој ученик учи различно.', 'Çdo nxënës mëson ndryshe.')
                        : t('Твојот следен чекор', 'Hapi yt i radhës')}
                    </h3>
                    <p>
                      {teacher
                        ? t(
                            'Почнете го часот со прашање, не со одговор. Љубопитноста е најдобриот вовед.',
                            'Filloni orën me një pyetje, jo me një përgjigje. Kureshtja është hyrja më e mirë.',
                          )
                        : t(
                            'Реши краток квиз за да откриеме кои вежби се најдобри за тебе.',
                            'Plotëso një kuiz të shkurtër për të zbuluar ushtrimet më të mira për ty.',
                          )}
                    </p>
                    <button
                      className="text-button"
                      onClick={() => go(teacher ? 'chat' : 'assistant')}
                    >
                      {t('Истражи повеќе', 'Eksploro më shumë')}
                      <ArrowRight size={15} />
                    </button>
                  </div>
                  <div className="panel activity">
                    <h3>{t('Последни резултати', 'Rezultatet e fundit')}</h3>
                    {data.attempts.slice(0, 3).map((a) => (
                      <div className="activity-item" key={a.id}>
                        <span className="mini-icon green">
                          <Check size={17} />
                        </span>
                        <div>
                          <b>{a.title}</b>
                          <small>
                            {a.name || user.name} · {a.score}%
                          </small>
                        </div>
                      </div>
                    ))}
                    {!data.attempts.length && (
                      <p>
                        {t(
                          'Завршените квизови ќе се појават тука.',
                          'Kuizet e përfunduara do të shfaqen këtu.',
                        )}
                      </p>
                    )}
                    <button className="text-button" onClick={() => go('progress')}>
                      {t('Погледни напредок', 'Shiko progresin')}
                      <ArrowRight size={15} />
                    </button>
                  </div>
                  <div className="rail-footer">
                    <Leaf size={16} />
                    {t('Учи. Создавај. Расти.', 'Mëso. Krijo. Rritu.')}
                  </div>
                </aside>
              </div>
            </>
          )}
          {page === 'courses' && (
            <Courses
              data={data}
              teacher={teacher}
              lang={lang}
              t={t}
              selected={selectedCourse}
              setSelected={setSelectedCourse}
              cards={courseCards}
              run={run}
              refresh={refresh}
              busy={busy}
              open={(m) => {
                setSelectedMaterial(m);
                setPage('materials');
              }}
              create={() => go('assistant')}
            />
          )}
          {page === 'assistant' &&
            (teacher ? (
              <Generator
                courses={myCourses}
                lang={lang}
                t={t}
                run={run}
                busy={busy}
                refresh={refresh}
                notify={notify}
              />
            ) : (
              <Learning
                data={data}
                lang={lang}
                t={t}
                busy={busy}
                practice={(id) =>
                  run(async () => {
                    const m = await api<Material>('/practice/' + id, { lang });
                    await refresh();
                    setSelectedMaterial(m);
                    setPage('materials');
                  })
                }
                open={(m) => {
                  setSelectedMaterial(m);
                  setPage('materials');
                }}
                courses={() => go('courses')}
              />
            ))}
          {page === 'materials' &&
            (selectedMaterial ? (
              <MaterialView
                material={selectedMaterial}
                teacher={teacher}
                lang={lang}
                t={t}
                run={run}
                busy={busy}
                refresh={refresh}
                notify={notify}
                back={() => setSelectedMaterial(null)}
              />
            ) : (
              <>
                <PageTitle
                  title={t('Твојата библиотека', 'Biblioteka jote')}
                  sub={t('Едно место за сите добри идеи.', 'Një vend për të gjitha idetë e mira.')}
                />
                <Library data={data} lang={lang} t={t} open={setSelectedMaterial} />
              </>
            ))}
          {page === 'progress' && (
            <Progress
              data={data}
              lang={lang}
              t={t}
              teacher={teacher}
              onOpenNetwork={() => go('network')}
            />
          )}
          {page === 'chat' && (
            <Chat
              lang={lang}
              teacher={teacher}
              courses={myCourses}
              t={t}
              run={run}
              busy={busy}
              onProfileChanged={refresh}
            />
          )}
          {page === 'network' && (
            <Networking
              user={user}
              lang={lang}
              t={t}
              run={run}
              busy={busy}
              onProfileSaved={refresh}
            />
          )}
          {page === 'users' && teacher && (
            <>
              <PageTitle
                title={t('Учиме заедно', 'Mësojmë së bashku')}
                sub={t(
                  'Управувајте со пристапот на учениците до платформата.',
                  'Menaxhoni qasjen e nxënësve në platformë.',
                )}
              />
              <div className="panel table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>{t('Име', 'Emri')}</th>
                      <th>{t('Е-пошта', 'Email', 'Email')}</th>
                      <th>{t('Улога', 'Roli', 'Role')}</th>
                      <th>{t('Пристап', 'Qasja')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <span className="row">
                            <span className="avatar small">{u.name[0]}</span>
                            {u.name}
                          </span>
                        </td>
                        <td>{u.email}</td>
                        <td>
                          {u.role === 'teacher'
                            ? t('Наставник', 'Mësues', 'Teacher')
                            : t('Ученик', 'Nxënës', 'Student')}
                        </td>
                        <td>
                          {u.role === 'student' ? (
                            <button
                              disabled={busy}
                              className={'badge ' + (u.active ? 'green' : 'peach')}
                              onClick={() =>
                                run(async () => {
                                  await api('/users/' + u.id, { active: !u.active }, 'PATCH');
                                  await refresh();
                                  notify();
                                })
                              }
                            >
                              {u.active
                                ? t('Активен · Паузирај', 'Aktiv · Pezullo')
                                : t('Паузиран · Активирај', 'Pezulluar · Aktivizo')}
                            </button>
                          ) : (
                            <span className="badge">{t('Наставник', 'Mësues', 'Teacher')}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {page === 'profile' && (
            <>
              <PageTitle
                title={t('Твој профил', 'Profili yt', 'Your profile')}
                sub={t(
                  'Уреди ги личните податоци и фотографијата.',
                  'Përditëso të dhënat personale dhe fotografinë.',
                  'Update your personal details and profile picture.',
                )}
              />
              <form
                className="panel settings-form profile-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  run(async () => {
                    const fullName = [f.get('first_name'), f.get('last_name')]
                      .map((part) => String(part || '').trim())
                      .filter(Boolean)
                      .join(' ');
                    await api(
                      '/profile',
                      {
                        name: fullName,
                        email: f.get('email'),
                        student_id: teacher ? '' : f.get('student_id'),
                        avatar: profileAvatar,
                        lang,
                      },
                      'PATCH',
                    );
                    await refresh();
                    notify();
                  });
                }}
              >
                <div className="profile-photo-row">
                  <span className="avatar profile-photo">
                    {profileAvatar ? (
                      <img
                        src={profileAvatar}
                        alt={t(
                          'Фотографија на профилот',
                          'Fotografia e profilit',
                          'Profile picture',
                        )}
                      />
                    ) : (
                      initials
                    )}
                  </span>
                  <div>
                    <label className="button secondary upload-photo">
                      <Camera size={16} />
                      {t(
                        'Додај или смени фотографија',
                        'Shto ose ndrysho fotografinë',
                        'Add or change picture',
                      )}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (!file) return;
                          if (file.size > 1_500_000) {
                            setError('validation');
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = () => setProfileAvatar(String(reader.result || ''));
                          reader.onerror = () => setError('request_failed');
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                    {profileAvatar && (
                      <button
                        type="button"
                        className="text-button remove-photo"
                        onClick={() => setProfileAvatar('')}
                      >
                        {t('Отстрани фотографија', 'Hiq fotografinë', 'Remove picture')}
                      </button>
                    )}
                    <small className="muted">
                      {t(
                        'PNG, JPG или WEBP · до 1,5 MB',
                        'PNG, JPG ose WEBP · deri në 1,5 MB',
                        'PNG, JPG, or WEBP · up to 1.5 MB',
                      )}
                    </small>
                  </div>
                </div>
                <div className="form-grid">
                  <Field label={t('Име', 'Emri', 'First name')}>
                    <input
                      name="first_name"
                      defaultValue={firstName}
                      required
                      maxLength={60}
                      autoComplete="given-name"
                    />
                  </Field>
                  <Field label={t('Презиме', 'Mbiemri', 'Last name')}>
                    <input
                      name="last_name"
                      defaultValue={lastName}
                      maxLength={60}
                      autoComplete="family-name"
                    />
                  </Field>
                  <Field label={t('Е-пошта', 'Email', 'Email address')}>
                    <input
                      name="email"
                      type="email"
                      defaultValue={user.email}
                      required
                      maxLength={254}
                      autoComplete="email"
                    />
                  </Field>
                  {!teacher && (
                    <Field
                      label={t(
                        'Број на ученик / студент',
                        'Numri i nxënësit / studentit',
                        'Student ID number',
                      )}
                    >
                      <input
                        name="student_id"
                        defaultValue={user.student_id || ''}
                        maxLength={40}
                        autoComplete="off"
                      />
                    </Field>
                  )}
                </div>
                <button className="button primary" disabled={busy}>
                  <Save size={17} />
                  {t('Зачувај профил', 'Ruaj profilin', 'Save profile')}
                </button>
              </form>
            </>
          )}
          {page === 'settings' && (
            <>
              <PageTitle
                title={t('Поставки', 'Cilësimet', 'Settings')}
                sub={t(
                  'Избери го јазикот и изгледот на платформата.',
                  'Zgjidh gjuhën dhe pamjen e platformës.',
                  'Choose the platform language and appearance.',
                )}
              />
              <section className="panel settings-form">
                <Field label={t('Јазик на платформата', 'Gjuha e platformës', 'Platform language')}>
                  {languageControl}
                </Field>
                <div className="row between">
                  <span>{t('Темна тема', 'Tema e errët', 'Dark theme')}</span>
                  {themeControl}
                </div>
                <div className="divider" />
                <p className="muted">
                  {data.aiConfigured
                    ? t(
                        'AI: конфигуриран серверски API.',
                        'AI: API i konfiguruar në server.',
                        'AI: server API configured.',
                      )
                    : t(
                        'AI: демо режим. Конфигурирајте ги API променливите на серверот за Qwen.',
                        'AI: modaliteti demo. Konfiguroni variablat API në server për Qwen.',
                        'AI: demo mode. Configure the server API variables for Qwen.',
                      )}
                </p>
              </section>
            </>
          )}
          <footer className="app-footer">
            <span>
              EduAI <span className="footer-dot">·</span>{' '}
              {t('Простор за знаење', 'Hapësirë për dije')}
            </span>
            <span>
              {t('Создадено за љубопитни умови', 'Krijuar për mendje kureshtare')}{' '}
              <Leaf size={13} />
            </span>
          </footer>
        </main>
      </div>
      <FloatingMessages user={user} lang={lang} t={t} onOpenNetworking={() => go('network')} />
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}
