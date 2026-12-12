import { tagLabel } from '../tags';
import {
  ArrowLeftRight,
  GraduationCap,
  Heart,
  LoaderCircle,
  MessageSquare,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Empty, PageTitle, type Run, type T } from '../components/ui';
import {
  api,
  type DirectMessage,
  type Lang,
  type MatchType,
  type NetworkConnection,
  type NetworkMatch,
  type NetworkProfile,
  type User,
} from '../types';

export function Networking({
  user,
  lang,
  t,
  run,
  busy,
  onProfileSaved,
}: {
  user: User;
  lang: Lang;
  t: T;
  run: Run;
  busy: boolean;
  onProfileSaved: () => Promise<void>;
}) {
  const [subtab, setSubtab] = useState<'matches' | 'messages'>('matches');
  const [profile, setProfile] = useState<NetworkProfile | null>(null);
  const [matches, setMatches] = useState<NetworkMatch[]>([]);
  const [connections, setConnections] = useState<NetworkConnection[]>([]);
  const [selectedConnId, setSelectedConnId] = useState<number | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [filter, setFilter] = useState<'all' | MatchType>('all');
  const [newInterest, setNewInterest] = useState('');
  const [newBeyond, setNewBeyond] = useState('');
  const [summaryDraft, setSummaryDraft] = useState('');
  const [summaryDirty, setSummaryDirty] = useState(false);
  const [dmInput, setDmInput] = useState('');
  const [modal, setModal] = useState<{
    match: NetworkMatch;
    reason: string;
    draft: string;
    drafting: boolean;
  } | null>(null);

  const loadNetwork = async () => {
    const [p, m, c] = await Promise.all([
      api<NetworkProfile>('/network/profile'),
      api<{ user: User; matches: NetworkMatch[] }>('/network/matches'),
      api<NetworkConnection[]>('/network/connections'),
    ]);
    setProfile(p);
    setSummaryDraft(p.profile_summary || p.bio || '');
    setSummaryDirty(false);
    setMatches(m.matches || []);
    setConnections(c || []);
    if (!selectedConnId && c.length > 0) setSelectedConnId(c[0].id);
  };

  useEffect(() => {
    loadNetwork().catch(() => {});
  }, [user.id]);

  useEffect(() => {
    if (!selectedConnId) {
      setMessages([]);
      return;
    }
    api<DirectMessage[]>(`/network/connections/${selectedConnId}/messages?mark_read=1`)
      .then(setMessages)
      .catch(() => setMessages([]));
  }, [selectedConnId, subtab]);

  const patchProfile = (patch: Partial<NetworkProfile>) =>
    run(async () => {
      const updated = await api<NetworkProfile>('/network/profile', patch, 'PATCH');
      setProfile(updated);
      const m = await api<{ user: User; matches: NetworkMatch[] }>('/network/matches');
      setMatches(m.matches || []);
      await onProfileSaved();
    });

  const addTag = (field: 'interests' | 'beyond_curriculum', value: string, clear: () => void) => {
    const clean = value.trim();
    if (!clean || !profile) return;
    const list = profile[field] || [];
    if (!list.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      patchProfile({ [field]: [...list, clean] });
    }
    clear();
  };

  const removeTag = (field: 'interests' | 'beyond_curriculum', tag: string) => {
    if (!profile) return;
    patchProfile({ [field]: (profile[field] || []).filter((x) => x !== tag) });
  };

  const openIntroModal = async (match: NetworkMatch) => {
    const reason = t(match.reasonMk, match.reasonSq, match.reasonEn);
    setModal({ match, reason, draft: '', drafting: true });
    try {
      const res = await api<{ message: string }>('/network/draft-intro', {
        to_user_id: match.targetUser.id,
        match_type: match.matchType,
        reason,
        lang,
      });
      setModal((prev) => (prev ? { ...prev, draft: res.message, drafting: false } : null));
    } catch {
      setModal((prev) =>
        prev
          ? {
              ...prev,
              draft:
                lang === 'sq'
                  ? `Përshëndetje ${match.targetUser.name}! ${reason}`
                  : lang === 'en'
                    ? `Hello ${match.targetUser.name}! ${reason}`
                    : `Здраво ${match.targetUser.name}! ${reason}`,
              drafting: false,
            }
          : null,
      );
    }
  };

  const sendConnection = () => {
    if (!modal) return;
    run(async () => {
      const conn = await api<NetworkConnection>('/network/connections', {
        to_user_id: modal.match.targetUser.id,
        match_type: modal.match.matchType,
        reason: modal.reason,
        initial_message: modal.draft,
      });
      setModal(null);
      await loadNetwork();
      setSelectedConnId(conn.id);
      setSubtab('messages');
    });
  };

  const sendDm = () => {
    if (!selectedConnId || !dmInput.trim()) return;
    run(async () => {
      const msg = await api<DirectMessage>(`/network/connections/${selectedConnId}/messages`, {
        content: dmInput.trim(),
      });
      setMessages((prev) => [...prev, msg]);
      setDmInput('');
      await loadNetwork();
    });
  };

  const matchLabel = (type: MatchType) => {
    if (type === 'peer_help') return t('Размена на знаење', 'Shkëmbim njohurish');
    if (type === 'shared_interest') return t('Слични интереси', 'Interesa të përbashkëta');
    if (type === 'teacher_support') return t('Насоки од наставник', 'Udhëzim nga mësuesi');
    return t('Напредно менторство', 'Mentorim i avancuar');
  };

  const matchBadgeClass = (type: MatchType) => {
    if (type === 'peer_help') return 'green';
    if (type === 'shared_interest') return 'peach';
    if (type === 'teacher_support') return 'yellow';
    return 'lavender';
  };

  const matchIcon = (type: MatchType) => {
    if (type === 'peer_help') return <ArrowLeftRight size={13} />;
    if (type === 'shared_interest') return <Heart size={13} />;
    if (type === 'teacher_support') return <GraduationCap size={13} />;
    return <Sparkles size={13} />;
  };

  const filteredMatches =
    filter === 'all' ? matches : matches.filter((m) => m.matchType === filter);
  const activeConn = connections.find((c) => c.id === selectedConnId) || null;
  const isTeacher = user.role === 'teacher';

  return (
    <>
      <PageTitle
        title={t('AI Посредник и Академско Вмрежување', 'Ndërmjetësi AI dhe Rrjetëzimi Akademik')}
        sub={t(
          'Поврзување ученик–ученик (по интереси и размена на знаење) и ученик–наставник (насоки или напредно знаење надвор од програмата).',
          'Lidhje nxënës–nxënës (sipas interesave dhe shkëmbimit të njohurive) dhe nxënës–mësues (udhëzime ose njohuri të avancuara jashtë programit).',
        )}
      />

      <div className="tabs spaced">
        <button
          className={subtab === 'matches' ? 'active' : ''}
          onClick={() => setSubtab('matches')}
        >
          <Users size={16} />
          {t('AI Препораки', 'Rekomandime AI')} ({matches.length})
        </button>
        <button
          className={subtab === 'messages' ? 'active' : ''}
          onClick={() => setSubtab('messages')}
        >
          <MessageSquare size={16} />
          {t('Пораки и врски', 'Mesazhe dhe lidhje')} ({connections.length})
        </button>
      </div>

      {subtab === 'matches' ? (
        <div className="network-layout">
          {/* Left: Transparent Living Academic Profile */}
          <aside className="panel network-profile">
            <div className="row between">
              <div>
                <span className="eyebrow">
                  {t('АВТОМАТСКИ ПРОФИЛ ОД ЧАТ И КВИЗОВИ', 'PROFIL AUTOMATIK NGA BISEDAT & KUIZET')}
                </span>
                <h3>{profile?.name || user.name}</h3>
              </div>
              <span className="avatar">{user.name[0]}</span>
            </div>

            <div className="summary-box">
              <div className="row between">
                <h4>
                  <Sparkles size={13} />{' '}
                  {t('AI лично резиме (од разговори)', 'Përmbledhje personale AI (nga bisedat)')}
                </h4>
                {profile?.summary_updated_at && (
                  <small className="muted">
                    {new Date(profile.summary_updated_at).toLocaleDateString(
                      lang === 'mk' ? 'mk-MK' : lang === 'sq' ? 'sq-AL' : 'en-US',
                    )}
                  </small>
                )}
              </div>
              <textarea
                rows={3}
                maxLength={500}
                value={summaryDraft}
                onChange={(e) => {
                  setSummaryDraft(e.target.value);
                  setSummaryDirty(true);
                }}
                placeholder={t(
                  'Краток опис за твоите интереси, стил на учење и цели — автоматски се ажурира од AI чатот.',
                  'Përshkrim i shkurtër i interesave, stilit të të nxënit dhe synimeve — përditësohet automatikisht nga bisedat AI.',
                )}
              />
              <div className="row between wrap">
                <small className="muted">
                  {t(
                    'Чатовите остануваат приватни; само ова резиме се користи за поврзување.',
                    'Bisedat mbeten private; vetëm kjo përmbledhje përdoret për lidhje.',
                  )}
                </small>
                {summaryDirty && (
                  <button
                    type="button"
                    className="button primary"
                    disabled={busy}
                    onClick={() => {
                      patchProfile({ profile_summary: summaryDraft });
                      setSummaryDirty(false);
                    }}
                  >
                    <Save size={14} />
                    {t('Зачувај резиме', 'Ruaj përmbledhjen')}
                  </button>
                )}
              </div>
            </div>

            {/* Theme 11 Privacy Opt-In */}
            <label className="privacy-toggle">
              <span className="row">
                <ShieldCheck size={16} />
                <span>{t('Видлив за AI вмрежување', 'I dukshëm për rrjetëzimin AI')}</span>
              </span>
              <input
                type="checkbox"
                checked={profile?.networking_opt_in ?? true}
                onChange={(e) => patchProfile({ networking_opt_in: e.target.checked })}
              />
            </label>

            <div className="divider" />

            <div className="tag-section">
              <h4>{t('Лични и академски интереси', 'Interesa personale dhe akademike')}</h4>
              <div className="tag-list">
                {(profile?.interests || []).map((tag) => (
                  <span className="tag-chip" key={tag}>
                    {tagLabel(tag, lang)}
                    <button
                      aria-label={t('Отстрани', 'Hiq')}
                      onClick={() => removeTag('interests', tag)}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
              <form
                className="tag-input-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  addTag('interests', newInterest, () => setNewInterest(''));
                }}
              >
                <input
                  value={newInterest}
                  onChange={(e) => setNewInterest(e.target.value)}
                  placeholder={t(
                    'Додади интерес (на пр. Роботика)',
                    'Shto interes (p.sh. Robotikë)',
                  )}
                />
                <button className="icon-button secondary" aria-label={t('Додади', 'Shto')}>
                  <Plus size={16} />
                </button>
              </form>
            </div>

            <div className="tag-section">
              <h4>
                {isTeacher
                  ? t(
                      'Напредно менторство (надвор од програма)',
                      'Mentorim i avancuar (jashtë programit)',
                    )
                  : t(
                      'Желба за знаење надвор од програмата',
                      'Kureshtje për njohuri jashtë programit',
                    )}
              </h4>
              <div className="tag-list">
                {(profile?.beyond_curriculum || []).map((tag) => (
                  <span className="tag-chip accent" key={tag}>
                    ★ {tagLabel(tag, lang)}
                    <button
                      aria-label={t('Отстрани', 'Hiq')}
                      onClick={() => removeTag('beyond_curriculum', tag)}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
              <form
                className="tag-input-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  addTag('beyond_curriculum', newBeyond, () => setNewBeyond(''));
                }}
              >
                <input
                  value={newBeyond}
                  onChange={(e) => setNewBeyond(e.target.value)}
                  placeholder={t('Додади напредна тема…', 'Shto temë të avancuar…')}
                />
                <button className="icon-button secondary" aria-label={t('Додади', 'Shto')}>
                  <Plus size={16} />
                </button>
              </form>
            </div>

            {!isTeacher && profile && (
              <div className="profile-signals-grid">
                <div>
                  <span className="eyebrow">{t('Силни области', 'Pika të forta')}</span>
                  <div className="tag-list">
                    {profile.strengths.length ? (
                      profile.strengths.map((s) => (
                        <span className="badge green" key={s.course_id}>
                          {t(s.title, s.title_sq, s.title_en || s.title)} ({s.score}%)
                        </span>
                      ))
                    ) : (
                      <small className="muted">
                        {t('Реши квиз со ≥75% за потврда', 'Zgjidh kuiz me ≥75% për konfirmim')}
                      </small>
                    )}
                  </div>
                </div>
                <div>
                  <span className="eyebrow">
                    {t('Потребна помош (квиз и чат)', 'Nevojitet ndihmë (kuiz & bisedë)')}
                  </span>
                  <div className="tag-list">
                    {(profile.help_needs || []).map((need) => (
                      <span className="tag-chip" key={'hn-' + need}>
                        ? {need}
                      </span>
                    ))}
                    {profile.gaps.length ? (
                      profile.gaps.map((g) => (
                        <span className="badge peach" key={g.course_id}>
                          {t(g.title, g.title_sq, g.title_en || g.title)} (
                          {g.attempts ? `${g.score}%` : '0%'})
                        </span>
                      ))
                    ) : !profile.help_needs?.length ? (
                      <small className="muted">—</small>
                    ) : null}
                  </div>
                </div>
              </div>
            )}
          </aside>

          {/* Right: 4-Way Smart Matchmaker Feed */}
          <section className="network-feed">
            <div className="filter-pills">
              {(
                [
                  ['all', t('Сите', 'Të gjitha')],
                  ['peer_help', t('Размена на знаење', 'Shkëmbim njohurish')],
                  ['shared_interest', t('Слични интереси', 'Interesa')],
                  ['teacher_support', t('Насоки од наставник', 'Udhëzim mësuesi')],
                  ['teacher_advanced', t('Напредно менторство', 'Mentorim avancuar')],
                ] as ['all' | MatchType, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  className={'filter-pill ' + (filter === key ? 'active' : '')}
                  onClick={() => setFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            {!filteredMatches.length ? (
              <Empty
                text={t(
                  'Разговарај со AI туторот или реши квиз за да добиеш персонализирани поврзувања.',
                  'Bisedo me tutorin AI ose zgjidh një kuiz për të marrë lidhje të personalizuara.',
                )}
              />
            ) : (
              <div className="match-list">
                {filteredMatches.map((m, idx) => (
                  <article
                    className="panel match-card"
                    key={`${m.targetUser.id}-${m.matchType}-${idx}`}
                  >
                    <div className="row between wrap">
                      <div className="row">
                        <span className="avatar">{m.targetUser.name[0]}</span>
                        <div>
                          <div className="row wrap">
                            <h3>{m.targetUser.name}</h3>
                            <span className={'badge ' + matchBadgeClass(m.matchType)}>
                              {matchIcon(m.matchType)} {matchLabel(m.matchType)}
                            </span>
                            {m.isMutual && (
                              <span className="badge green">
                                ⇄ {t('Заемна размена', 'Shkëmbim i ndërsjellë')}
                              </span>
                            )}
                          </div>
                          <small className="muted">
                            {m.targetUser.role === 'teacher'
                              ? t('Наставник', 'Mësues')
                              : t('Ученик', 'Nxënës')}
                            {m.targetUser.office_hours
                              ? ` · ${t('Консултации', 'Konsultime')}: ${m.targetUser.office_hours}`
                              : ''}
                          </small>
                        </div>
                      </div>
                      <div className="match-score">
                        <strong>{m.score}%</strong>
                        <small>{t('совпаѓање', 'përputhje')}</small>
                      </div>
                    </div>

                    <p className="match-reason">{t(m.reasonMk, m.reasonSq, m.reasonEn)}</p>
                    {m.targetUser.profile_summary && (
                      <blockquote className="match-summary">
                        “{m.targetUser.profile_summary}”
                      </blockquote>
                    )}

                    <div className="tag-list">
                      {(m.theyCanHelpMe || []).map((x) => (
                        <span className="badge green" key={'th-' + x.courseId}>
                          {t(x.title, x.title_sq, x.title_en || x.title)}: {x.myScore}% →{' '}
                          {x.theirScore}%
                        </span>
                      ))}
                      {(m.iCanHelpThem || []).map((x) => (
                        <span className="badge" key={'ih-' + x.courseId}>
                          {t('Ти помагаш', 'Ti ndihmon')}:{' '}
                          {t(x.title, x.title_sq, x.title_en || x.title)} ({x.myScore}%)
                        </span>
                      ))}
                      {(m.gapCourses || []).map((x) => (
                        <span className="badge peach" key={'gp-' + x.courseId}>
                          {t(x.title, x.title_sq, x.title_en || x.title)} (
                          {x.myScore ?? x.studentScore}%)
                        </span>
                      ))}
                      {(m.sharedTags || []).map((tag) => (
                        <span className="tag-chip" key={'tg-' + tag}>
                          #{tagLabel(tag, lang)}
                        </span>
                      ))}
                    </div>

                    <div className="match-actions">
                      {m.connection ? (
                        <button
                          className="button secondary"
                          onClick={() => {
                            setSelectedConnId(m.connection!.connectionId);
                            setSubtab('messages');
                          }}
                        >
                          <MessageSquare size={16} />
                          {t('Отвори разговор', 'Hap bisedën')}
                        </button>
                      ) : (
                        <button
                          className="button primary"
                          disabled={busy}
                          onClick={() => openIntroModal(m)}
                        >
                          <Sparkles size={16} />
                          {t('Поврзи се со AI порака', 'Lidhu me mesazh AI')}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="messages-layout">
          <aside className="panel connections-sidebar">
            <h3>{t('Активни поврзувања', 'Lidhje aktive')}</h3>
            {!connections.length ? (
              <p className="muted">
                {t(
                  'Сè уште немаш поврзувања. Избери препорака од AI Посредникот.',
                  'Ende nuk ke lidhje. Zgjidh një rekomandim nga Ndërmjetësi AI.',
                )}
              </p>
            ) : (
              <div className="conn-list">
                {connections.map((c) => {
                  const otherName = c.from_user_id === user.id ? c.to_name : c.from_name;
                  const otherRole = c.from_user_id === user.id ? c.to_role : c.from_role;
                  return (
                    <button
                      key={c.id}
                      className={'conn-item ' + (c.id === selectedConnId ? 'active' : '')}
                      onClick={() => setSelectedConnId(c.id)}
                    >
                      <span className="avatar small">{otherName[0]}</span>
                      <div className="conn-item-body">
                        <b>{otherName}</b>
                        <small>
                          {otherRole === 'teacher'
                            ? t('Наставник', 'Mësues')
                            : t('Ученик', 'Nxënës')}{' '}
                          · {matchLabel(c.match_type)}
                        </small>
                        {c.last_message && <p>{c.last_message}</p>}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          <section className="panel dm-panel">
            {activeConn ? (
              <>
                <div className="dm-header">
                  <h3>
                    {activeConn.from_user_id === user.id
                      ? activeConn.to_name
                      : activeConn.from_name}
                  </h3>
                  <small className="muted">{activeConn.reason}</small>
                </div>
                <div className="dm-messages">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={'chat-message ' + (m.sender_id === user.id ? 'user' : 'assistant')}
                    >
                      <span className="avatar small">{m.sender_name[0]}</span>
                      <div>
                        <span className="eyebrow">{m.sender_name}</span>
                        <p>{m.content}</p>
                      </div>
                    </div>
                  ))}
                  {!messages.length && (
                    <p className="muted">{t('Започни го разговорот!', 'Fillo bisedën!')}</p>
                  )}
                </div>
                <form
                  className="chat-input"
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendDm();
                  }}
                >
                  <input
                    value={dmInput}
                    onChange={(e) => setDmInput(e.target.value)}
                    placeholder={t('Напиши порака…', 'Shkruaj një mesazh…')}
                    maxLength={2000}
                  />
                  <button className="button primary" disabled={busy || !dmInput.trim()}>
                    <Send size={17} />
                  </button>
                </form>
              </>
            ) : (
              <Empty
                text={t(
                  'Избери поврзување лево за да разменувате пораки.',
                  'Zgjidh një lidhje majtas për të shkëmbyer mesazhe.',
                )}
              />
            )}
          </section>
        </div>
      )}

      {modal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="panel modal-card">
            <div className="row between">
              <h3>
                <Sparkles size={17} /> {modal.match.targetUser.name}
              </h3>
              <button className="icon-button" onClick={() => setModal(null)}>
                <X size={18} />
              </button>
            </div>
            <p className="muted">{modal.reason}</p>
            {modal.drafting ? (
              <div className="row muted">
                <LoaderCircle size={17} className="spin" />
                {t('AI подготвува воведна порака…', 'AI po përgatit mesazhin hyrës…')}
              </div>
            ) : (
              <textarea
                rows={4}
                value={modal.draft}
                onChange={(e) =>
                  setModal((prev) => (prev ? { ...prev, draft: e.target.value } : null))
                }
              />
            )}
            <div className="row between wrap">
              <button className="button secondary" onClick={() => setModal(null)}>
                {t('Откажи', 'Anulo')}
              </button>
              <button
                className="button primary"
                disabled={modal.drafting || busy || !modal.draft.trim()}
                onClick={sendConnection}
              >
                <Send size={16} />
                {t('Испрати и поврзи се', 'Dërgo dhe lidhu')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
