import React from 'react';
import Header from '../components/Header';
import { useApp } from '../context/AppContext';
import { USERS, VERDICT_MAP } from '../data/mockData';

export default function TasteComparePage() {
  const { state, route, navigate, setModal } = useApp();
  const targetName = route.params?.username || 'lin';
  const target = USERS[targetName] || USERS.lin;

  const agree = [
    { id: 'vinland-saga', title: 'Vinland Saga', ini: 'VS', g: 'g5', k: 'master' },
    { id: 'monster', title: 'Monster', ini: 'MO', g: 'g3', k: 'master' },
    { id: 'frieren', title: 'Frieren', ini: 'FR', g: 'g2', k: 'goated' },
    { id: 'mushishi', title: 'Mushishi', ini: 'MU', g: 'g4', k: 'solid' },
  ];

  const split = [
    { id: 'chainsaw-man', title: 'Chainsaw Man', ini: 'CM', g: 'g3', k1: 'goated', k2: 'once' },
    { id: 'solo-leveling', title: 'Solo Leveling', ini: 'SL', g: 'g1', k1: 'notme', k2: 'solid' },
  ];

  const tryNext = [
    { id: 'pluto', title: 'Pluto', meta: 'Manga · 2003', ini: 'PU', g: 'g3', k: 'master' },
    { id: 'planetes', title: 'Planetes', meta: 'Manga · 1999', ini: 'PL', g: 'g1', k: 'solid' },
    { id: 'tower-of-god', title: 'Tower of God', meta: 'Manhwa · 2010', ini: 'TG', g: 'g6', k: 'solid' },
  ];

  const genres = [
    { n: 'Fantasy', a: 82, b: 76 },
    { n: 'Drama', a: 71, b: 80 },
    { n: 'Thriller', a: 58, b: 52 },
    { n: 'Slice of life', a: 44, b: 63 },
  ];

  const circumference = 282.7;
  const dash = ((target.tasteMatch / 100) * circumference).toFixed(1);

  return (
    <div style={{ width: '100%', background: '#07060D', minHeight: '100vh' }}>
      <Header hud />
      <main>
        <section className="hud">
          <div className="wrap" style={{ paddingTop: 36, paddingBottom: 52 }}>
            <button
              type="button"
              className="muted"
              onClick={() => navigate('taste')}
              style={{ background: 'none', border: 0, fontSize: 14, cursor: 'pointer', padding: 0 }}
            >
              ← Back to Taste Circle
            </button>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 32, alignItems: 'center', justifyContent: 'center', marginTop: 20 }}>
              <div style={{ textAlign: 'center' }}>
                <span
                  className="av"
                  style={{
                    width: 88,
                    height: 88,
                    fontSize: 28,
                    margin: '0 auto',
                    boxShadow: '0 0 0 3px #2EF2A8, 0 0 30px rgba(46,242,168,.5)',
                  }}
                >
                  {state.user.initial}
                </span>
                <div style={{ fontWeight: 600, marginTop: 12 }}>You</div>
              </div>

              <div style={{ position: 'relative', width: 260, height: 260 }}>
                <svg viewBox="0 0 100 100" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', transform: 'rotate(-90deg)' }} aria-hidden="true">
                  <defs>
                    <linearGradient id="rg" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#8A63FF" />
                      <stop offset="1" stopColor="#2EF2A8" />
                    </linearGradient>
                  </defs>
                  <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(150,130,255,.2)" strokeWidth="3" />
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="none"
                    stroke="url(#rg)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={`${dash} ${circumference}`}
                  />
                  <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(150,130,255,.3)" strokeWidth=".3" strokeDasharray="1 1.4" />
                </svg>
                <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
                  <div>
                    <div className="h" style={{ fontSize: 64, fontWeight: 800 }}>{target.tasteMatch}%</div>
                    <div className="eyebrow">Taste match</div>
                  </div>
                </div>
              </div>

              <div style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => navigate('profile', { username: target.username })}>
                <span
                  className="av"
                  style={{
                    width: 88,
                    height: 88,
                    fontSize: 28,
                    margin: '0 auto',
                    boxShadow: '0 0 0 3px #8A63FF, 0 0 30px rgba(138,99,255,.5)',
                  }}
                >
                  {target.initial}
                </span>
                <div style={{ fontWeight: 600, marginTop: 12 }}>{target.username}</div>
              </div>
            </div>

            <p style={{ textAlign: 'center', margin: '28px auto 0', fontSize: 18, maxWidth: 520, lineHeight: 1.5 }}>
              You agree on <b>{target.agreeCount} of {target.sharedCount}</b> shared titles. Strongest overlap: slow, character-driven stories.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 20, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn mint"
                onClick={() => navigate('kanongram-chats', { chatId: target.username })}
              >
                Message {target.username}
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => setModal({ type: 'group-compare' })}
              >
                Add to a group compare
              </button>
            </div>
          </div>
        </section>

        <section className="wrap" style={{ paddingTop: 40, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 22, alignItems: 'start' }}>
          <div className="glass">
            <div className="eyebrow" style={{ marginBottom: 4 }}>You agree</div>
            <div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>Same verdict from both of you</div>
            {agree.map((t, i) => {
              const tier = VERDICT_MAP[t.k];
              return (
                <div
                  key={t.id}
                  onClick={() => navigate('title', { id: t.id })}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '12px 0',
                    borderBottom: i < agree.length - 1 ? '1px solid rgba(150,130,255,.18)' : 0,
                    cursor: 'pointer',
                  }}
                >
                  <div className={`mini ${t.g}`} style={{ width: 40, height: 58, fontSize: 13 }}>{t.ini}</div>
                  <div style={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: 15 }}>{t.title}</div>
                  <span className={`chip ${tier.cls}`}><i />{tier.name}</span>
                </div>
              );
            })}
          </div>

          <div className="glass">
            <div className="eyebrow" style={{ marginBottom: 4, color: '#F5AA74' }}>You split</div>
            <div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>Where your verdicts differ</div>
            {split.map((t, i) => {
              const t1 = VERDICT_MAP[t.k1];
              const t2 = VERDICT_MAP[t.k2];
              return (
                <div
                  key={t.id}
                  onClick={() => navigate('title', { id: t.id })}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '12px 0',
                    flexWrap: 'wrap',
                    borderBottom: i < split.length - 1 ? '1px solid rgba(150,130,255,.18)' : 0,
                    cursor: 'pointer',
                  }}
                >
                  <div className={`mini ${t.g}`} style={{ width: 40, height: 58, fontSize: 13 }}>{t.ini}</div>
                  <div style={{ flex: 1, minWidth: 140, fontWeight: 600, fontSize: 15 }}>{t.title}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                    <span className={`chip ${t1.cls}`}><i />You: {t1.name}</span>
                    <span className={`chip ${t2.cls}`}><i />{target.username}: {t2.name}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="glass">
            <div className="eyebrow" style={{ marginBottom: 4 }}>Try next</div>
            <div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>{target.username} rated these highly and you haven&apos;t yet</div>
            {tryNext.map((t, i) => {
              const tier = VERDICT_MAP[t.k];
              return (
                <div
                  key={t.id}
                  onClick={() => navigate('title', { id: t.id })}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '12px 0',
                    borderBottom: i < tryNext.length - 1 ? '1px solid rgba(150,130,255,.18)' : 0,
                    cursor: 'pointer',
                  }}
                >
                  <div className={`mini ${t.g}`} style={{ width: 40, height: 58, fontSize: 13 }}>{t.ini}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{t.title}</div>
                    <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{t.meta}</div>
                  </div>
                  <span className={`chip ${tier.cls}`}><i />{target.username}: {tier.name}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="wrap" style={{ paddingTop: 28, paddingBottom: 56 }}>
          <div className="glass">
            <div className="eyebrow" style={{ marginBottom: 16 }}>Genre overlap</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px 40px' }}>
              {genres.map((g) => (
                <div key={g.n}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 8 }}>
                    <span>{g.n}</span>
                    <span className="muted">You {g.a}% · {target.username} {g.b}%</span>
                  </div>
                  <div className="bar" style={{ marginBottom: 5 }}>
                    <i style={{ width: `${g.a}%`, background: '#2EF2A8' }} />
                  </div>
                  <div className="bar">
                    <i style={{ width: `${g.b}%`, background: '#8A63FF' }} />
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 18, marginTop: 20, fontSize: 12 }} className="muted">
              <span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: '#2EF2A8', marginRight: 6 }} />You</span>
              <span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: '#8A63FF', marginRight: 6 }} />{target.username}</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
