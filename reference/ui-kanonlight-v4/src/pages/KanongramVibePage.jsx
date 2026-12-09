import React, { useState } from 'react';
import Header from '../components/Header';
import KanongramSubnav from '../components/KanongramSubnav';
import { useApp } from '../context/AppContext';

const ACTIONS = ['Watching', 'Reading', 'Rewatching', 'Hyped for'];
const VIBE_TITLES = ['Naruto', 'Frieren', 'Berserk', 'Solo Leveling'];
const MOODS = ['hyped', 'cozy', 'emotional', 'chilling'];
const LOC_LEVELS = [
  ['Off', ''],
  ['Country', 'India'],
  ['Region', 'Maharashtra'],
  ['City', 'Mumbai area'],
];

const PLACES = [
  {
    city: 'Mumbai area',
    n: 38,
    rows: [
      ['J', 'Watching Naruto', 'hyped'],
      ['R', 'Reading Berserk', 'emotional'],
      ['S', 'Watching Frieren', 'cozy'],
    ],
  },
  {
    city: 'Tokyo area',
    n: 61,
    rows: [
      ['K', 'Rewatching Monster', 'chilling'],
      ['Y', 'Watching Dungeon Meshi', 'cozy'],
      ['H', 'Reading Pluto', 'hyped'],
    ],
  },
  {
    city: 'São Paulo area',
    n: 27,
    rows: [
      ['L', 'Watching Vinland Saga', 'emotional'],
      ['M', 'Hyped for Chainsaw Man', 'hyped'],
      ['T', 'Reading Solo Leveling', 'chilling'],
    ],
  },
  {
    city: 'London area',
    n: 24,
    rows: [
      ['A', 'Watching Frieren', 'cozy'],
      ['D', 'Reading Tower of God', 'hyped'],
      ['E', 'Watching Naruto', 'chilling'],
    ],
  },
];

export default function KanongramVibePage() {
  const { state, setState, showToast } = useApp();
  const [act, setAct] = useState(state.vibe.action);
  const [titleIdx, setTitleIdx] = useState(state.vibe.titleIndex);
  const [customTitle, setCustomTitle] = useState(state.vibe.customTitle);
  const [mood, setMood] = useState(state.vibe.mood);
  const [loc, setLoc] = useState(state.vibe.locationLevel);

  const activeTitle = customTitle.trim() || VIBE_TITLES[titleIdx];
  const place = LOC_LEVELS[loc][1];
  const previewMain = `${ACTIONS[act]} ${activeTitle}`;
  const previewSub = `${place ? `${place} · ` : 'Location hidden · '}${MOODS[mood]} mood`;

  return (
    <div style={{ width: '100%', background: '#0B0A12', minHeight: '100vh' }}>
      <Header />
      <main className="wrap" style={{ paddingTop: 28, paddingBottom: 56 }}>
        <KanongramSubnav />

        <div style={{ marginBottom: 28 }}>
          <h1 className="h" style={{ fontSize: 44, fontWeight: 800 }}>What&apos;s your vibe right now?</h1>
          <p className="muted" style={{ margin: '10px 0 0', fontSize: 17, maxWidth: 640, lineHeight: 1.5 }}>
            Share what you&apos;re into this moment, and see what others around the world are watching. Location is optional and always approximate.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
          <section className="panel" style={{ flex: '2 1 620px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div>
              <span className="muted" style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, display: 'block' }}>I am</span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} role="group" aria-label="Activity">
                {ACTIONS.map((lbl, i) => (
                  <button
                    key={lbl}
                    type="button"
                    className={`pill ${act === i ? 'on' : ''}`}
                    aria-pressed={act === i}
                    onClick={() => setAct(i)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="muted" style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, display: 'block' }}>Title</span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} role="group" aria-label="Title">
                {VIBE_TITLES.map((lbl, i) => (
                  <button
                    key={lbl}
                    type="button"
                    className={`pill ${!customTitle.trim() && titleIdx === i ? 'on' : ''}`}
                    onClick={() => {
                      setTitleIdx(i);
                      setCustomTitle('');
                    }}
                  >
                    {lbl}
                  </button>
                ))}
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '0 16px',
                    borderRadius: 999,
                    background: '#191626',
                    border: '1px solid #2D2842',
                    minHeight: 44,
                  }}
                >
                  <input
                    aria-label="Search another title"
                    placeholder="Type another title"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    style={{ background: 'none', border: 0, color: '#F2F2F3', fontSize: 14, outline: 'none' }}
                  />
                </label>
              </div>
            </div>

            <div>
              <span className="muted" style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, display: 'block' }}>Mood</span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} role="group" aria-label="Mood">
                {MOODS.map((lbl, i) => (
                  <button
                    key={lbl}
                    type="button"
                    className={`pill ${mood === i ? 'on' : ''}`}
                    onClick={() => setMood(i)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="muted" style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, display: 'block' }}>
                Show my location as
              </span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} role="group" aria-label="Location level">
                {LOC_LEVELS.map(([lbl], i) => (
                  <button
                    key={lbl}
                    type="button"
                    className={`pill ${loc === i ? 'on' : ''}`}
                    onClick={() => setLoc(i)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="muted" style={{ fontSize: 13, marginTop: 10 }}>
                Default is Off. You choose how much to share, and can change it any time.
              </div>
            </div>

            <div style={{ borderTop: '1px solid #2D2842', paddingTop: 20 }}>
              <span className="muted" style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, display: 'block' }}>
                This is what others will see
              </span>
              <div
                className="cc"
                style={{ padding: 16, background: 'linear-gradient(110deg, rgba(46,242,168,.1), rgba(150,110,255,.12))' }}
              >
                <span className="av">{state.user.initial}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 16 }}>{previewMain}</div>
                  <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{previewSub}</div>
                </div>
                <span className="chip mint-chip">Expires in 6 hours</span>
              </div>
              <div style={{ display: 'flex', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
                <button
                  className="btn mint"
                  type="button"
                  onClick={() => {
                    setState((prev) => ({
                      ...prev,
                      vibe: { action: act, titleIndex: titleIdx, customTitle, mood, locationLevel: loc, active: true },
                    }));
                    showToast(`Shared vibe: ${previewMain}`);
                  }}
                >
                  Share my vibe
                </button>
                <button
                  className="btn ghost"
                  type="button"
                  onClick={() => {
                    setCustomTitle('');
                    setLoc(0);
                    showToast('Vibe cleared');
                  }}
                >
                  Clear vibe
                </button>
              </div>
            </div>
          </section>

          <aside style={{ flex: '1 1 320px', maxWidth: 400, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="panel" style={{ borderColor: '#4B4272' }}>
              <h2 className="h" style={{ fontSize: 18, marginBottom: 14 }}>How your location is handled</h2>
              <ul style={{ margin: 0, padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14, lineHeight: 1.5, color: '#DAD8E6' }}>
                <li>Off by default. Nothing is shown unless you turn it on.</li>
                <li>We never show or store an exact position, only the area you choose.</li>
                <li>A city only appears when enough people there share, otherwise it rolls up to the region.</li>
                <li>Vibes expire on their own and you can clear yours any time.</li>
              </ul>
            </div>

            <div className="panel">
              <h2 className="h" style={{ fontSize: 18, marginBottom: 6 }}>Vibes near you</h2>
              <div className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>
                {loc >= 2
                  ? `Showing ${LOC_LEVELS[loc][1]}: 38 people sharing nearby.`
                  : 'Turn on at least region sharing to see what people near you are into.'}
              </div>
            </div>

            <div className="panel">
              <h2 className="h" style={{ fontSize: 18, marginBottom: 12 }}>Watching right now</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="cc">
                  <div className="mini g1">NA</div>
                  <div style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>
                    Naruto
                    <div className="muted" style={{ fontWeight: 400, fontSize: 12 }}>214 people</div>
                  </div>
                </div>
                <div className="cc">
                  <div className="mini g2">FR</div>
                  <div style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>
                    Frieren
                    <div className="muted" style={{ fontWeight: 400, fontSize: 12 }}>188 people</div>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>

        <section style={{ paddingTop: 44 }}>
          <h2 className="h" style={{ fontSize: 26, marginBottom: 6 }}>Around the world</h2>
          <div className="muted" style={{ fontSize: 14, marginBottom: 18 }}>Approximate areas only.</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
            {PLACES.map((p) => (
              <div key={p.city} className="panel" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                  <div className="h" style={{ fontSize: 18 }}>{p.city}</div>
                  <span className="muted" style={{ fontSize: 13 }}>{p.n} sharing</span>
                </div>
                {p.rows.map(([av, txt, m], i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 0',
                      borderBottom: i < 2 ? '1px solid #221E33' : 0,
                      fontSize: 14,
                    }}
                  >
                    <span className="av" style={{ width: 34, height: 34, fontSize: 12 }}>{av}</span>
                    <span style={{ flex: 1 }}>{txt}</span>
                    <span className="chip t-none">{m}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
