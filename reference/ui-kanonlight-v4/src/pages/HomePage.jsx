import React from 'react';
import Header from '../components/Header';
import PosterCard from '../components/PosterCard';
import VerdictPicker from '../components/VerdictPicker';
import { useApp } from '../context/AppContext';
import { TITLES, VERDICT_MAP, USERS } from '../data/mockData';

export default function HomePage() {
  const { state, navigate, setVerdict, updateLibrary, setModal, showToast } = useApp();

  const spotlight = TITLES[0]; // Berserk
  const trendingIds = [
    'frieren',
    'vinland-saga',
    'solo-leveling',
    'monster',
    'dungeon-meshi',
    'chainsaw-man',
    'fma-brotherhood',
  ];
  const trending = trendingIds.map((id) => TITLES.find((t) => t.id === id)).filter(Boolean);
  const freshReviews = state.reviews.slice(0, 3);
  const topMatches = ['lin', 'jail', 'aoi'].map((u) => USERS[u]);
  const homeCollections = state.collections.slice(0, 3);

  return (
    <div style={{ width: '100%', background: '#0B0A12', minHeight: '100vh' }}>
      <Header />
      <main>
        {/* Hero Spotlight */}
        <section className="wrap" style={{ paddingTop: 32, paddingBottom: 8 }}>
          <div
            style={{
              position: 'relative',
              borderRadius: 28,
              overflow: 'hidden',
              border: '1px solid #2D2842',
              background:
                'radial-gradient(900px 400px at 85% 10%, rgba(150,110,255,.35), transparent 60%), radial-gradient(700px 400px at 0% 100%, rgba(46,242,168,.12), transparent 60%), linear-gradient(120deg, #1A1530, #0F0D1A)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 32, alignItems: 'center', padding: 48 }}>
              <div style={{ flex: '1 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span
                    className="chip"
                    style={{
                      color: '#2EF2A8',
                      borderColor: 'rgba(46,242,168,.4)',
                      background: 'rgba(46,242,168,.1)',
                    }}
                  >
                    Spotlight
                  </span>
                  <span className="muted" style={{ fontSize: 14 }}>
                    {spotlight.type} · {spotlight.year} to present
                  </span>
                </div>

                <h1 className="h hero-title" style={{ fontSize: 64, lineHeight: 1.02, fontWeight: 800 }}>
                  {spotlight.title}
                </h1>

                <p className="muted" style={{ margin: 0, fontSize: 17, lineHeight: 1.55, maxWidth: 520 }}>
                  Kentaro Miura&apos;s dark fantasy epic. See where the community lands, then add your own verdict.
                </p>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span className="muted" style={{ fontSize: 13 }}>Community verdict</span>
                  <span className="chip t-master">
                    <i />
                    Masterpiece
                  </span>
                  <button
                    type="button"
                    className="muted"
                    onClick={() => setModal({ type: 'verdict-guide' })}
                    style={{
                      background: 'none',
                      border: 0,
                      fontSize: 12,
                      textDecoration: 'underline',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    How tiers work
                  </button>
                </div>

                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }} className="muted">
                    Your verdict
                  </div>
                  <VerdictPicker
                    value={state.verdicts[spotlight.id] || null}
                    onChange={(tier) => setVerdict(spotlight.id, tier)}
                  />
                </div>

                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn mint"
                    onClick={() => navigate('title', { id: spotlight.id })}
                  >
                    View title
                  </button>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => {
                      updateLibrary(spotlight.id, 'Plan to watch', '0 / 376');
                    }}
                  >
                    {state.library[spotlight.id] ? 'In library' : 'Add to library'}
                  </button>
                </div>
              </div>

              <div
                style={{
                  flex: '0 1 380px',
                  minWidth: 260,
                  position: 'relative',
                  height: 430,
                  display: 'flex',
                  justifyContent: 'center',
                }}
              >
                <div
                  className="poster g3"
                  style={{
                    position: 'absolute',
                    width: 210,
                    left: '6%',
                    top: 40,
                    transform: 'rotate(-8deg)',
                    opacity: 0.75,
                    cursor: 'pointer',
                  }}
                  onClick={() => navigate('title', { id: 'vinland-saga' })}
                >
                  <div className="ini">VS</div>
                  <div className="scrim" />
                </div>
                <div
                  className="poster g5"
                  style={{
                    position: 'absolute',
                    width: 210,
                    right: '6%',
                    top: 34,
                    transform: 'rotate(7deg)',
                    opacity: 0.75,
                    cursor: 'pointer',
                  }}
                  onClick={() => navigate('title', { id: 'monster' })}
                >
                  <div className="ini">MO</div>
                  <div className="scrim" />
                </div>
                <div
                  className="poster g1"
                  style={{
                    position: 'absolute',
                    width: 260,
                    top: 0,
                    boxShadow: '0 30px 70px rgba(0,0,0,.6), inset 0 0 0 1px rgba(255,255,255,.18)',
                    cursor: 'pointer',
                  }}
                  onClick={() => navigate('title', { id: spotlight.id })}
                >
                  <span className="type">Manga</span>
                  <div className="ini" style={{ fontSize: 64 }}>BE</div>
                  <div className="scrim" />
                  <span className="chip t-master v">
                    <i />
                    Masterpiece
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Trending now */}
        <section className="wrap" style={{ paddingTop: 40 }}>
          <div className="sec">
            <div>
              <h2 className="h" style={{ fontSize: 26 }}>Trending now</h2>
              <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>
                What the community is rating this week
              </div>
            </div>
            <button
              type="button"
              className="muted"
              onClick={() => navigate('explore')}
              style={{ background: 'none', border: 0, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
            >
              See all
            </button>
          </div>
          <div className="row-scroll">
            {trending.map((t) => (
              <PosterCard key={t.id} item={t} />
            ))}
          </div>
        </section>

        {/* Fresh verdicts + Taste Circle / Badges */}
        <section
          className="wrap"
          style={{ paddingTop: 32, display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'flex-start' }}
        >
          <div style={{ flex: '1 1 620px', minWidth: 0 }}>
            <div className="sec">
              <h2 className="h" style={{ fontSize: 26 }}>Fresh verdicts</h2>
              <button
                type="button"
                className="muted"
                onClick={() => navigate('kanongram')}
                style={{ background: 'none', border: 0, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
              >
                Open Kanongram
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {freshReviews.map((r) => {
                const titleObj = TITLES.find((t) => t.id === r.titleId) || TITLES[1];
                const tier = VERDICT_MAP[r.tier] || VERDICT_MAP.master;
                return (
                  <article key={r.id} className="panel" style={{ padding: 20, display: 'flex', gap: 18 }}>
                    <div
                      style={{ width: 72, flex: 'none', cursor: 'pointer' }}
                      onClick={() => navigate('title', { id: titleObj.id })}
                    >
                      <div className={`poster ${titleObj.g}`} style={{ borderRadius: 12 }}>
                        <div className="ini" style={{ fontSize: 22 }}>{titleObj.ini}</div>
                      </div>
                    </div>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => navigate('profile', { username: r.username })}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 8,
                            background: 'none',
                            border: 0,
                            color: 'inherit',
                            padding: 0,
                            cursor: 'pointer',
                          }}
                        >
                          <span
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: '50%',
                              background: '#2D2842',
                              display: 'grid',
                              placeItems: 'center',
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          >
                            {r.initial}
                          </span>
                          <span style={{ fontWeight: 600, fontSize: 14 }}>{r.username}</span>
                        </button>
                        <span className="muted" style={{ fontSize: 13 }}>
                          on{' '}
                          <a
                            href={`#title-${titleObj.id}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate('title', { id: titleObj.id });
                            }}
                            style={{ color: '#F2F2F3', fontWeight: 600 }}
                          >
                            {titleObj.title}
                          </a>
                        </span>
                        <span className={`chip ${tier.cls}`}>
                          <i />
                          {tier.name}
                        </span>
                      </div>
                      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: '#DAD8E6' }}>{r.text}</p>
                      <div className="muted" style={{ fontSize: 13, display: 'flex', gap: 18 }}>
                        <button
                          type="button"
                          onClick={() => showToast('Marked helpful')}
                          style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', padding: 0 }}
                        >
                          Like ({r.helpful})
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('title', { id: titleObj.id })}
                          style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', padding: 0 }}
                        >
                          Comment
                        </button>
                        <button
                          type="button"
                          onClick={() => showToast('Link copied to clipboard')}
                          style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', padding: 0 }}
                        >
                          Share
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          <aside style={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="panel" style={{ padding: 22 }}>
              <h2 className="h" style={{ fontSize: 19, marginBottom: 4 }}>Your Taste Circle</h2>
              <div className="muted" style={{ fontSize: 13, marginBottom: 16 }}>
                People who rate like you
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {topMatches.map((m) => (
                  <button
                    key={m.username}
                    type="button"
                    onClick={() => navigate('taste-compare', { username: m.username })}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      background: 'none',
                      border: 0,
                      color: 'inherit',
                      padding: '4px 0',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: '50%',
                        background: '#2D2842',
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 700,
                        fontSize: 14,
                      }}
                    >
                      {m.initial}
                    </span>
                    <div style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>{m.username}</div>
                    <span style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, color: '#2EF2A8' }}>
                      {m.tasteMatch}%
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn ghost"
                onClick={() => navigate('taste')}
                style={{ width: '100%', marginTop: 18 }}
              >
                Open Taste Circle
              </button>
            </div>

            <div className="panel" style={{ padding: 22 }}>
              <h2 className="h" style={{ fontSize: 19, marginBottom: 14 }}>Badges</h2>
              <div style={{ display: 'flex', gap: 12 }}>
                <div
                  style={{
                    flex: 1,
                    borderRadius: 14,
                    padding: '14px 8px',
                    textAlign: 'center',
                    background: 'rgba(255,209,102,.1)',
                    border: '1px solid rgba(255,209,102,.35)',
                  }}
                >
                  <div style={{ fontSize: 22, color: '#FFD166', fontWeight: 800, fontFamily: "'Sora', sans-serif" }}>F</div>
                  <div style={{ fontSize: 12, marginTop: 6, fontWeight: 600 }}>Founding</div>
                </div>
                <div
                  style={{
                    flex: 1,
                    borderRadius: 14,
                    padding: '14px 8px',
                    textAlign: 'center',
                    background: 'rgba(160,130,255,.12)',
                    border: '1px solid rgba(190,170,255,.35)',
                  }}
                >
                  <div style={{ fontSize: 22, color: '#C9B8FF', fontWeight: 800, fontFamily: "'Sora', sans-serif" }}>10</div>
                  <div style={{ fontSize: 12, marginTop: 6, fontWeight: 600 }}>Critic</div>
                </div>
                <div
                  style={{
                    flex: 1,
                    borderRadius: 14,
                    padding: '14px 8px',
                    textAlign: 'center',
                    border: '1px dashed #3A3456',
                    cursor: 'pointer',
                  }}
                  onClick={() => navigate('academy')}
                  title="Earn more badges in Kanon Academy"
                >
                  <div style={{ fontSize: 22, color: '#6F6A88', fontWeight: 800, fontFamily: "'Sora', sans-serif" }}>?</div>
                  <div style={{ fontSize: 12, marginTop: 6, fontWeight: 600 }} className="muted">Locked</div>
                </div>
              </div>
            </div>
          </aside>
        </section>

        {/* Collections */}
        <section className="wrap" style={{ paddingTop: 44 }}>
          <div className="sec">
            <h2 className="h" style={{ fontSize: 26 }}>Collections</h2>
            <button
              type="button"
              className="muted"
              onClick={() => navigate('collections')}
              style={{ background: 'none', border: 0, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
            >
              Browse all
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
            {homeCollections.map((c) => (
              <a
                key={c.id}
                href={`#collection-${c.id}`}
                className="panel col-card"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('collection', { id: c.id });
                }}
              >
                <div className="mosaic">
                  {c.tiles.map((g, i) => (
                    <div key={i} className={g} />
                  ))}
                </div>
                <div style={{ fontWeight: 600, fontSize: 16, marginTop: 14 }}>{c.title}</div>
                <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>
                  Curated by {c.by}
                </div>
              </a>
            ))}
          </div>
        </section>

        {/* Kanon Academy CTA */}
        <section className="wrap" style={{ paddingTop: 44, paddingBottom: 64 }}>
          <div
            style={{
              borderRadius: 24,
              padding: 32,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 20,
              alignItems: 'center',
              justifyContent: 'space-between',
              border: '1px solid #3A3456',
              background: 'linear-gradient(110deg, rgba(46,242,168,.12), rgba(150,110,255,.14))',
            }}
          >
            <div style={{ maxWidth: 560 }}>
              <h2 className="h" style={{ fontSize: 26 }}>Kanon Academy</h2>
              <p className="muted" style={{ margin: '8px 0 0', fontSize: 16, lineHeight: 1.5 }}>
                Take an exam, pass it, and keep a printable certificate on your profile. Not an academic or professional qualification.
              </p>
            </div>
            <button
              type="button"
              className="btn mint"
              onClick={() => navigate('academy')}
            >
              Browse exams
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
