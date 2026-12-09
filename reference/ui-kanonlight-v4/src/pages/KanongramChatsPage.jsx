import React, { useState } from 'react';
import Header from '../components/Header';
import KanongramSubnav from '../components/KanongramSubnav';
import { useApp } from '../context/AppContext';
import { TITLES, VERDICT_MAP } from '../data/mockData';

const THREADS = [
  { id: 'lin', kind: 'dm', name: 'lin', ini: 'L', online: true, unread: 2, match: 92, sub: 'Sent you Vinland Saga' },
  { id: 'jail', kind: 'dm', name: 'jail', ini: 'J', online: false, unread: 0, match: 94, sub: 'See you in the Arena' },
  { id: 'aoi', kind: 'dm', name: 'aoi', ini: 'A', online: true, unread: 0, match: 91, sub: 'Thanks for the rec!' },
  { id: 'naruto-club', kind: 'club', name: 'Naruto Fan Club', ini: 'NA', g: 'g1', sub: 'mei: new thread is up' },
  { id: 'vinland-club', kind: 'club', name: 'Vinland Saga Club', ini: 'VS', g: 'g3', sub: 'kai: episode talk?' },
];

export default function KanongramChatsPage() {
  const { state, route, navigate, sendChatMessage, setModal, showToast } = useApp();
  const [activeId, setActiveId] = useState(route.params?.chatId || 'lin');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');

  const activeThread = THREADS.find((t) => t.id === activeId) || THREADS[0];
  const messages = state.chats[activeThread.id] || [];

  const filteredThreads = THREADS.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSend = () => {
    if (!draft.trim()) return;
    sendChatMessage(activeThread.id, { text: draft.trim() });
    setDraft('');
  };

  return (
    <div style={{ width: '100%', background: '#0B0A12', minHeight: '100vh' }}>
      <Header />
      <main className="wrap" style={{ paddingTop: 28, paddingBottom: 40 }}>
        <KanongramSubnav />

        <div className="panel" style={{ padding: 0, display: 'flex', flexWrap: 'wrap', minHeight: 640, overflow: 'hidden' }}>
          {/* Left Conversation List */}
          <aside style={{ flex: '1 1 280px', maxWidth: 320, minWidth: 240, borderRight: '1px solid #2D2842', padding: 16, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <label style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, padding: '0 14px', borderRadius: 999, background: '#191626', border: '1px solid #2D2842', minHeight: 44 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#A9A7B8" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-4-4" />
                </svg>
                <input
                  aria-label="Search chats"
                  placeholder="Search chats"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ flex: 1, minWidth: 0, background: 'none', border: 0, color: '#F2F2F3', fontSize: 14, outline: 'none' }}
                />
              </label>
            </div>

            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', color: '#A9A7B8', padding: '10px 12px 4px' }}>
              Direct messages
            </div>
            {filteredThreads.filter((t) => t.kind === 'dm').map((t) => (
              <button
                key={t.id}
                type="button"
                className={`conv ${activeThread.id === t.id ? 'on' : ''}`}
                onClick={() => setActiveId(t.id)}
              >
                <span className="av" style={{ position: 'relative' }}>
                  {t.ini}
                  {t.online && <span className="dot-online" />}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{t.name}</div>
                  <div className="muted" style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t.sub}
                  </div>
                </span>
                {t.unread > 0 && <span className="chip mint-chip">{t.unread}</span>}
              </button>
            ))}

            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', color: '#A9A7B8', padding: '12px 12px 4px' }}>
              Club rooms
            </div>
            {filteredThreads.filter((t) => t.kind === 'club').map((t) => (
              <button
                key={t.id}
                type="button"
                className={`conv ${activeThread.id === t.id ? 'on' : ''}`}
                onClick={() => setActiveId(t.id)}
              >
                <span className={`av ${t.g}`} style={{ borderRadius: 12 }}>{t.ini}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{t.name}</div>
                  <div className="muted" style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t.sub}
                  </div>
                </span>
              </button>
            ))}
          </aside>

          {/* Center Messages */}
          <section style={{ flex: '2 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 20px', borderBottom: '1px solid #2D2842' }}>
              <span className={`av ${activeThread.g || ''}`} style={{ position: 'relative', borderRadius: activeThread.kind === 'club' ? 12 : '50%' }}>
                {activeThread.ini}
                {activeThread.online && <span className="dot-online" />}
              </span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 16 }}>{activeThread.name}</div>
                <div className="muted" style={{ fontSize: 13 }}>
                  {activeThread.kind === 'dm' ? `Online · Taste match ${activeThread.match}%` : 'Club room · text & title cards'}
                </div>
              </div>
              {activeThread.kind === 'dm' && (
                <button
                  className="btn ghost sm"
                  type="button"
                  onClick={() => navigate('profile', { username: activeThread.id })}
                >
                  Profile
                </button>
              )}
            </div>

            <div style={{ flex: 1, padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto', maxHeight: 490 }}>
              <div className="muted" style={{ textAlign: 'center', fontSize: 12, marginBottom: 4 }}>Today</div>
              {messages.map((m) => {
                if (m.titleId) {
                  const t = TITLES.find((x) => x.id === m.titleId);
                  if (!t) return null;
                  const tier = VERDICT_MAP[t.communityTier];
                  return (
                    <div
                      key={m.id}
                      className={m.from === 'me' ? 'me' : 'them'}
                      style={{ padding: 12, maxWidth: 340, cursor: 'pointer' }}
                      onClick={() => navigate('title', { id: t.id })}
                    >
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <div className={`mini ${t.g}`} style={{ width: 48, height: 72 }}>{t.ini}</div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, fontSize: 15, color: m.from === 'me' ? '#0B0A12' : '#F2F2F3' }}>{t.title}</div>
                          <div style={{ fontSize: 12, margin: '2px 0 8px', opacity: 0.8 }}>{t.type} · {t.year}</div>
                          <span className={`chip ${tier.cls}`}><i />{tier.name}</span>
                        </div>
                      </div>
                    </div>
                  );
                }
                return (
                  <div key={m.id} className={m.from === 'me' ? 'me' : 'them'}>
                    {m.sender && <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.75, marginBottom: 2 }}>{m.sender}</div>}
                    {m.text}
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 10, padding: '16px 20px', borderTop: '1px solid #2D2842', alignItems: 'center' }}>
              <button
                className="btn ghost sm"
                type="button"
                style={{ minHeight: 44 }}
                onClick={() =>
                  setModal({
                    type: 'share-title-chat',
                    onSelect: (titleId) => sendChatMessage(activeThread.id, { titleId }),
                  })
                }
              >
                Share a title
              </button>
              <input
                aria-label="Message"
                placeholder="Write a message"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                style={{
                  flex: 1,
                  height: 44,
                  borderRadius: 999,
                  border: '1px solid #2D2842',
                  background: '#191626',
                  color: '#F2F2F3',
                  padding: '0 18px',
                  fontSize: 15,
                  outline: 'none',
                }}
              />
              <button className="btn mint" type="button" onClick={handleSend}>Send</button>
            </div>
          </section>

          {/* Right Info Aside */}
          <aside style={{ flex: '1 1 240px', maxWidth: 280, minWidth: 220, borderLeft: '1px solid #2D2842', padding: 20, display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ textAlign: 'center' }}>
              <span className={`av ${activeThread.g || ''}`} style={{ width: 72, height: 72, fontSize: 24, margin: '0 auto', borderRadius: activeThread.kind === 'club' ? 18 : '50%' }}>
                {activeThread.ini}
              </span>
              <div style={{ fontWeight: 600, fontSize: 17, marginTop: 10 }}>{activeThread.name}</div>
              <div className="muted" style={{ fontSize: 13 }}>Founding badge · 128 verdicts</div>
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', color: '#A9A7B8', padding: '0 0 8px' }}>
                Shared in this chat
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="g5" style={{ width: 48, height: 72, borderRadius: 8, cursor: 'pointer' }} onClick={() => navigate('title', { id: 'vinland-saga' })} />
                <div className="g1" style={{ width: 48, height: 72, borderRadius: 8, cursor: 'pointer' }} onClick={() => navigate('title', { id: 'berserk' })} />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button className="btn ghost sm" type="button" onClick={() => showToast('Chat muted')}>Mute chat</button>
              <button className="btn ghost sm" type="button" onClick={() => showToast(`Report submitted`)}>Report</button>
            </div>
            <div className="muted" style={{ fontSize: 12, lineHeight: 1.5 }}>
              Messages are text and title cards only. No image or video uploads.
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
