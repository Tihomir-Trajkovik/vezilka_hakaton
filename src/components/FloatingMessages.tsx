import { ArrowLeft, ChevronDown, MessageCircle, Send, Users, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { T } from './ui';
import { api, type DirectMessage, type Lang, type NetworkConnection, type User } from '../types';

export function FloatingMessages({
  user,
  lang,
  t,
  onOpenNetworking,
}: {
  user: User;
  lang: Lang;
  t: T;
  onOpenNetworking: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [connections, setConnections] = useState<NetworkConnection[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [popup, setPopup] = useState<{
    connectionId: number;
    senderName: string;
    preview: string;
    unreadCount: number;
    messageId: number;
  } | null>(null);

  const dismissedMessageIds = useRef<Set<number>>(new Set());
  const openRef = useRef(open);
  const activeIdRef = useRef(activeId);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    openRef.current = open;
    activeIdRef.current = activeId;
  }, [open, activeId]);

  const fetchConnections = async () => {
    try {
      const list = await api<NetworkConnection[]>('/network/connections');
      setConnections(list);

      // Find newest unread message from another user to pop up like Instagram PC
      const unreadConn = list.find(
        (c) => (c.unread_count || 0) > 0 && c.last_message_id && c.last_sender_id !== user.id,
      );
      if (unreadConn && unreadConn.last_message_id) {
        const viewingThisThread = openRef.current && activeIdRef.current === unreadConn.id;
        if (!viewingThisThread && !dismissedMessageIds.current.has(unreadConn.last_message_id)) {
          const senderName =
            unreadConn.last_sender_name ||
            (unreadConn.from_user_id === user.id ? unreadConn.to_name : unreadConn.from_name);
          setPopup({
            connectionId: unreadConn.id,
            senderName,
            preview: unreadConn.last_message || '',
            unreadCount: unreadConn.unread_count || 1,
            messageId: unreadConn.last_message_id,
          });
        }
      } else {
        setPopup(null);
      }
    } catch {}
  };

  const fetchMessages = async (connId: number, markRead = true) => {
    try {
      const msgs = await api<DirectMessage[]>(
        `/network/connections/${connId}/messages${markRead ? '?mark_read=1' : ''}`,
      );
      setMessages(msgs);
      if (markRead) {
        setConnections((prev) =>
          prev.map((c) => (c.id === connId ? { ...c, unread_count: 0 } : c)),
        );
        setPopup((prev) => (prev && prev.connectionId === connId ? null : prev));
      }
    } catch {}
  };

  // Poll connections every 4s for live incoming message notifications
  useEffect(() => {
    dismissedMessageIds.current = new Set();
    setOpen(false);
    setActiveId(null);
    setPopup(null);
    fetchConnections();
    const timer = setInterval(fetchConnections, 4000);
    return () => clearInterval(timer);
  }, [user.id]);

  // Poll active open conversation every 3.5s
  useEffect(() => {
    if (!open || !activeId) return;
    fetchMessages(activeId, true);
    const timer = setInterval(() => fetchMessages(activeId, true), 3500);
    return () => clearInterval(timer);
  }, [open, activeId]);

  useEffect(() => {
    if (open && activeId) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, open, activeId]);

  const totalUnread = connections.reduce((sum, c) => sum + (c.unread_count || 0), 0);
  const activeConn = connections.find((c) => c.id === activeId) || null;
  const otherOf = (c: NetworkConnection) =>
    c.from_user_id === user.id
      ? { name: c.to_name, role: c.to_role }
      : { name: c.from_name, role: c.from_role };

  const openThread = (connId: number) => {
    setOpen(true);
    setActiveId(connId);
    setPopup(null);
    fetchMessages(connId, true);
  };

  const sendReply = async () => {
    if (!activeId || !reply.trim() || sending) return;
    setSending(true);
    try {
      const msg = await api<DirectMessage>(`/network/connections/${activeId}/messages`, {
        content: reply.trim(),
      });
      setMessages((prev) => [...prev, msg]);
      setReply('');
      fetchConnections();
    } catch {
      // Keep input on failure
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="floating-dock no-print" aria-live="polite">
      {/* Incoming Message Notification Popup (Instagram PC style) */}
      {popup && !open && (
        <div className="floating-popup">
          <button
            type="button"
            className="floating-popup-body"
            onClick={() => openThread(popup.connectionId)}
          >
            <span className="avatar small">{popup.senderName[0]}</span>
            <div className="floating-popup-text">
              <div className="floating-popup-top">
                <span className="unread-dot" />
                <b>
                  {popup.unreadCount === 1
                    ? t('Имаш 1 нова порака', 'Ke 1 mesazh të ri')
                    : t(
                        `Имаш ${popup.unreadCount} нови пораки`,
                        `Ke ${popup.unreadCount} mesazhe të reja`,
                        `You have ${popup.unreadCount} new messages`,
                      )}
                </b>
              </div>
              <span className="floating-popup-sender">{popup.senderName}</span>
              <p>{popup.preview}</p>
              <span className="floating-popup-cta">
                {t('Кликни за одговор →', 'Kliko për t’u përgjigjur →')}
              </span>
            </div>
          </button>
          <button
            type="button"
            className="icon-button floating-popup-close"
            aria-label={t('Затвори известување', 'Mbyll njoftimin')}
            onClick={() => {
              dismissedMessageIds.current.add(popup.messageId);
              setPopup(null);
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Expanded Floating Chat Box */}
      {open ? (
        <div className="floating-window panel">
          <div className="floating-header">
            {activeConn ? (
              <>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={t('Назад', 'Kthehu')}
                  onClick={() => setActiveId(null)}
                >
                  <ArrowLeft size={17} />
                </button>
                <span className="avatar small">{otherOf(activeConn).name[0]}</span>
                <div className="floating-header-info">
                  <b>{otherOf(activeConn).name}</b>
                  <small>
                    {otherOf(activeConn).role === 'teacher'
                      ? t('Наставник', 'Mësues')
                      : t('Ученик', 'Nxënës')}
                  </small>
                </div>
              </>
            ) : (
              <>
                <MessageCircle size={18} />
                <div className="floating-header-info">
                  <b>{t('Пораки', 'Mesazhe')}</b>
                  <small>
                    {totalUnread > 0
                      ? t(
                          `${totalUnread} непрочитани`,
                          `${totalUnread} të palexuara`,
                          `${totalUnread} unread`,
                        )
                      : t(
                          `${connections.length} разговори`,
                          `${connections.length} biseda`,
                          `${connections.length} conversations`,
                        )}
                  </small>
                </div>
              </>
            )}
            <button
              type="button"
              className="icon-button"
              aria-label={t('Спушти', 'Minimizo')}
              onClick={() => setOpen(false)}
            >
              <ChevronDown size={18} />
            </button>
          </div>

          {activeConn ? (
            <>
              <div className="floating-messages">
                {messages.map((m) => {
                  const mine = m.sender_id === user.id;
                  return (
                    <div key={m.id} className={'floating-bubble-row ' + (mine ? 'mine' : 'theirs')}>
                      <div className={'floating-bubble ' + (mine ? 'mine' : 'theirs')}>
                        <p>{m.content}</p>
                        <small>
                          {new Date(m.created_at).toLocaleTimeString(
                            lang === 'mk' ? 'mk-MK' : lang === 'sq' ? 'sq-AL' : 'en-US',
                            { hour: '2-digit', minute: '2-digit' },
                          )}
                        </small>
                      </div>
                    </div>
                  );
                })}
                {!messages.length && (
                  <p className="muted floating-empty">
                    {t('Започни го разговорот!', 'Fillo bisedën!')}
                  </p>
                )}
                <div ref={endRef} />
              </div>

              <form
                className="floating-reply"
                onSubmit={(e) => {
                  e.preventDefault();
                  sendReply();
                }}
              >
                <input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder={t('Напиши одговор…', 'Shkruaj përgjigje…')}
                  maxLength={2000}
                />
                <button
                  type="submit"
                  className="button primary floating-send-btn"
                  aria-label={t('Испрати', 'Dërgo')}
                  disabled={sending || !reply.trim()}
                >
                  <Send size={15} />
                </button>
              </form>
            </>
          ) : (
            <div className="floating-threads">
              {!connections.length ? (
                <div className="floating-empty">
                  <p className="muted">
                    {t(
                      'Сè уште немаш пораки. Поврзи се со ученик или наставник преку AI вмрежување.',
                      'Ende nuk ke mesazhe. Lidhu me një nxënës ose mësues përmes rrjetëzimit AI.',
                    )}
                  </p>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => {
                      setOpen(false);
                      onOpenNetworking();
                    }}
                  >
                    <Users size={15} />
                    {t('Отвори вмрежување', 'Hap rrjetëzimin')}
                  </button>
                </div>
              ) : (
                connections.map((c) => {
                  const other = otherOf(c);
                  const unread = c.unread_count || 0;
                  return (
                    <button
                      type="button"
                      key={c.id}
                      className={'floating-thread-item ' + (unread > 0 ? 'has-unread' : '')}
                      onClick={() => openThread(c.id)}
                    >
                      <span className="avatar small">{other.name[0]}</span>
                      <div className="floating-thread-text">
                        <div className="row between">
                          <b>{other.name}</b>
                          {unread > 0 && <span className="floating-badge">{unread}</span>}
                        </div>
                        <p>{c.last_message || c.reason}</p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      ) : (
        /* Collapsed Instagram-style Messages Pill */
        <button
          type="button"
          className={'floating-pill ' + (totalUnread > 0 ? 'has-unread' : '')}
          onClick={() => {
            setOpen(true);
            setPopup(null);
            fetchConnections();
          }}
        >
          <span className="floating-pill-icon">
            <MessageCircle size={19} />
            {totalUnread > 0 && <span className="floating-badge">{totalUnread}</span>}
          </span>
          <span className="floating-pill-label">{t('Пораки', 'Mesazhe')}</span>
          {connections.length > 0 && (
            <span className="floating-avatars" aria-hidden="true">
              {connections.slice(0, 3).map((c) => (
                <span className="floating-mini-avatar" key={c.id}>
                  {otherOf(c).name[0]}
                </span>
              ))}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
