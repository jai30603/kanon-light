import React, { useState } from 'react';
import Header from '../components/Header';
import PosterCard from '../components/PosterCard';
import { useApp } from '../context/AppContext';
import { TITLES, USERS } from '../data/mockData';

export default function CollectionPage() {
  const {
    state,
    route,
    navigate,
    toggleCollectionLike,
    toggleCollectionFollow,
    toggleFollowUser,
    showToast,
  } = useApp();

  const colId = route.params?.id || 'slow-burns';
  const col = state.collections.find((c) => c.id === colId) || state.collections[0];

  const [typeFilter, setTypeFilter] = useState('all');
  const [sortBy, setSortBy] = useState('Curator order');

  const isLiked = state.likedCollections.includes(col.id);
  const isFollowing = state.followedCollections.includes(col.id);
  const curator = USERS[col.by] || USERS.lin;
  const isFollowingCurator = state.followedUsers.includes(col.by);

  const enrichedItems = col.items
    .map((it, idx) => {
      const titleObj = TITLES.find((t) => t.id === it.titleId);
      if (!titleObj) return null;
      return { ...titleObj, rank: idx + 1, note: it.note };
    })
    .filter(Boolean);

  const types = ['all', 'Anime', 'Manga', 'Manhwa', 'Novel'];
  const filtered = enrichedItems
    .filter((x) => typeFilter === 'all' || x.type === typeFilter)
    .sort((a, b) => {
      if (sortBy === 'Newest') return b.year - a.year;
      if (sortBy === 'Highest verdict') {
        const order = { goated: 6, master: 5, solid: 4, once: 3, notme: 2, skip: 1 };
        return (order[b.communityTier] || 0) - (order[a.communityTier] || 0);
      }
      return a.rank - b.rank;
    });

  const similarCols = state.collections.filter((c) => c.id !== col.id).slice(0, 3);
  const firstFour = enrichedItems.slice(0, 4);

  return (
    <div style={{ width: '100%', background: '#0B0A12', minHeight: '100vh' }}>
      <Header />
      <main>
        <section
          style={{
            background:
              'radial-gradient(900px 420px at 15% 0%, rgba(150,110,255,.3), transparent 60%), linear-gradient(180deg, #171230, #0B0A12)',
          }}
        >
          <div className="wrap" style={{ paddingTop: 28, paddingBottom: 40 }}>
            <div className="muted" style={{ fontSize: 13, marginBottom: 20 }}>
              <a
                href="#collections"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('collections');
                }}
              >
                Collections
              </a>{' '}
              / {col.title}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 40, alignItems: 'flex-end' }}>
              <div className="mosaic-sq">
                {[0, 1, 2, 3].map((i) => {
                  const t = firstFour[i];
                  return (
                    <div key={i} className={t ? t.g : col.tiles[i]}>
                      {t ? t.ini : ''}
                    </div>
                  );
                })}
              </div>

              <div style={{ flex: '1 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="chip t-none">Public collection</span>
                  <span className="muted" style={{ fontSize: 14 }}>
                    {enrichedItems.length} titles · Updated {col.updated}
                  </span>
                </div>
                <h1 className="h hero-title" style={{ fontSize: 52, lineHeight: 1.05, fontWeight: 800 }}>
                  {col.title}
                </h1>
                <p className="muted" style={{ margin: 0, fontSize: 17, lineHeight: 1.6, maxWidth: 640 }}>
                  {col.description}
                </p>
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', cursor: 'pointer' }}
                  onClick={() => navigate('profile', { username: col.by })}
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
                    }}
                  >
                    {curator.initial}
                  </span>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 600 }}>Curated by {col.by}</div>
                    <div className="muted" style={{ fontSize: 13 }}>
                      Taste match with you: {curator.tasteMatch}%
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
                  <button
                    type="button"
                    className={`btn ${isLiked ? 'on' : 'ghost'}`}
                    aria-pressed={isLiked}
                    onClick={() => toggleCollectionLike(col.id)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z" />
                    </svg>
                    {isLiked ? `Liked ${col.likes + 1}` : `Like ${col.likes}`}
                  </button>
                  <button
                    type="button"
                    className={`btn ${isFollowing ? 'on' : 'ghost'}`}
                    aria-pressed={isFollowing}
                    onClick={() => toggleCollectionFollow(col.id)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M6 3h12v18l-6-4-6 4z" />
                    </svg>
                    {isFollowing ? 'Following' : 'Follow collection'}
                  </button>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => showToast('Collection link copied')}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 12v7h16v-7M12 3v12M8 7l4-4 4 4" />
                    </svg>
                    Share
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Mood Bar */}
        <section className="wrap" style={{ paddingTop: 32 }}>
          <div
            className="panel"
            style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center', justifyContent: 'space-between' }}
          >
            <div style={{ flex: '1 1 420px', minWidth: 0 }}>
              <h2 className="h" style={{ fontSize: 18, marginBottom: 4 }}>Mood of this collection</h2>
              <div className="muted" style={{ fontSize: 13 }}>
                How the community rated these titles overall
              </div>
            </div>
            <div style={{ flex: '2 1 520px', minWidth: 0 }}>
              <div style={{ display: 'flex', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 }}>
                <i style={{ width: '17%', background: '#FFD166' }} />
                <i style={{ width: '42%', background: '#B7A2FF' }} />
                <i style={{ width: '25%', background: '#6DB9FF' }} />
                <i style={{ width: '8%', background: '#A9B2C2' }} />
                <i style={{ width: '8%', background: '#F1965C' }} />
              </div>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 10, fontSize: 12 }} className="muted">
                <span>GOATED 17%</span>
                <span>Masterpiece 42%</span>
                <span>Solid 25%</span>
                <span>One-time watch 8%</span>
                <span>Not for me 8%</span>
              </div>
            </div>
          </div>
        </section>

        {/* Filter + Grid */}
        <section className="wrap" style={{ paddingTop: 32 }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 16,
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 24,
            }}
          >
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} role="group" aria-label="Filter by type">
              {types.map((tp) => {
                const count = tp === 'all' ? enrichedItems.length : enrichedItems.filter((x) => x.type === tp).length;
                return (
                  <button
                    key={tp}
                    type="button"
                    className={`fil ${typeFilter === tp ? 'on' : ''}`}
                    onClick={() => setTypeFilter(tp)}
                  >
                    {tp === 'all' ? 'All' : tp} <span>{count}</span>
                  </button>
                );
              })}
            </div>
            <label className="muted" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              Sort
              <select
                className="field"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{ width: 'auto', padding: '8px 12px', fontSize: 14 }}
              >
                <option>Curator order</option>
                <option>Highest verdict</option>
                <option>Newest</option>
              </select>
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '28px 22px' }}>
            {filtered.map((t) => (
              <PosterCard key={t.id} item={t} rank={t.rank} note={t.note} fluid />
            ))}
          </div>
        </section>

        {/* Curator Card */}
        <section className="wrap" style={{ paddingTop: 48 }}>
          <div
            className="panel"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 20,
              alignItems: 'center',
              justifyContent: 'space-between',
              borderColor: '#4B4272',
            }}
          >
            <div
              style={{ display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer' }}
              onClick={() => navigate('profile', { username: col.by })}
            >
              <span
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: '50%',
                  background: '#2D2842',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 700,
                  fontSize: 18,
                }}
              >
                {curator.initial}
              </span>
              <div>
                <div className="h" style={{ fontSize: 18 }}>More from {col.by}</div>
                <div className="muted" style={{ fontSize: 14, marginTop: 2 }}>
                  {curator.stats.collections} collections · {curator.stats.followers} followers
                </div>
              </div>
            </div>
            <button
              type="button"
              className={`btn ${isFollowingCurator ? 'on' : 'ghost'}`}
              onClick={() => toggleFollowUser(col.by)}
            >
              {isFollowingCurator ? `Following ${col.by}` : `Follow ${col.by}`}
            </button>
          </div>
        </section>

        {/* Similar Collections */}
        <section className="wrap" style={{ paddingTop: 36, paddingBottom: 56 }}>
          <h2 className="h" style={{ fontSize: 24, marginBottom: 16 }}>Similar collections</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
            {similarCols.map((c) => (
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
                <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>Curated by {c.by}</div>
              </a>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
