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
            aria-label={t('Пребарај', 'Kërko')}
            placeholder={t('Пребарај материјали…', 'Kërko materiale…')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          aria-label={t('Курс', 'Kursi')}
          value={course}
          onChange={(e) => setCourse(e.target.value)}
        >
          <option value="">{t('Сите курсеви', 'Të gjitha kurset')}</option>
          {data.courses.map((c) => (
            <option value={c.id} key={c.id}>
              {lang === 'mk' ? c.title : c.title_sq}
            </option>
          ))}
        </select>
      </div>
      <MaterialList
        materials={data.materials.filter(
          (m) =>
            m.title.toLowerCase().includes(query.toLowerCase()) &&
            (!course || m.course_id === Number(course)),
        )}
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
          c ? (lang === 'mk' ? c.title : c.title_sq) : t('Знаењето отвора врати.', 'Dija hap dyer.')
        }
        sub={
          c
            ? lang === 'mk'
              ? c.description
              : c.description_sq
            : t(
                'Истражи, создавај и учи — еден курс во исто време.',
                'Eksploro, krijo dhe mëso — një kurs në një kohë.',
              )
        }
      />
      {c ? (
        <>
          <div className="row wrap spaced">
            <button className="button secondary" onClick={() => setSelected(null)}>
              ← {t('Сите курсеви', 'Të gjitha kurset')}
            </button>
            {teacher && (
              <>
                <button className="button primary" onClick={create}>
                  <Plus size={17} />
                  {t('Создај материјал', 'Krijo material')}
                </button>
                <button className="button secondary" onClick={() => setAdding(!adding)}>
                  {t('Уреди курс', 'Redakto kursin')}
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
                {c.enrolled ? t('Отпиши се', 'Çregjistrohu') : t('Запиши се', 'Regjistrohu')}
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
            materials={data.materials.filter((m) => m.course_id === c.id)}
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
                placeholder={t('Пронајди го следниот интерес…', 'Gjej interesin tënd të radhës…')}
                aria-label={t('Пребарај курсеви', 'Kërko kurse')}
              />
            </div>
            {teacher && (
              <button className="button primary" onClick={() => setAdding(!adding)}>
                <Plus size={17} />
                {t('Нов курс', 'Kurs i ri')}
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
              <h3>{t('Простор за нова идеја', 'Hapësirë për një ide të re')}</h3>
              <div className="form-grid">
                <Field label="Наслов на македонски">
                  <input name="title" required maxLength={100} />
                </Field>
                <Field label="Titulli në shqip">
                  <input name="title_sq" required maxLength={100} />
                </Field>
                <Field label="Опис на македонски">
                  <textarea name="description" required maxLength={500} />
                </Field>
                <Field label="Përshkrimi në shqip">
                  <textarea name="description_sq" required maxLength={500} />
                </Field>
                <Field label={t('Предмет', 'Lënda')}>
                  <select name="subject">
                    {['math', 'code', 'bio', 'history'].map((s) => (
                      <option key={s} value={s}>
                        {subjectLabel(s, t)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t('Ниво', 'Niveli')}>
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
                {t('Зачувај курс', 'Ruaj kursin')}
              </button>
            </form>
          )}
          {cards(
            data.courses.filter((c) =>
              (lang === 'mk' ? c.title : c.title_sq).toLowerCase().includes(query.toLowerCase()),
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
        <Field label="Наслов на македонски">
          <input name="title" defaultValue={course.title} maxLength={100} required />
        </Field>
        <Field label="Titulli në shqip">
          <input name="title_sq" defaultValue={course.title_sq} maxLength={100} required />
        </Field>
        <Field label="Опис на македонски">
          <textarea name="description" defaultValue={course.description} maxLength={500} required />
        </Field>
        <Field label="Përshkrimi në shqip">
          <textarea
            name="description_sq"
            defaultValue={course.description_sq}
            maxLength={500}
            required
          />
        </Field>
      </div>
      <button className="button primary" disabled={busy}>
        <Save size={17} />
        {t('Зачувај курс', 'Ruaj kursin')}
      </button>
    </form>
  );
}
