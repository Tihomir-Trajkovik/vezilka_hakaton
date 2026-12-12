import { ArrowUpRight, BookOpen, ChevronRight, FileText, Leaf } from 'lucide-react';
import { type ReactNode } from 'react';
import { type Material } from '../types';
export type T = (mk: string, sq: string, en?: string) => string;
export type Run = (fn: () => Promise<void>) => Promise<void>;
export function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <button type="button" className="logo" onClick={onClick} aria-label="EduAI">
      <span>
        <BookOpen size={23} />
        <i />
      </span>
      edu<span className="logo-ai">ai</span>
      <b>✳</b>
    </button>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <div className="empty">
      <BookOpen size={30} />
      <p>{text}</p>
    </div>
  );
}

export function PageTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">EDUAI</span>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
    </div>
  );
}

export function SectionTitle({
  title,
  sub,
  action,
  onClick,
}: {
  title: string;
  sub?: string;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <div className="section-title">
      <div>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {action && (
        <button className="text-button" onClick={onClick}>
          {action}
          <ArrowUpRight size={16} />
        </button>
      )}
    </div>
  );
}

export function Stat({
  icon,
  label,
  value,
  detail,
  color,
}: {
  icon: ReactNode;
  label: string;
  value: number | string;
  detail: string;
  color: string;
}) {
  return (
    <div className="stat-card">
      <div className="row between">
        <span>{label}</span>
        <div className={'mini-icon ' + color}>{icon}</div>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

export function subjectLabel(s: string, t: T) {
  return (
    {
      math: t('Математика', 'Matematikë'),
      code: t('Програмирање', 'Programim'),
      bio: t('Биологија', 'Biologji'),
      history: t('Историја', 'Histori'),
    }[s] || s
  );
}

export function levelLabel(s: string, t: T) {
  return s === 'primary'
    ? t('Основно образование', 'Arsim fillor')
    : s === 'university'
      ? t('Универзитет', 'Universitet')
      : t('Средно образование', 'Arsim i mesëm');
}

export function difficultyLabel(s: string, t: T) {
  return s === 'beginner'
    ? t('Почетно', 'Fillestar')
    : s === 'advanced'
      ? t('Напредно', 'I avancuar')
      : t('Средно', 'Mesatar');
}

export function CourseArt({ subject }: { subject: string }) {
  return (
    <div className={'course-art ' + subject}>
      {subject === 'math' ? (
        <>
          <span className="math-circle" />
          <span className="math-triangle" />
          <b>ƒ(x)</b>
          <i>+</i>
        </>
      ) : subject === 'code' ? (
        <>
          <span className="code-window">
            <i />
            <i />
            <i />
            <b>&lt; / &gt;</b>
            <em />
            <em />
          </span>
          <span className="code-brace">&#125;</span>
        </>
      ) : subject === 'bio' ? (
        <>
          <Leaf className="bio-leaf" size={83} strokeWidth={1} />
          <span className="bio-cell" />
          <span className="bio-dot" />
        </>
      ) : (
        <BookOpen size={80} strokeWidth={1} />
      )}
    </div>
  );
}

export function MaterialList({
  materials,
  t,
  onOpen,
}: {
  materials: Material[];
  t: T;
  onOpen: (m: Material) => void;
}) {
  return (
    <div className="material-list">
      {materials.length ? (
        materials.map((m) => (
          <button key={m.id} className="material-row" onClick={() => onOpen(m)}>
            <span className="mini-icon lavender">
              <FileText size={19} />
            </span>
            <span className="material-name">
              <b>{m.title}</b>
              <small>
                {m.lang === 'mk' ? 'Македонски' : m.lang === 'sq' ? 'Shqip' : 'English'} ·{' '}
                {m.source === 'demo' ? t('Демо материјал', 'Material demo') : 'Qwen'}
              </small>
            </span>
            <span className={'badge ' + (m.shared ? 'green' : '')}>
              {m.shared ? t('Споделено', 'E ndarë') : t('Нацрт', 'Draft')}
            </span>
            <ChevronRight size={17} />
          </button>
        ))
      ) : (
        <Empty text={t('Сè уште нема материјали.', 'Ende nuk ka materiale.')} />
      )}
    </div>
  );
}

export function Formatted({ text }: { text: string }) {
  return (
    <div className="formatted">
      {text
        .split('\n')
        .map((line, i) =>
          line.startsWith('# ') ? (
            <h2 key={i}>{line.slice(2)}</h2>
          ) : line.startsWith('## ') ? (
            <h3 key={i}>{line.slice(3)}</h3>
          ) : line.startsWith('### ') ? (
            <h4 key={i}>{line.slice(4)}</h4>
          ) : line ? (
            <p key={i}>{line}</p>
          ) : (
            <br key={i} />
          ),
        )}
    </div>
  );
}
