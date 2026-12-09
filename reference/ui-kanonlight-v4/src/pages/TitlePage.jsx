import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import PosterCard from '../components/PosterCard';
import VerdictPicker from '../components/VerdictPicker';
import { useApp } from '../context/AppContext';
import { TITLES, VERDICT_TIERS, VERDICT_MAP, USERS } from '../data/mockData';

export default function TitlePage() {
  const {
    state,
    route,
    navigate,
    setVerdict,
    saveReview,
    updateLibrary,
    setModal,
    showToast,
  } = useApp();

  const titleId = route.params?.id || 'vinland-saga';
  const item = TITLES.find((t) => t.id === titleId) || TITLES[1];

  const userVerdict = state.verdicts[item.id] || null;
  const libEntry = state.library[item.id] || {
    status: 'Plan to watch',
    progress: `0 / ${item.totalUnits || 24}`,
  };

  const [reviewText, setReviewText] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [libStatus, setLibStatus] = useState(libEntry.status);
  const [libProgress, setLibProgress] = useState(libEntry.progress);
  const [reviewFilter, setReviewFilter] = useState('All');
  const [reviewSort, setReviewSort] = useState('Most helpful');

  useEffect(() => {
    const entry = state.library[item.id] || {
      status: 'Plan to watch',
      progress: `0 / ${item.totalUnits || 24}`,
    };
    setLibStatus(entry.status);
    setLibProgress(entry.progress);
  }, [item.id, state.library]);

  const communityTier = VERDICT_MAP[item.communityTier] || VERDICT_MAP.master;
  const circleRatings = ['lin', 'jail', 'aoi'].map((u, idx) => {
    const fallbackTiers = ['master', 'goated', 'solid'];
    const tierKey = idx === 1 && userVerdict ? userVerdict : fallbackTiers[idx];
    return { user: USERS[u], tier: VERDICT_MAP[tierKey] };
  });

  const relatedCols = state.collections.filter((c) =>
    c.items.some((it) => it.titleId === item.id)
  );
  const similar = TITLES.filter((t) => t.id !== item.id).slice(0, 6);

  const titleReviews = state.reviews
    .filter((r) => r.titleId === item.id)
    .filter((r) => reviewFilter === 'All' || VERDICT_MAP[r.tier]?.name === reviewFilter)
    .sort((a, b) => (reviewSort === 'Most helpful' ? b.helpful - a.helpful : 0));

  return (
    <div style={{ width: '100%', background: '#0B0A12', minHeight: '100vh' }}>
      <Header />
      <main>
        {/* Top Hero */}
        <section
          style={{
            background:
              'radial-gradient(900px 420px at 80% 0%, rgba(150,110,255,.32), transparent 60%), linear-gradient(180deg, #171230, #0B0A12)',
          }}
        >
          <div className="wrap" style={{ paddingTop: 28, paddingBottom: 44 }}>
            <div className="muted" style={{ fontSize: 13, marginBottom: 20 }}>
              <a
                href="#explore"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('explore');
                }}
              >
                Explore
              </a>{' '}
              /{' '}
              <a
                href="#explore"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('explore', { type: item.type });
                }}
              >
                {item.type}
              </a>{' '}
              / {item.title}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 40, alignItems: 'flex-end' }}>
              <div style={{ flex: '0 0 260px' }}>
                <div
                  className={`poster ${item.g}`}
                  style={{
                    boxShadow: '0 30px 70px rgba(0,0,0,.6), inset 0 0 0 1px rgba(255,255,255,.18)',
                  }}
                >
                  <span className="type">{item.type}</span>
                  <div className="ini" style={{ fontSize: 64 }}>{item.ini}</div>
                  <div className="scrim" />
                  <span className={`chip ${communityTier.cls} v`}>
                    <i />
                    {communityTier.name}
                  </span>
                </div>
              </div>

              <div style={{ flex: '1 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className="chip t-none">{item.type} · {item.format}</span>
                  <span className="muted" style={{ fontSize: 14 }}>
                    {item.year} · {item.episodes} · {item.status}
                  </span>
                </div>
                <h1 className="h hero-title" style={{ fontSize: 56, lineHeight: 1.05, fontWeight: 800 }}>
                  {item.title}
                </h1>
                <div className="muted" style={{ fontSize: 15 }}>
                  Native title: {item.nativeTitle}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {item.genres.map((g) => (
                    <span key={g} className="chip t-none">{g}</span>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 6 }}>
                  <button
                    type="button"
                    className="btn mint"
                    onClick={() => setModal({ type: 'trailer', title: item.title })}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" /></svg>
                    Watch trailer
                  </button>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => setModal({ type: 'add-to-collection', titleId: item.id })}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                    Add to collection
                  </button>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => showToast(`Shared ${item.title} link`)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7h16v-7M12 3v12M8 7l4-4 4 4" /></svg>
                    Share
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Main 2-col Content */}
        <section
          className="wrap"
          style={{ paddingTop: 36, display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'flex-start' }}
        >
          <div style={{ flex: '1 1 640px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 28 }}>
            {/* Community verdict */}
            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap', marginBottom: 18 }}>
                <div>
                  <h2 className="h" style={{ fontSize: 22 }}>Community verdict</h2>
                  <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                    {item.verdictCount.toLocaleString('en-US')} verdicts
                  </div>
                </div>
                <span className={`chip ${communityTier.cls}`} style={{ height: 34, fontSize: 14, padding: '0 14px' }}>
                  <i />
                  {communityTier.name} leads
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {VERDICT_TIERS.map((t) => {
                  const pct = item.breakdown[t.key] || 0;
                  return (
                    <div key={t.key} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                      <span className={`chip ${t.cls}`} style={{ width: 132, justifyContent: 'flex-start' }}>
                        <i />
                        {t.name}
                      </span>
                      <div className="bar">
                        <i style={{ width: `${pct}%`, background: t.color }} />
                      </div>
                      <span style={{ width: 40, textAlign: 'right', fontSize: 14, fontWeight: 600 }}>
                        {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Taste Circle ratings */}
            <div className="panel">
              <h2 className="h" style={{ fontSize: 22, marginBottom: 4 }}>How your Taste Circle rated it</h2>
              <div className="muted" style={{ fontSize: 13, marginBottom: 16 }}>People you follow or match with</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
                {circleRatings.map(({ user, tier }) => (
                  <button
                    key={user.username}
                    type="button"
                    onClick={() => navigate('profile', { username: user.username })}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: 12,
                      borderRadius: 14,
                      background: '#191626',
                      border: 0,
                      color: 'inherit',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ width: 38, height: 38, borderRadius: '50%', background: '#2D2842', display: 'grid', placeItems: 'center', fontWeight: 700 }}>
                      {user.initial}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{user.username}</div>
                      <span className={`chip ${tier.cls}`} style={{ marginTop: 4, height: 22 }}>
                        <i />
                        {tier.name}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* About */}
            <div className="panel">
              <h2 className="h" style={{ fontSize: 22, marginBottom: 12 }}>About</h2>
              <p style={{ margin: 0, fontSize: 16, lineHeight: 1.65, color: '#DAD8E6', maxWidth: 680 }}>
                {item.synopsis}
              </p>
            </div>

            {/* Trailer */}
            <div className="panel">
              <h2 className="h" style={{ fontSize: 22, marginBottom: 14 }}>Trailer</h2>
              <div
                onClick={() => setModal({ type: 'trailer', title: item.title })}
                style={{
                  position: 'relative',
                  aspectRatio: '16/9',
                  borderRadius: 16,
                  overflow: 'hidden',
                  background:
                    'radial-gradient(circle at 70% 30%, rgba(150,110,255,.4), transparent 60%), linear-gradient(160deg, #1F3F85, #0B0A12)',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: '50%',
                    background: 'rgba(11,10,18,.7)',
                    border: '2px solid #2EF2A8',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="#2EF2A8" aria-hidden="true">
                    <path d="M8 5l11 7-11 7z" />
                  </svg>
                </span>
              </div>
              <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>
                Plays from YouTube. Nothing is uploaded to Kanon Light.
              </div>
            </div>

            {/* Reviews */}
            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
                <h2 className="h" style={{ fontSize: 22 }}>Reviews</h2>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }} className="muted">
                  Sort
                  <select
                    className="field"
                    value={reviewSort}
                    onChange={(e) => setReviewSort(e.target.value)}
                    style={{ width: 'auto', padding: '8px 12px', fontSize: 14 }}
                  >
                    <option>Most helpful</option>
                    <option>Newest</option>
                  </select>
                </label>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
                {['All', ...VERDICT_TIERS.map((t) => t.name)].map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    className={`fil ${reviewFilter === lbl ? 'on' : ''}`}
                    onClick={() => setReviewFilter(lbl)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {titleReviews.length === 0 ? (
                  <div className="muted" style={{ fontSize: 14, padding: '12px 0' }}>
                    No reviews in this tier yet. Pick a verdict on the right to add yours!
                  </div>
                ) : (
                  titleReviews.map((r) => {
                    const tier = VERDICT_MAP[r.tier] || VERDICT_MAP.master;
                    return (
                      <article
                        key={r.id}
                        style={{ padding: 18, borderRadius: 16, background: '#191626', display: 'flex', flexDirection: 'column', gap: 10 }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <span style={{ width: 30, height: 30, borderRadius: '50%', background: '#2D2842', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700 }}>
                            {r.initial}
                          </span>
                          <span style={{ fontWeight: 600, fontSize: 14 }}>{r.username}</span>
                          <span className={`chip ${tier.cls}`}>
                            <i />
                            {tier.name}
                          </span>
                          {r.spoiler && <span className="chip t-warn">Spoilers</span>}
                          <span className="muted" style={{ fontSize: 12 }}>{r.when}</span>
                        </div>
                        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: '#DAD8E6' }}>{r.text}</p>
                        <div className="muted" style={{ fontSize: 13, display: 'flex', gap: 18 }}>
                          <button
                            type="button"
                            onClick={() => showToast('Marked helpful')}
                            style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', padding: 0 }}
                          >
                            Helpful ({r.helpful})
                          </button>
                          <button
                            type="button"
                            onClick={() => showToast('Reply box opened')}
                            style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', padding: 0 }}
                          >
                            Reply
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right Sidebar */}
          <aside style={{ flex: '1 1 340px', minWidth: 0, maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="panel" style={{ borderColor: '#4B4272' }}>
              <h2 className="h" style={{ fontSize: 19, marginBottom: 14 }}>Your verdict</h2>
              <VerdictPicker value={userVerdict} onChange={(k) => setVerdict(item.id, k)} />
              {userVerdict && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 }}>
                  <label htmlFor="rv" style={{ fontSize: 13, fontWeight: 600 }} className="muted">
                    Add a review (optional)
                  </label>
                  <textarea
                    id="rv"
                    className="field"
                    rows={4}
                    placeholder="What stayed with you?"
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                  />
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
                    <input
                      type="checkbox"
                      checked={spoiler}
                      onChange={(e) => setSpoiler(e.target.checked)}
                      style={{ width: 18, height: 18, accentColor: '#2EF2A8' }}
                    />
                    Contains spoilers
                  </label>
                  <button
                    className="btn mint"
                    type="button"
                    onClick={() => {
                      saveReview(item.id, userVerdict, reviewText, spoiler);
                      setReviewText('');
                      setSpoiler(false);
                    }}
                  >
                    Save verdict
                  </button>
                </div>
              )}
            </div>

            <div className="panel">
              <h2 className="h" style={{ fontSize: 19, marginBottom: 14 }}>Your library</h2>
              <label htmlFor="st" className="muted" style={{ fontSize: 13, fontWeight: 600 }}>Status</label>
              <select
                id="st"
                className="field"
                value={libStatus}
                onChange={(e) => {
                  setLibStatus(e.target.value);
                  updateLibrary(item.id, e.target.value, libProgress);
                }}
                style={{ marginTop: 6 }}
              >
                <option>Plan to watch</option>
                <option>Watching</option>
                <option>Completed</option>
                <option>On hold</option>
                <option>Dropped</option>
              </select>
              <label htmlFor="ep" className="muted" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginTop: 14 }}>
                Progress
              </label>
              <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                <input
                  id="ep"
                  className="field"
                  value={libProgress}
                  onChange={(e) => setLibProgress(e.target.value)}
                  aria-label="Progress"
                />
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => updateLibrary(item.id, libStatus, libProgress)}
                >
                  Save
                </button>
              </div>
            </div>

            <div className="panel">
              <h2 className="h" style={{ fontSize: 19, marginBottom: 8 }}>Details</h2>
              <div className="fact"><span className="muted">Format</span><span>{item.format}</span></div>
              <div className="fact"><span className="muted">Length</span><span>{item.episodes}</span></div>
              <div className="fact"><span className="muted">Year</span><span>{item.year}</span></div>
              <div className="fact"><span className="muted">Status</span><span>{item.status}</span></div>
              <div className="fact"><span className="muted">Studio / Creator</span><span>{item.studio}</span></div>
              <div className="fact"><span className="muted">Source</span><span>{item.source}</span></div>
            </div>

            <div className="panel">
              <h2 className="h" style={{ fontSize: 19, marginBottom: 12 }}>In collections</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(relatedCols.length ? relatedCols : state.collections.slice(0, 2)).map((c) => (
                  <a
                    key={c.id}
                    href={`#collection-${c.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('collection', { id: c.id });
                    }}
                    style={{
                      display: 'flex',
                      gap: 12,
                      alignItems: 'center',
                      padding: 10,
                      borderRadius: 14,
                      background: '#191626',
                    }}
                  >
                    <span className={c.tiles[0]} style={{ width: 44, height: 44, borderRadius: 10, flex: 'none' }} />
                    <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>
                      {c.title}
                      <br />
                      <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>by {c.by}</span>
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </aside>
        </section>

        {/* More like this */}
        <section className="wrap" style={{ paddingTop: 44, paddingBottom: 56 }}>
          <h2 className="h" style={{ fontSize: 26, marginBottom: 12 }}>More like this</h2>
          <div className="row-scroll">
            {similar.map((t) => (
              <PosterCard key={t.id} item={t} />
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
