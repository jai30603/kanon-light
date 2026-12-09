import React, { useState } from 'react';
import Header from '../components/Header';
import KanongramSubnav from '../components/KanongramSubnav';
import { useApp } from '../context/AppContext';

const MORE_VERSUS = [
  { ga: 'g1', gb: 'g3', a: 'Attack on Titan', b: 'Vinland Saga', pa: 58, pb: 42, votes: '3.2k', end: 'in 1 day' },
  { ga: 'g2', gb: 'g4', a: 'Solo Leveling', b: 'Tower of God', pa: 47, pb: 53, votes: '2.7k', end: 'in 3 days' },
  { ga: 'g5', gb: 'g6', a: 'Berserk', b: 'Monster', pa: 51, pb: 49, votes: '1.9k', end: 'in 5 days' },
  { ga: 'g3', gb: 'g2', a: 'Frieren', b: 'Dungeon Meshi', pa: 62, pb: 38, votes: '1.5k', end: 'in 6 days' },
];

export default function KanongramArenaPage() {
  const { state, setState, setModal } = useApp();
  const vote = state.arena.featuredVote;
  const poll = state.arena.pollVote;

  const baseA = 2140;
  const baseB = 1960;
  const a = baseA + (vote === 'a' ? 1 : 0);
  const b = baseB + (vote === 'b' ? 1 : 0);
  const total = a + b;
  const pa = Math.round((a / total) * 100);
  const pb = 100 - pa;

  const pollLabels = ['Masterpiece', 'Solid', 'One-time watch', 'Not for me'];
  const pollBase = [34, 41, 20, 5];

  const [customPollVotes, setCustomPollVotes] = useState({});

  const toggleFeatured = (side) => {
    setState((prev) => ({
      ...prev,
      arena: { ...prev.arena, featuredVote: prev.arena.featuredVote === side ? null : side },
    }));
  };

  const setPollVote = (idx) => {
    setState((prev) => ({
      ...prev,
      arena: { ...prev.arena, pollVote: idx },
    }));
  };

  return (
    <div style={{ width: '100%', background: '#0B0A12', minHeight: '100vh' }}>
      <Header />
      <main className="wrap" style={{ paddingTop: 28, paddingBottom: 56 }}>
        <KanongramSubnav />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 28 }}>
          <div>
            <h1 className="h" style={{ fontSize: 44, fontWeight: 800 }}>Arena</h1>
            <p className="muted" style={{ margin: '10px 0 0', fontSize: 17, maxWidth: 560, lineHeight: 1.5 }}>
              Pick a side in a versus, or vote in a community poll.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn ghost" onClick={() => setModal({ type: 'start-poll' })}>
              Start a poll
            </button>
            <button type="button" className="btn mint" onClick={() => setModal({ type: 'start-versus' })}>
              Start a versus
            </button>
          </div>
        </div>

        {/* Featured Versus */}
        <section
          className="panel"
          style={{
            padding: 32,
            background: 'radial-gradient(900px 360px at 50% 0%, rgba(150,110,255,.28), transparent 65%), #12101C',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
            <span className="chip mint-chip">Featured versus</span>
            <span className="muted" style={{ fontSize: 14 }}>Ends in 2d 4h · 128 comments</span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, justifyContent: 'center', alignItems: 'center' }}>
            <div style={{ flex: '1 1 240px', maxWidth: 300, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="poster g1" style={{ borderRadius: 18 }}>
                <div className="ini" style={{ fontSize: 64 }}>NA</div>
                <div className="scrim" />
                <span className="chip t-solid v"><i />Solid</span>
              </div>
              <div>
                <div className="h" style={{ fontSize: 22 }}>Naruto</div>
                <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>Anime · 2002</div>
              </div>
              <button
                type="button"
                className={`btn ${vote === 'a' ? 'on' : 'mint'}`}
                aria-pressed={vote === 'a'}
                onClick={() => toggleFeatured('a')}
              >
                {vote === 'a' ? 'Voted for Naruto' : 'Vote Naruto'}
              </button>
            </div>

            <div className="h" style={{ fontSize: 44, color: '#2EF2A8', fontWeight: 800 }}>VS</div>

            <div style={{ flex: '1 1 240px', maxWidth: 300, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="poster g5" style={{ borderRadius: 18 }}>
                <div className="ini" style={{ fontSize: 64 }}>BL</div>
                <div className="scrim" />
                <span className="chip t-solid v"><i />Solid</span>
              </div>
              <div>
                <div className="h" style={{ fontSize: 22 }}>Bleach</div>
                <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>Anime · 2004</div>
              </div>
              <button
                type="button"
                className={`btn ${vote === 'b' ? 'on' : 'mint'}`}
                aria-pressed={vote === 'b'}
                onClick={() => toggleFeatured('b')}
              >
                {vote === 'b' ? 'Voted for Bleach' : 'Vote Bleach'}
              </button>
            </div>
          </div>

          <div style={{ maxWidth: 700, margin: '28px auto 0' }}>
            {vote !== null ? (
              <>
                <div style={{ display: 'flex', height: 16, borderRadius: 8, overflow: 'hidden', gap: 3 }}>
                  <i style={{ width: `${pa}%`, background: '#B7A2FF' }} />
                  <i style={{ width: `${pb}%`, background: '#6DB9FF' }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 15, fontWeight: 600 }}>
                  <span>Naruto {pa}%</span>
                  <span>Bleach {pb}%</span>
                </div>
                <div className="muted" style={{ textAlign: 'center', fontSize: 13, marginTop: 8 }}>
                  {total.toLocaleString('en-US')} votes · You voted {vote === 'a' ? 'Naruto' : 'Bleach'}
                </div>
              </>
            ) : (
              <div className="muted" style={{ textAlign: 'center', fontSize: 14 }}>
                Vote to see the split. Results stay hidden until you pick, so they don&apos;t sway you.
              </div>
            )}
          </div>
        </section>

        {/* More versus */}
        <section style={{ paddingTop: 40 }}>
          <h2 className="h" style={{ fontSize: 24, marginBottom: 16 }}>More versus</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
            {[...state.arena.customVersus, ...MORE_VERSUS].map((v, i) => (
              <div key={v.id || i} className="panel" style={{ padding: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className={v.ga} style={{ width: 48, height: 72, borderRadius: 8, flex: 'none' }} />
                  <span className="h" style={{ fontSize: 14, color: '#2EF2A8' }}>VS</span>
                  <div className={v.gb} style={{ width: 48, height: 72, borderRadius: 8, flex: 'none' }} />
                  <div style={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: 15, lineHeight: 1.4 }}>
                    {v.a} vs {v.b}
                  </div>
                </div>
                <div style={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden', gap: 2, margin: '14px 0 6px' }}>
                  <i style={{ width: `${v.pa}%`, background: '#B7A2FF' }} />
                  <i style={{ width: `${v.pb}%`, background: '#6DB9FF' }} />
                </div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {v.votes} votes · ends {v.end}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Polls */}
        <section style={{ paddingTop: 44, display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
          <div style={{ flex: '2 1 560px', minWidth: 0 }}>
            <h2 className="h" style={{ fontSize: 24, marginBottom: 16 }}>Polls</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {state.arena.customPolls.map((cp) => {
                const picked = customPollVotes[cp.id];
                const tot = cp.options.reduce((s, o) => s + o.votes, 0) + (picked != null ? 1 : 0);
                return (
                  <div key={cp.id} className="panel">
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 12 }}>
                      <span className="av">{cp.initial}</span>
                      <span className="muted" style={{ fontSize: 13 }}>{cp.username} · just now</span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 17, marginBottom: 14 }}>{cp.question}</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {cp.options.map((o, i) => {
                        const v = o.votes + (picked === i ? 1 : 0);
                        const w = Math.round((v / tot) * 100);
                        return (
                          <button
                            key={i}
                            type="button"
                            className={`opt ${picked === i ? 'mine' : ''}`}
                            onClick={() => setCustomPollVotes((prev) => ({ ...prev, [cp.id]: i }))}
                          >
                            {picked != null && <i style={{ width: `${w}%` }} />}
                            <span>{o.label}</span>
                            {picked != null && <span style={{ marginLeft: 'auto' }}>{w}%</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <div className="panel">
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 12 }}>
                  <span className="av">A</span>
                  <span className="muted" style={{ fontSize: 13 }}>aoi · ends in 2 days</span>
                </div>
                <div style={{ fontWeight: 600, fontSize: 17, marginBottom: 14 }}>
                  Which tier would you give Chainsaw Man?
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {pollLabels.map((label, i) => (
                    <button
                      key={label}
                      type="button"
                      className={`opt ${poll === i ? 'mine' : ''}`}
                      onClick={() => setPollVote(i)}
                    >
                      {poll !== null && <i style={{ width: `${pollBase[i]}%` }} />}
                      <span>{label}</span>
                      {poll !== null && <span style={{ marginLeft: 'auto' }}>{pollBase[i]}%</span>}
                    </button>
                  ))}
                </div>
                <div className="muted" style={{ fontSize: 13, marginTop: 12 }}>
                  {312 + (poll !== null ? 1 : 0)} votes
                </div>
              </div>

              <div className="panel">
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 12 }}>
                  <span className="av">K</span>
                  <span className="muted" style={{ fontSize: 13 }}>kai · ended</span>
                </div>
                <div style={{ fontWeight: 600, fontSize: 17, marginBottom: 14 }}>Sub or dub for a first watch?</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="opt"><i style={{ width: '64%' }} /><span>Sub</span><span style={{ marginLeft: 'auto' }}>64%</span></div>
                  <div className="opt"><i style={{ width: '36%' }} /><span>Dub</span><span style={{ marginLeft: 'auto' }}>36%</span></div>
                </div>
                <div className="muted" style={{ fontSize: 13, marginTop: 12 }}>1.4k votes</div>
              </div>
            </div>
          </div>

          <aside style={{ flex: '1 1 300px', maxWidth: 380, minWidth: 260 }}>
            <div className="panel">
              <h2 className="h" style={{ fontSize: 18, marginBottom: 12 }}>Arena rules</h2>
              <ul style={{ margin: 0, padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14, lineHeight: 1.5, color: '#DAD8E6' }}>
                <li>Pick two titles from our catalog, or write a text poll.</li>
                <li>One vote per person. You can change your vote until it ends.</li>
                <li>Results show after you vote.</li>
                <li>Text only. No image or video uploads.</li>
                <li>Reports and moderation apply like everywhere else.</li>
              </ul>
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}
