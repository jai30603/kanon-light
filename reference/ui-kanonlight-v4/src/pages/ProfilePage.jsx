import React, { useState } from 'react';
import Header from '../components/Header';
import PosterCard from '../components/PosterCard';
import { useApp } from '../context/AppContext';
import { TITLES, USERS, VERDICT_MAP, ACADEMY_EXAMS } from '../data/mockData';

const PROFILE_TABS = ['Overview', 'Library', 'Reviews', 'Collections', 'Taste', 'Badges', 'Academy'];

export default function ProfilePage() {
  const { state, route, navigate, toggleFollowUser, logoutUser, showToast } = useApp();
  const [tab, setTab] = useState('Overview');

  const uname = route.params?.username || state.user.username || 'lin';
  const isMe = uname === state.user.username;
  const profile = isMe
    ? {
        ...USERS.jail,
        username: state.user.username,
        initial: state.user.initial,
        bio: state.user.bio,
        joined: state.user.joined,
        tasteCardTitle: state.user.tasteCardTitle,
      }
    : USERS[uname] || USERS.lin;

  const isFollowing = state.followedUsers.includes(profile.username);
  const picks = ['frieren', 'vinland-saga', 'monster', 'mushishi', 'pluto']
    .map((id) => TITLES.find((t) => t.id === id))
    .filter(Boolean);

  const userReviews = state.reviews.filter((r) => r.username === profile.username);
  const userCollections = state.collections.filter((c) => c.by === profile.username);

  return (
    <div style={{ width: '100%', background: '#0B0A12', minHeight: '100vh' }}>
      <Header />
      <main>
        <section
          style={{
            height: 200,
            background:
              'radial-gradient(700px 260px at 80% 0%, rgba(46,242,168,.25), transparent 60%), radial-gradient(700px 300px at 15% 100%, rgba(150,110,255,.45), transparent 60%), linear-gradient(120deg, #2A1F5C, #0F0D1A)',
          }}
        />
        <div className="wrap" style={{ marginTop: -64 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-end' }}>
            <div
              className="g1"
              style={{
                width: 140,
                height: 140,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                fontFamily: "'Sora', sans-serif",
                fontWeight: 800,
                fontSize: 52,
                color: 'rgba(255,255,255,.92)',
                boxShadow: '0 0 0 6px #0B0A12, 0 0 40px rgba(150,110,255,.5)',
              }}
            >
              {profile.initial}
            </div>

            <div style={{ flex: '1 1 360px', minWidth: 0, paddingBottom: 6 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <h1 className="h" style={{ fontSize: 36, fontWeight: 800 }}>{profile.username}</h1>
                {profile.founding && (
                  <span className="chip t-goated"><i />Founding member</span>
                )}
                <span className="chip t-none">Public profile</span>
              </div>
              <div className="muted" style={{ fontSize: 15, marginTop: 4 }}>
                @{profile.username} · Joined {profile.joined}
              </div>
              <p style={{ margin: '12px 0 0', fontSize: 16, lineHeight: 1.55, maxWidth: 560, color: '#DAD8E6' }}>
                {profile.bio}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingBottom: 6 }}>
              {isMe ? (
                <button type="button" className="btn ghost" onClick={logoutUser}>
                  Log out
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className={`btn ${isFollowing ? 'on' : 'mint'}`}
                    onClick={() => toggleFollowUser(profile.username)}
                  >
                    {isFollowing ? 'Following' : 'Follow'}
                  </button>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => navigate('kanongram-chats', { chatId: profile.username })}
                  >
                    Message
                  </button>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => navigate('taste-compare', { username: profile.username })}
                    style={{ borderColor: 'rgba(46,242,168,.5)', color: '#2EF2A8' }}
                  >
                    {profile.tasteMatch}% taste match
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Stats Bar */}
          <div
            style={{
              display: 'flex',
              gap: 36,
              flexWrap: 'wrap',
              marginTop: 28,
              padding: '20px 0',
              borderTop: '1px solid #221E33',
              borderBottom: '1px solid #221E33',
            }}
          >
            <div>
              <div className="h" style={{ fontWeight: 700, fontSize: 24 }}>
                {isMe ? Object.keys(state.verdicts).length : profile.stats.verdicts}
              </div>
              <div className="muted" style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', marginTop: 2 }}>
                Verdicts
              </div>
            </div>
            <div>
              <div className="h" style={{ fontWeight: 700, fontSize: 24 }}>{userReviews.length || profile.stats.reviews}</div>
              <div className="muted" style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', marginTop: 2 }}>
                Reviews
              </div>
            </div>
            <div>
              <div className="h" style={{ fontWeight: 700, fontSize: 24 }}>{userCollections.length || profile.stats.collections}</div>
              <div className="muted" style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', marginTop: 2 }}>
                Collections
              </div>
            </div>
            <div>
              <div className="h" style={{ fontWeight: 700, fontSize: 24 }}>{profile.stats.followers}</div>
              <div className="muted" style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', marginTop: 2 }}>
                Followers
              </div>
            </div>
            <div>
              <div className="h" style={{ fontWeight: 700, fontSize: 24 }}>{profile.stats.following}</div>
              <div className="muted" style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', marginTop: 2 }}>
                Following
              </div>
            </div>
          </div>

          <nav className="sub" aria-label="Profile sections" style={{ marginTop: 16 }}>
            {PROFILE_TABS.map((t) => (
              <button
                key={t}
                type="button"
                className={tab === t ? 'on' : ''}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </nav>

          {/* Body */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start', paddingTop: 24, paddingBottom: 56 }}>
            <section style={{ flex: '2 1 600px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 24 }}>
              {(tab === 'Overview' || tab === 'Library') && (
                <div className="panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <h2 className="h" style={{ fontSize: 20 }}>{tab === 'Library' ? 'Rated titles' : 'Top picks'}</h2>
                    <button
                      type="button"
                      className="muted"
                      onClick={() => navigate('library')}
                      style={{ background: 'none', border: 0, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                    >
                      See library
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 14 }}>
                    {picks.map((p) => (
                      <PosterCard key={p.id} item={p} compact fluid />
                    ))}
                  </div>
                </div>
              )}

              {(tab === 'Overview' || tab === 'Taste') && (
                <div className="panel">
                  <h2 className="h" style={{ fontSize: 20, marginBottom: 6 }}>Verdict breakdown</h2>
                  <div className="muted" style={{ fontSize: 13, marginBottom: 16 }}>
                    {profile.stats.verdicts} verdicts
                  </div>
                  <div style={{ display: 'flex', height: 16, borderRadius: 8, overflow: 'hidden', gap: 2 }}>
                    <i style={{ width: '9.4%', background: '#FFD166' }} />
                    <i style={{ width: '29.7%', background: '#B7A2FF' }} />
                    <i style={{ width: '32%', background: '#6DB9FF' }} />
                    <i style={{ width: '17.2%', background: '#A9B2C2' }} />
                    <i style={{ width: '7%', background: '#F1965C' }} />
                    <i style={{ width: '4.7%', background: '#E5565B' }} />
                  </div>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 14, fontSize: 13 }} className="muted">
                    <span>GOATED 12</span>
                    <span>Masterpiece 38</span>
                    <span>Solid 41</span>
                    <span>One-time watch 22</span>
                    <span>Not for me 9</span>
                    <span>Skip 6</span>
                  </div>
                </div>
              )}

              {(tab === 'Overview' || tab === 'Reviews') && (
                <div className="panel" style={{ padding: '8px 22px' }}>
                  <h2 className="h" style={{ fontSize: 20, padding: '14px 0 6px' }}>
                    {tab === 'Reviews' ? 'Reviews' : 'Recent activity'}
                  </h2>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', padding: '14px 0', borderBottom: '1px solid #221E33', fontSize: 14 }}>
                    <span className="chip t-master"><i />Masterpiece</span>
                    <span>Gave a verdict on <b>Vinland Saga</b> <span className="muted">· 2h</span></span>
                  </div>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', padding: '14px 0', borderBottom: '1px solid #221E33', fontSize: 14 }}>
                    <span className="chip t-none">Review</span>
                    <span>Wrote a review of <b>Monster</b> <span className="muted">· 1d</span></span>
                  </div>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', padding: '14px 0', borderBottom: '1px solid #221E33', fontSize: 14 }}>
                    <span className="chip t-none">Collection</span>
                    <span>Updated <b>Slow burns worth the wait</b> <span className="muted">· 3d</span></span>
                  </div>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', padding: '14px 0', fontSize: 14 }}>
                    <span className="chip mint-chip">Badge</span>
                    <span>Earned the <b>Critic</b> badge <span className="muted">· 1w</span></span>
                  </div>
                </div>
              )}

              {tab === 'Collections' && (
                <div className="panel">
                  <h2 className="h" style={{ fontSize: 20, marginBottom: 14 }}>Collections by {profile.username}</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {(userCollections.length ? userCollections : state.collections.slice(0, 2)).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className="cc"
                        style={{ border: 0, color: 'inherit', cursor: 'pointer', textAlign: 'left' }}
                        onClick={() => navigate('collection', { id: c.id })}
                      >
                        <span className={c.tiles[0]} style={{ width: 44, height: 44, borderRadius: 10 }} />
                        <span style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600 }}>{c.title}</div>
                          <div className="muted" style={{ fontSize: 12 }}>{c.items.length} titles · {c.likes} likes</div>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'Badges' && (
                <div className="panel">
                  <h2 className="h" style={{ fontSize: 20, marginBottom: 14 }}>Badges</h2>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <div style={{ flex: 1, borderRadius: 16, padding: '20px 12px', textAlign: 'center', background: 'rgba(255,209,102,.1)', border: '1px solid rgba(255,209,102,.35)' }}>
                      <div className="h" style={{ fontSize: 26, color: '#FFD166' }}>F</div>
                      <div style={{ fontSize: 13, fontWeight: 600, marginTop: 6 }}>Founding</div>
                    </div>
                    <div style={{ flex: 1, borderRadius: 16, padding: '20px 12px', textAlign: 'center', background: 'rgba(160,130,255,.12)', border: '1px solid rgba(190,170,255,.35)' }}>
                      <div className="h" style={{ fontSize: 26, color: '#C9B8FF' }}>10</div>
                      <div style={{ fontSize: 13, fontWeight: 600, marginTop: 6 }}>Critic</div>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'Academy' && (
                <div className="panel">
                  <h2 className="h" style={{ fontSize: 20, marginBottom: 12 }}>Academy certificates</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {ACADEMY_EXAMS.filter((e) => state.certificates.includes(e.id)).map((ex) => (
                      <div key={ex.id} className="cc">
                        <span className="chip mint-chip">Passed</span>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600 }}>{ex.title}</div>
                          <div className="muted" style={{ fontSize: 12 }}>{ex.badge}</div>
                        </div>
                        <button type="button" className="btn ghost sm" onClick={() => navigate('academy')}>
                          View
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Right Sidebar */}
            <aside style={{ flex: '1 1 320px', maxWidth: 400, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
                <div
                  style={{
                    padding: 22,
                    background:
                      'radial-gradient(400px 220px at 80% 0%, rgba(46,242,168,.25), transparent 60%), radial-gradient(400px 260px at 0% 100%, rgba(150,110,255,.45), transparent 60%), #15112A',
                  }}
                >
                  <div className="eyebrow" style={{ color: '#2EF2A8' }}>Taste Card</div>
                  <div className="h" style={{ fontSize: 26, margin: '10px 0 4px' }}>{profile.tasteCardTitle}</div>
                  <div style={{ fontSize: 13, color: '#DAD8E6' }}>Fantasy 82% · Drama 71% · Thriller 58%</div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 16 }}>
                    <span className="chip t-goated"><i />Founding</span>
                    <span className="chip t-master"><i />Critic</span>
                  </div>
                </div>
                <div style={{ padding: '14px 22px', display: 'flex', gap: 10 }}>
                  <button type="button" className="btn ghost sm" style={{ flex: 1 }} onClick={() => navigate('taste')}>
                    View card
                  </button>
                  <button type="button" className="btn ghost sm" style={{ flex: 1 }} onClick={() => showToast('Taste Card link copied')}>
                    Share
                  </button>
                </div>
              </div>

              <div className="panel">
                <h2 className="h" style={{ fontSize: 18, marginBottom: 14 }}>Featured badges</h2>
                <div style={{ display: 'flex', gap: 10 }}>
                  <div style={{ flex: 1, borderRadius: 16, padding: '16px 8px', textAlign: 'center', background: 'rgba(255,209,102,.1)', border: '1px solid rgba(255,209,102,.35)' }}>
                    <div className="h" style={{ fontSize: 22, color: '#FFD166' }}>F</div>
                    <div style={{ fontSize: 12, fontWeight: 600, marginTop: 6 }}>Founding</div>
                  </div>
                  <div style={{ flex: 1, borderRadius: 16, padding: '16px 8px', textAlign: 'center', background: 'rgba(160,130,255,.12)', border: '1px solid rgba(190,170,255,.35)' }}>
                    <div className="h" style={{ fontSize: 22, color: '#C9B8FF' }}>10</div>
                    <div style={{ fontSize: 12, fontWeight: 600, marginTop: 6 }}>Critic</div>
                  </div>
                  <div style={{ flex: 1, borderRadius: 16, padding: '16px 8px', textAlign: 'center', border: '1px dashed #3A3456' }}>
                    <div className="h" style={{ fontSize: 22, color: '#6F6A88' }}>?</div>
                    <div style={{ fontSize: 12, fontWeight: 600, marginTop: 6 }} className="muted">Empty</div>
                  </div>
                </div>
              </div>

              <div className="panel">
                <h2 className="h" style={{ fontSize: 18, marginBottom: 12 }}>Right now</h2>
                <div
                  style={{
                    display: 'flex',
                    gap: 12,
                    alignItems: 'center',
                    padding: 12,
                    borderRadius: 14,
                    background: 'linear-gradient(110deg, rgba(46,242,168,.1), rgba(150,110,255,.12))',
                    cursor: 'pointer',
                  }}
                  onClick={() => navigate('title', { id: 'frieren' })}
                >
                  <div className="g2" style={{ width: 40, height: 58, borderRadius: 8, display: 'grid', placeItems: 'center', fontFamily: "'Sora', sans-serif", fontWeight: 800, fontSize: 13 }}>
                    FR
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>Watching Frieren</div>
                    <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>Pune area · cozy mood</div>
                  </div>
                </div>
              </div>

              <div className="panel">
                <h2 className="h" style={{ fontSize: 18, marginBottom: 12 }}>Collections</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {(userCollections.length ? userCollections : state.collections.slice(0, 2)).map((c) => (
                    <a
                      key={c.id}
                      href={`#collection-${c.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('collection', { id: c.id });
                      }}
                      style={{ display: 'flex', gap: 12, alignItems: 'center', padding: 10, borderRadius: 14, background: '#191626' }}
                    >
                      <span className={c.tiles[0]} style={{ width: 44, height: 44, borderRadius: 10 }} />
                      <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>
                        {c.title}
                        <br />
                        <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>{c.items.length} titles</span>
                      </span>
                    </a>
                  ))}
                </div>
              </div>

              <div className="panel">
                <h2 className="h" style={{ fontSize: 18, marginBottom: 8 }}>Academy</h2>
                <div className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>
                  {state.certificates.length} certificate earned. Certificates are shown only to you.
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}
