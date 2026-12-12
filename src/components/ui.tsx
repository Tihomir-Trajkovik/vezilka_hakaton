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

function renderInline(line: string, keyPrefix = ''): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Matches: `code`, ***bold italic***, **bold**, __bold__, *italic*, ~~strike~~, [link](https://...), \(math\)
  const pattern =
    /(`[^`\n]+`|\*\*\*[^*\n]+?\*\*\*|\*\*[^*\n]+?\*\*|__[^_\n]+?__|\*(?!\s)[^*\n]+?(?<!\s)\*|~~[^~\n]+?~~|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|\\\((.+?)\\\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;
    if (token.startsWith('`')) {
      nodes.push(
        <code className="md-inline-code" key={key}>
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('***')) {
      nodes.push(
        <strong key={key}>
          <em>{renderInline(token.slice(3, -3), key)}</em>
        </strong>,
      );
    } else if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(<strong key={key}>{renderInline(token.slice(2, -2), key)}</strong>);
    } else if (token.startsWith('*')) {
      nodes.push(<em key={key}>{renderInline(token.slice(1, -1), key)}</em>);
    } else if (token.startsWith('~~')) {
      nodes.push(<del key={key}>{renderInline(token.slice(2, -2), key)}</del>);
    } else if (match[2] && match[3]) {
      nodes.push(
        <a
          key={key}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="md-link"
        >
          {match[2]}
        </a>,
      );
    } else if (match[4]) {
      nodes.push(
        <code className="md-math" key={key}>
          {match[4].trim()}
        </code>,
      );
    } else {
      nodes.push(token);
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes;
}

export function Formatted({ text }: { text: string }) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block ```lang ... ```
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(
        <div className="md-code-wrap" key={`code-${i}`}>
          {lang && <span className="md-code-lang">{lang}</span>}
          <pre className="md-code-block">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>,
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr className="md-hr" key={`hr-${i}`} />);
      i++;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInline(headingMatch[2], `h-${i}`);
      if (level === 1) blocks.push(<h2 key={`h-${i}`}>{content}</h2>);
      else if (level === 2) blocks.push(<h3 key={`h-${i}`}>{content}</h3>);
      else blocks.push(<h4 key={`h-${i}`}>{content}</h4>);
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      const start = i;
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote className="md-quote" key={`q-${start}`}>
          {quoteLines.map((ql, qi) => (
            <p key={qi}>{renderInline(ql, `q-${start}-${qi}`)}</p>
          ))}
        </blockquote>,
      );
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul className="md-list" key={`ul-${start}`}>
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `ul-${start}-${idx}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
        i++;
      }
      blocks.push(
        <ol className="md-list" key={`ol-${start}`}>
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `ol-${start}-${idx}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Regular paragraph (group consecutive plain lines)
    const paraLines: string[] = [];
    const start = i;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+[.)]\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('> ') &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push(
      <p key={`p-${start}`}>
        {paraLines.map((pl, pi) => (
          <span key={pi}>
            {pi > 0 && <br />}
            {renderInline(pl, `p-${start}-${pi}`)}
          </span>
        ))}
      </p>,
    );
  }

  return <div className="formatted">{blocks}</div>;
}
