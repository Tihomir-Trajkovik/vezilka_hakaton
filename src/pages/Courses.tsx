import { Plus, Save, Search } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  Field,
  levelLabel,
  MaterialList,
  PageTitle,
  subjectLabel,
  type Run,
  type T,
} from '../components/ui';
import { api, type Course, type Lang, type Material, type Snapshot } from '../types';
export function Library({
  data,
  lang,
  t,
  open,
}: {
  data: Snapshot;
  lang: Lang;
  t: T;
  open: (m: Material) => void;
}) {
  const [query, setQuery] = useState(''),
    [course, setCourse] = useState('');
  return (
    <>
      <div className="filter-bar">
        <div className="search-field">
          <Search size={18} />
          <input
            aria-label={t('Пребарај', 'Kërko', 'Search')}
            placeholder={t('Пребарај материјали…', 'Kërko materiale…', 'Search materials…')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          aria-label={t('Курс', 'Kursi', 'Course')}
          value={course}
          onChange={(e) => setCourse(e.target.value)}
        >
          <option value="">{t('Сите курсеви', 'Të gjitha kurset', 'All courses')}</option>
          {data.courses.map((c) => (
            <option value={c.id} key={c.id}>
              {t(c.title, c.title_sq, c.title_en || c.title)}
            </option>
          ))}
        </select>
      </div>
      <MaterialList
        materials={data.materials
          .filter(
            (m) =>
              m.lang === lang &&
              m.title.toLowerCase().includes(query.toLowerCase()) &&
              (!course || m.course_id === Number(course)),
          )
          .sort((a, b) => b.created_at.localeCompare(a.created_at))}
        t={t}
        onOpen={open}
      />
    </>
  );
}

export function Courses({
  data,
  teacher,
  lang,
  t,
  selected,
  setSelected,
  cards,
  run,
  refresh,
  busy,
  open,
  create,
}: {
  data: Snapshot;
  teacher: boolean;
  lang: Lang;
  t: T;
  selected: number | null;
  setSelected: (id: number | null) => void;
  cards: (c: Course[]) => ReactNode;
  run: Run;
  refresh: () => Promise<void>;
  busy: boolean;
  open: (m: Material) => void;
  create: () => void;
}) {
  const [adding, setAdding] = useState(false),
    [query, setQuery] = useState('');
  const c = data.courses.find((c) => c.id === selected);
  return (
    <>
      <PageTitle
        title={
          c
            ? t(c.title, c.title_sq, c.title_en || c.title)
            : t('Знаењето отвора врати.', 'Dija hap dyer.', 'Knowledge opens doors.')
        }
        sub={
          c
            ? lang === 'mk'
              ? c.description
              : lang === 'sq'
                ? c.description_sq
                : c.description_en || c.description
            : t(
                'Истражи, создавај и учи — еден курс во исто време.',
                'Eksploro, krijo dhe mëso — një kurs në një kohë.',
                'Explore, create, and learn — one course at a time.',
              )
        }
      />
      {c ? (
        <>
          <div className="row wrap spaced">
            <button className="button secondary" onClick={() => setSelected(null)}>
              ← {t('Сите курсеви', 'Të gjitha kurset', 'All courses')}
            </button>
            {teacher && (
              <>
                <button className="button primary" onClick={create}>
                  <Plus size={17} />
                  {t('Создај материјал', 'Krijo material', 'Create material')}
                </button>
                <button className="button secondary" onClick={() => setAdding(!adding)}>
                  {t('Уреди курс', 'Redakto kursin', 'Edit course')}
                </button>
              </>
            )}
            {!teacher && (
              <button
                className="button secondary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api('/courses/' + c.id + '/enroll', { leave: c.enrolled });
                    await refresh();
                  })
                }
              >
                {c.enrolled
                  ? t('Отпиши се', 'Çregjistrohu', 'Unenroll')
                  : t('Запиши се', 'Regjistrohu', 'Enroll')}
              </button>
            )}
          </div>
          {teacher && adding && (
            <CourseEditor
              course={c}
              t={t}
              busy={busy}
              save={(values) =>
                run(async () => {
                  await api('/courses/' + c.id, values, 'PATCH');
                  await refresh();
                  setAdding(false);
                })
              }
            />
          )}
          <MaterialList
            materials={data.materials.filter((m) => m.course_id === c.id && m.lang === lang)}
            t={t}
            onOpen={open}
          />
        </>
      ) : (
        <>
          <div className="filter-bar">
            <div className="search-field">
              <Search size={18} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(
                  'Пронајди го следниот интерес…',
                  'Gjej interesin tënd të radhës…',
                  'Find your next interest…',
                )}
                aria-label={t('Пребарај курсеви', 'Kërko kurse', 'Search courses')}
              />
            </div>
            {teacher && (
              <button className="button primary" onClick={() => setAdding(!adding)}>
                <Plus size={17} />
                {t('Нов курс', 'Kurs i ri', 'New course')}
              </button>
            )}
          </div>
          {adding && (
            <form
              className="panel course-form"
              onSubmit={(e) => {
                e.preventDefault();
                const values = Object.fromEntries(new FormData(e.currentTarget));
                run(async () => {
                  await api('/courses', values);
                  await refresh();
                  setAdding(false);
                });
              }}
            >
              <h3>
                {t('Простор за нова идеја', 'Hapësirë për një ide të re', 'Space for a new idea')}
              </h3>
              <div className="form-grid">
                <Field
                  label={t('Наслов на македонски', 'Titulli në maqedonisht', 'Title in Macedonian')}
                >
                  <input name="title" required maxLength={100} />
                </Field>
                <Field label={t('Наслов на албански', 'Titulli në shqip', 'Title in Albanian')}>
                  <input name="title_sq" required maxLength={100} />
                </Field>
                <Field
                  label={t(
                    'Опис на македонски',
                    'Përshkrimi në maqedonisht',
                    'Description in Macedonian',
                  )}
                >
                  <textarea name="description" required maxLength={500} />
                </Field>
                <Field
                  label={t('Опис на албански', 'Përshkrimi në shqip', 'Description in Albanian')}
                >
                  <textarea name="description_sq" required maxLength={500} />
                </Field>
                <Field label={t('Наслов на англиски', 'Titulli në anglisht', 'Title in English')}>
                  <input name="title_en" required maxLength={100} />
                </Field>
                <Field
                  label={t('Опис на англиски', 'Përshkrimi në anglisht', 'Description in English')}
                >
                  <textarea name="description_en" required maxLength={500} />
                </Field>
                <Field label={t('Предмет', 'Lënda', 'Subject')}>
                  <select name="subject">
                    {['math', 'code', 'bio', 'history'].map((s) => (
                      <option key={s} value={s}>
                        {subjectLabel(s, t)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t('Ниво', 'Niveli', 'Level')}>
                  <select name="level">
                    {['primary', 'secondary', 'university'].map((s) => (
                      <option key={s} value={s}>
                        {levelLabel(s, t)}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <button className="button primary" disabled={busy}>
                {t('Зачувај курс', 'Ruaj kursin', 'Save course')}
              </button>
            </form>
          )}
          {cards(
            data.courses.filter((c) =>
              t(c.title, c.title_sq, c.title_en || c.title)
                .toLowerCase()
                .includes(query.toLowerCase()),
            ),
          )}
        </>
      )}
    </>
  );
}

export function CourseEditor({
  course,
  t,
  busy,
  save,
}: {
  course: Course;
  t: T;
  busy: boolean;
  save: (values: Record<string, FormDataEntryValue>) => void;
}) {
  return (
    <form
      className="panel course-form"
      onSubmit={(e) => {
        e.preventDefault();
        save(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <div className="form-grid">
        <Field label={t('Наслов на македонски', 'Titulli në maqedonisht', 'Title in Macedonian')}>
          <input name="title" defaultValue={course.title} maxLength={100} required />
        </Field>
        <Field label={t('Наслов на албански', 'Titulli në shqip', 'Title in Albanian')}>
          <input name="title_sq" defaultValue={course.title_sq} maxLength={100} required />
        </Field>
        <Field
          label={t('Опис на македонски', 'Përshkrimi në maqedonisht', 'Description in Macedonian')}
        >
          <textarea name="description" defaultValue={course.description} maxLength={500} required />
        </Field>
        <Field label={t('Опис на албански', 'Përshkrimi në shqip', 'Description in Albanian')}>
          <textarea
            name="description_sq"
            defaultValue={course.description_sq}
            maxLength={500}
            required
          />
        </Field>
        <Field label={t('Наслов на англиски', 'Titulli në anglisht', 'Title in English')}>
          <input name="title_en" defaultValue={course.title_en} maxLength={100} required />
        </Field>
        <Field label={t('Опис на англиски', 'Përshkrimi në anglisht', 'Description in English')}>
          <textarea
            name="description_en"
            defaultValue={course.description_en}
            maxLength={500}
            required
          />
        </Field>
      </div>
      <button className="button primary" disabled={busy}>
        <Save size={17} />
        {t('Зачувај курс', 'Ruaj kursin', 'Save course')}
      </button>
    </form>
  );
}
