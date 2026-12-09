import React, { useState } from 'react';
import Header from '../components/Header';
import KanongramSubnav from '../components/KanongramSubnav';
import { useApp } from '../context/AppContext';
import { TITLES } from '../data/mockData';

export default function KanongramClubsPage() {
  const { state, route, navigate, toggleClubJoin, addClubThread, showToast } = useApp();
  const [selectedClubId, setSelectedClubId] = useState(route.params?.clubId || 'naruto-club');
  const [clubTab, setClubTab] = useState('Discussions');
  const [threadText, setThreadText] = useState('');
  const [threadTag, setThreadTag] = useState('Spoiler-free');

  const club = state.clubs.find((c) => c.id === selectedClubId) || state.clubs[0];

  const handlePostThread = () => {
    if (!threadText.trim()) {
      showToast('Enter a discussion topic first');
      return;
    }
    addClubThread(club.id, threadText.trim(), threadTag);
    setThreadText('');
  };

  return (
    <div style={{ width: '100%', background: '#0B0A12', minHeight: '100vh' }}>
      <Header />
      <main className="wrap" style={{ paddingTop: 28, paddingBottom: 56 }}>
        <KanongramSubnav />

        {/* Club Banner */}
        <section style={{ borderRadius: 28, overflow: 'hidden', border: '1px solid #2D2842' }}>
          <div
            style={{
              height: 170,
              background:
                'radial-gradient(700px 260px at 80% 0%, rgba(255,190,90,.35), transparent 60%), radial-gradient(600px 260px at 10% 100%, rgba(150,110,255,.4), transparent 60%), linear-gradient(120deg, #2A1F5C, #0F0D1A)',
            }}
          />
          <div style={{ background: '#12101C', padding: '0 32px 24px', display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-end' }}>
            <div
              className={club.g}
              style={{
                width: 112,
                height: 112,
                borderRadius: 24,
                marginTop: -56,
                display: 'grid',
                placeItems: 'center',
                fontFamily: "'Sora', sans-serif",
                fontWeight: 800,
                fontSize: 36,
                boxShadow: '0 0 0 5px #12101C',
                color: 'rgba(255,255,255,.9)',
              }}
            >
              {club.ini}
            </div>
            <div style={{ flex: '1 1 380px', minWidth: 0, paddingTop: 16 }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="chip t-none">Public club</span>
                <span className="chip mint-chip">{club.online} online</span>
              </div>
              <h1 className="h" style={{ fontSize: 36, marginTop: 8 }}>{club.name}</h1>
              <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>
                {club.members} members · {club.medium} · Started by {club.owner}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn ${club.joined ? 'on' : 'mint'}`}
                onClick={() => toggleClubJoin(club.id)}
              >
                {club.joined ? 'Joined' : 'Join club'}
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => navigate('kanongram-chats', { chatId: club.id })}
              >
                Club chat
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => showToast(`Copied ${club.name} invite link`)}
              >
                Share
              </button>
            </div>
          </div>
          <div style={{ background: '#12101C', padding: '0 24px 12px', display: 'flex', gap: 4, flexWrap: 'wrap', borderTop: '1px solid #221E33' }}>
            {['Discussions', 'Chat', 'Members', 'About'].map((t) => (
              <button
                key={t}
                type="button"
                className={`tab ${clubTab === t ? 'on' : ''}`}
                onClick={() => {
                  if (t === 'Chat') navigate('kanongram-chats', { chatId: club.id });
                  else setClubTab(t);
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </section>

        {/* Club Body */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start', paddingTop: 24 }}>
          <section style={{ flex: '2 1 600px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="panel" style={{ borderColor: '#4B4272' }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                <span className="chip mint-chip">Pinned</span>
                <span className="muted" style={{ fontSize: 13 }}>by moderators</span>
              </div>
              <div style={{ fontWeight: 600, fontSize: 18, marginBottom: 6 }}>Welcome! Read this before posting</div>
              <p style={{ margin: 0, color: '#DAD8E6', lineHeight: 1.6, fontSize: 15 }}>
                Use the spoiler tag for anything past the episode or chapter you mention. Be kind.
              </p>
            </div>

            {clubTab === 'Discussions' && (
              <>
                <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <input
                    aria-label="Start a discussion"
                    placeholder="Start a discussion with the club"
                    value={threadText}
                    onChange={(e) => setThreadText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handlePostThread()}
                    style={{
                      width: '100%',
                      height: 44,
                      borderRadius: 999,
                      border: '1px solid #2D2842',
                      background: '#191626',
                      color: '#F2F2F3',
                      padding: '0 18px',
                      fontSize: 15,
                    }}
                  />
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    {['Spoiler-free', 'Spoilers', 'Theories', 'Recs', 'Question'].map((tg) => (
                      <button
                        key={tg}
                        type="button"
                        className={`fil ${threadTag === tg ? 'on' : ''}`}
                        onClick={() => setThreadTag(tg)}
                      >
                        {tg}
                      </button>
                    ))}
                    <span style={{ flex: 1 }} />
                    <button className="btn mint sm" type="button" onClick={handlePostThread}>
                      Post
                    </button>
                  </div>
                </div>

                <div className="panel" style={{ padding: '6px 22px' }}>
                  {club.threads.length === 0 ? (
                    <div className="muted" style={{ padding: '24px 0', fontSize: 14 }}>
                      No discussions yet. Start the first thread above!
                    </div>
                  ) : (
                    club.threads.map((t, idx) => (
                      <div
                        key={t.id}
                        style={{
                          display: 'flex',
                          gap: 14,
                          alignItems: 'flex-start',
                          padding: '16px 0',
                          borderBottom: idx < club.threads.length - 1 ? '1px solid #221E33' : 0,
                        }}
                      >
                        <span className="av">{t.i}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 16, lineHeight: 1.4 }}>{t.title}</div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 }}>
                            <span className={`chip ${t.cls}`}>{t.tag}</span>
                            <span className="muted" style={{ fontSize: 13 }}>{t.user} · {t.when}</span>
                          </div>
                        </div>
                        <div className="muted" style={{ fontSize: 13, textAlign: 'right', whiteSpace: 'nowrap' }}>
                          {t.replies} replies
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}

            {clubTab === 'Members' && (
              <div className="panel" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
                {['lin', 'jail', 'aoi', 'mei', 'kai', 'sora'].map((u) => (
                  <button
                    key={u}
                    type="button"
                    className="cc"
                    style={{ border: 0, color: 'inherit', cursor: 'pointer', textAlign: 'left' }}
                    onClick={() => navigate('profile', { username: u })}
                  >
                    <span className="av">{u.charAt(0).toUpperCase()}</span>
                    <span style={{ fontWeight: 600 }}>{u}</span>
                  </button>
                ))}
              </div>
            )}

            {clubTab === 'About' && (
              <div className="panel">
                <h2 className="h" style={{ fontSize: 19, marginBottom: 10 }}>About {club.name}</h2>
                <p style={{ margin: 0, color: '#DAD8E6', lineHeight: 1.6 }}>{club.about}</p>
              </div>
            )}
          </section>

          <aside style={{ flex: '1 1 300px', maxWidth: 380, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="panel">
              <h2 className="h" style={{ fontSize: 17, marginBottom: 10 }}>About</h2>
              <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.55 }}>{club.about}</p>
              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                {(club.related || []).map((tid) => {
                  const t = TITLES.find((x) => x.id === tid);
                  if (!t) return null;
                  return (
                    <div
                      key={tid}
                      className={`mini ${t.g}`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => navigate('title', { id: t.id })}
                    >
                      {t.ini}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="panel">
              <h2 className="h" style={{ fontSize: 17, marginBottom: 10 }}>Club rules</h2>
              <ol style={{ margin: 0, padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, lineHeight: 1.5, color: '#DAD8E6' }}>
                <li>Tag spoilers.</li>
                <li>No harassment.</li>
                <li>Text and title cards only.</li>
              </ol>
            </div>

            <div className="panel">
              <h2 className="h" style={{ fontSize: 17, marginBottom: 12 }}>Moderators</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="cc">
                  <span className="av">L</span>
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>lin</span>
                  <span className="muted" style={{ fontSize: 12 }}>Owner</span>
                </div>
                <div className="cc">
                  <span className="av">M</span>
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>mei</span>
                  <span className="muted" style={{ fontSize: 12 }}>Mod</span>
                </div>
              </div>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => showToast('Report submitted to moderators')}
                style={{ marginTop: 14, width: '100%' }}
              >
                Report club
              </button>
            </div>
          </aside>
        </div>

        {/* Community Grid */}
        <section style={{ paddingTop: 48 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 16 }}>
            <div>
              <h2 className="h" style={{ fontSize: 26 }}>Community</h2>
              <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>Discover clubs and open discussions</div>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18 }}>
            {state.clubs.map((c) => (
              <div key={c.id} className="panel" style={{ padding: 18 }}>
                <div
                  style={{ display: 'flex', gap: 14, alignItems: 'center', cursor: 'pointer' }}
                  onClick={() => {
                    setSelectedClubId(c.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <div
                    className={c.g}
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 16,
                      display: 'grid',
                      placeItems: 'center',
                      fontFamily: "'Sora', sans-serif",
                      fontWeight: 800,
                      color: 'rgba(255,255,255,.9)',
                    }}
                  >
                    {c.ini}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 16 }}>{c.name}</div>
                    <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{c.members} members</div>
                  </div>
                </div>
                <button
                  className={`btn ${c.joined ? 'on' : 'ghost'} sm`}
                  type="button"
                  onClick={() => toggleClubJoin(c.id)}
                  style={{ marginTop: 14, width: '100%' }}
                >
                  {c.joined ? 'Joined' : 'Join club'}
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
