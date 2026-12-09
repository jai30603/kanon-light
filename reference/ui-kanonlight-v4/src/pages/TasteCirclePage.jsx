import React, { useState } from 'react';
import Header from '../components/Header';
import { useApp } from '../context/AppContext';
import { USERS, VERDICT_MAP } from '../data/mockData';

const ORBIT_USERS = ['lin', 'jail', 'aoi', 'mei', 'kai', 'sora', 'yuki', 'ren'];

export default function TasteCirclePage() {
  const { state, setState, navigate, setModal } = useApp();
  const [selectedIdx, setSelectedIdx] = useState(0);

  const members = ORBIT_USERS.map((u) => USERS[u]);
  const sel = members[selectedIdx] || members[0];
  const { appearInCircles, notifyMatches } = state.tasteSettings;

  const toggleSetting = (key) => {
    setState((prev) => ({
      ...prev,
      tasteSettings: {
        ...prev.tasteSettings,
        [key]: !prev.tasteSettings[key],
      },
    }));
  };

  const hotTakes = [
    { id: 'chainsaw-man', title: 'Chainsaw Man', meta: 'Manga · 2018', ini: 'CM', g: 'g3', mine: 'goated', circle: 'once' },
    { id: 'solo-leveling', title: 'Solo Leveling', meta: 'Manhwa · 2018', ini: 'SL', g: 'g1', mine: 'notme', circle: 'solid' },
    { id: 'naruto', title: 'Naruto', meta: 'Anime · 2002', ini: 'NA', g: 'g4', mine: 'master', circle: 'solid' },
  ];

  return (
    <div style={{ width: '100%', background: '#07060D', minHeight: '100vh' }}>
      <Header hud />
      <main>
        <section className="hud">
          <div className="wrap" style={{ paddingTop: 44, paddingBottom: 56, display: 'flex', flexWrap: 'wrap', gap: 40, alignItems: 'center' }}>
            <div style={{ flex: '1 1 440px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div className="eyebrow">Taste Circle</div>
              <h1 className="h hero-title" style={{ fontSize: 56, lineHeight: 1.04, fontWeight: 800 }}>
                Find your people<br />by taste.
              </h1>
              <p className="muted" style={{ margin: 0, fontSize: 17, lineHeight: 1.6, maxWidth: 480 }}>
                Your circle is built from how you rate. The closer someone orbits, the more your verdicts agree.
              </p>
              <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
                <div>
                  <div className="h" style={{ fontSize: 30, color: '#2EF2A8' }}>24</div>
                  <div className="muted" style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase' }}>Matches</div>
                </div>
                <div>
                  <div className="h" style={{ fontSize: 30 }}>118</div>
                  <div className="muted" style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase' }}>Ratings used</div>
                </div>
                <div>
                  <div className="h" style={{ fontSize: 30 }}>2h</div>
                  <div className="muted" style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase' }}>Last updated</div>
                </div>
              </div>

              <div className="glass" style={{ padding: '8px 20px', maxWidth: 460 }}>
                <div className="sw">
                  <span>Appear in other people&apos;s circles</span>
                  <button
                    type="button"
                    className={`tg ${appearInCircles ? 'on' : ''}`}
                    role="switch"
                    aria-checked={appearInCircles}
                    aria-label="Appear in other people's circles"
                    onClick={() => toggleSetting('appearInCircles')}
                  />
                </div>
                <div className="sw">
                  <span>Notify me about strong new matches</span>
                  <button
                    type="button"
                    className={`tg ${notifyMatches ? 'on' : ''}`}
                    role="switch"
                    aria-checked={notifyMatches}
                    aria-label="Match notifications"
                    onClick={() => toggleSetting('notifyMatches')}
                  />
                </div>
              </div>
            </div>

            {/* Interactive Orbit Radar */}
            <div style={{ flex: '1 1 520px', minWidth: 300, maxWidth: 620, margin: '0 auto', width: '100%' }}>
              <div style={{ position: 'relative', width: '100%', aspectRatio: '1' }}>
                <svg viewBox="0 0 100 100" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden="true">
                  <defs>
                    <radialGradient id="core" cx="50%" cy="50%" r="50%">
                      <stop offset="0" stopColor="#2EF2A8" stopOpacity=".5" />
                      <stop offset="1" stopColor="#2EF2A8" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <circle cx="50" cy="50" r="46" fill="url(#core)" opacity=".35" />
                  <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(150,130,255,.4)" strokeWidth=".3" strokeDasharray="1 1.4" />
                  <circle cx="50" cy="50" r="33" fill="none" stroke="rgba(150,130,255,.5)" strokeWidth=".3" strokeDasharray="1 1.4" />
                  <circle cx="50" cy="50" r="22" fill="none" stroke="rgba(46,242,168,.55)" strokeWidth=".35" strokeDasharray="1 1.4" />
                  <line x1="50" y1="4" x2="50" y2="96" stroke="rgba(150,130,255,.18)" strokeWidth=".25" />
                  <line x1="4" y1="50" x2="96" y2="50" stroke="rgba(150,130,255,.18)" strokeWidth=".25" />
                  <line x1="17" y1="17" x2="83" y2="83" stroke="rgba(150,130,255,.12)" strokeWidth=".25" />
                  <line x1="83" y1="17" x2="17" y2="83" stroke="rgba(150,130,255,.12)" strokeWidth=".25" />
                </svg>

                <span className="ring-l" style={{ top: 'calc(28% - 7px)' }}>90%+</span>
                <span className="ring-l" style={{ top: 'calc(17% - 7px)' }}>80%</span>
                <span className="ring-l" style={{ top: 'calc(6% - 7px)' }}>70%</span>

                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: 76,
                    height: 76,
                    borderRadius: '50%',
                    background: 'radial-gradient(circle at 35% 30%, #7CFFD0, #1BB57F)',
                    display: 'grid',
                    placeItems: 'center',
                    color: '#06231A',
                    fontFamily: "'Sora', sans-serif",
                    fontWeight: 800,
                    fontSize: 15,
                    boxShadow: '0 0 50px rgba(46,242,168,.65)',
                  }}
                >
                  YOU
                </div>

                {members.map((m, i) => {
                  const r = Math.min(44, 14 + (100 - m.tasteMatch) * 1.1);
                  const a = (m.ang * Math.PI) / 180;
                  const x = +(50 + r * Math.cos(a)).toFixed(1);
                  const y = +(50 + r * Math.sin(a)).toFixed(1);
                  return (
                    <button
                      key={m.username}
                      type="button"
                      className={`node ${selectedIdx === i ? 'on' : ''}`}
                      style={{ left: `${x}%`, top: `${y}%` }}
                      aria-label={`${m.username}, ${m.tasteMatch} percent match`}
                      aria-pressed={selectedIdx === i}
                      onClick={() => setSelectedIdx(i)}
                    >
                      {m.initial}
                      <span>{m.tasteMatch}%</span>
                    </button>
                  );
                })}
              </div>

              <div className="glass" style={{ marginTop: 20, display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
                <span className="av" style={{ width: 52, height: 52, fontSize: 17, boxShadow: '0 0 0 2px #2EF2A8' }}>
                  {sel.initial}
                </span>
                <div style={{ flex: '1 1 180px', minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 17 }}>{sel.username}</div>
                  <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>
                    {sel.sharedCount} shared titles · agrees on {sel.agreeSummary}
                  </div>
                </div>
                <div className="h" style={{ fontSize: 34, color: '#2EF2A8' }}>{sel.tasteMatch}%</div>
                <div style={{ display: 'flex', gap: 8, width: '100%' }}>
                  <button
                    type="button"
                    className="btn mint sm"
                    style={{ flex: 1 }}
                    onClick={() => navigate('taste-compare', { username: sel.username })}
                  >
                    Compare
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    style={{ flex: 1 }}
                    onClick={() => navigate('kanongram-chats', { chatId: sel.username })}
                  >
                    Message
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Closest Matches + Taste DNA */}
        <section className="wrap" style={{ paddingTop: 44, display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
          <div className="glass" style={{ flex: '2 1 560px', minWidth: 0, padding: '8px 24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 0 4px' }}>
              <h2 className="h" style={{ fontSize: 22 }}>Closest matches</h2>
              <span className="muted" style={{ fontSize: 13 }}>Click to compare</span>
            </div>
            {members.slice(0, 6).map((r, i) => (
              <div
                key={r.username}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '14px 0',
                  borderBottom: i < 5 ? '1px solid rgba(150,130,255,.18)' : 0,
                }}
              >
                <span className="av">{r.initial}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{r.username}</div>
                  <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{r.sharedCount} shared titles</div>
                </div>
                <div className="bar" style={{ maxWidth: 200 }}>
                  <i style={{ width: `${r.tasteMatch}%`, background: 'linear-gradient(90deg, #8A63FF, #2EF2A8)' }} />
                </div>
                <div className="h" style={{ fontSize: 18, width: 56, textAlign: 'right' }}>{r.tasteMatch}%</div>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => navigate('taste-compare', { username: r.username })}
                >
                  Compare
                </button>
              </div>
            ))}
          </div>

          <aside style={{ flex: '1 1 320px', maxWidth: 420, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="glass">
              <div className="eyebrow" style={{ marginBottom: 12 }}>Your taste DNA</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {USERS.jail.dna.map((d) => (
                  <div key={d.g}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6 }}>
                      <span>{d.g}</span>
                      <span className="muted">{d.p}%</span>
                    </div>
                    <div className="bar">
                      <i style={{ width: `${d.p}%`, background: 'linear-gradient(90deg, #8A63FF, #2EF2A8)' }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass">
              <div className="eyebrow" style={{ marginBottom: 10 }}>Group compare</div>
              <p className="muted" style={{ margin: '0 0 14px', fontSize: 14, lineHeight: 1.55 }}>
                See what you and up to four friends all love, and where you split.
              </p>
              <div style={{ display: 'flex', marginBottom: 16 }}>
                <span className="av" style={{ border: '2px solid #0A0814' }}>L</span>
                <span className="av" style={{ marginLeft: -10, border: '2px solid #0A0814' }}>J</span>
                <span className="av" style={{ marginLeft: -10, border: '2px solid #0A0814' }}>A</span>
                <span className="av" style={{ marginLeft: -10, border: '2px dashed #3A3456', background: 'none' }}>+</span>
              </div>
              <button
                type="button"
                className="btn ghost sm"
                style={{ width: '100%' }}
                onClick={() => setModal({ type: 'group-compare' })}
              >
                Start a group
              </button>
            </div>
          </aside>
        </section>

        {/* Hot Takes */}
        <section className="wrap" style={{ paddingTop: 44, paddingBottom: 56 }}>
          <div style={{ marginBottom: 16 }}>
            <div className="eyebrow">Hot takes</div>
            <h2 className="h" style={{ fontSize: 26, marginTop: 6 }}>Where you split from your circle</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
            {hotTakes.map((t) => {
              const a = VERDICT_MAP[t.mine];
              const b = VERDICT_MAP[t.circle];
              return (
                <div
                  key={t.id}
                  className="glass"
                  style={{ padding: 18, cursor: 'pointer' }}
                  onClick={() => navigate('title', { id: t.id })}
                >
                  <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                    <div className={`mini ${t.g}`}>{t.ini}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 16 }}>{t.title}</div>
                      <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{t.meta}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 10, marginTop: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="muted" style={{ fontSize: 12, width: 44 }}>You</span>
                    <span className={`chip ${a.cls}`}><i />{a.name}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 10, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="muted" style={{ fontSize: 12, width: 44 }}>Circle</span>
                    <span className={`chip ${b.cls}`}><i />{b.name}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
