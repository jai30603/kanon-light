import React, { useState } from 'react';
import Header from '../components/Header';
import { useApp } from '../context/AppContext';
import { TITLES } from '../data/mockData';

export default function CollectionsDirectoryPage() {
  const { state, navigate, toggleCollectionFollow, setModal } = useApp();
  const [tab, setTab] = useState('Popular');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All types');

  const featured = state.collections.find((c) => c.featured) || state.collections[0];
  const isFollowingFeatured = state.followedCollections.includes(featured.id);

  const filtered = state.collections.filter((c) => {
    if (tab === 'Following' && !state.followedCollections.includes(c.id)) return false;
    if (tab === 'Mine' && c.by !== state.user.username) return false;
    if (tab === 'New' && c.category !== 'New' && c.updated !== 'Just now') return false;

    if (query.trim()) {
      const q = query.toLowerCase();
      if (!c.title.toLowerCase().includes(q) && !c.by.toLowerCase().includes(q)) return false;
    }

    if (typeFilter !== 'All types') {
      const hasType = c.items.some((it) => {
        const t = TITLES.find((x) => x.id === it.titleId);
        return t && t.type === typeFilter;
      });
      if (!hasType) return false;
    }

    return true;
  });

  return (
    <div style={{ width: '100%', background: '#0B0A12', minHeight: '100vh' }}>
      <Header />
      <main>
        <section
          className="wrap"
          style={{
            paddingTop: 40,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 20,
            justifyContent: 'space-between',
            alignItems: 'flex-end',
          }}
        >
          <div>
            <h1 className="h" style={{ fontSize: 44, fontWeight: 800 }}>Collections</h1>
            <p className="muted" style={{ margin: '10px 0 0', fontSize: 17, maxWidth: 560, lineHeight: 1.5 }}>
              Hand-picked lists from the community. Find your next watch or read, or build your own.
            </p>
          </div>
          <button
            type="button"
            className="btn mint"
            onClick={() => setModal({ type: 'create-collection' })}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            Create collection
          </button>
        </section>

        {/* Featured Collection */}
        <section className="wrap" style={{ paddingTop: 32 }}>
          <div
            style={{
              position: 'relative',
              borderRadius: 28,
              overflow: 'hidden',
              border: '1px solid #2D2842',
              background:
                'radial-gradient(800px 360px at 90% 0%, rgba(150,110,255,.35), transparent 60%), linear-gradient(120deg, #1A1530, #0F0D1A)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 32,
              alignItems: 'center',
              padding: 36,
            }}
          >
            <div style={{ flex: '1 1 420px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <span
                className="chip"
                style={{
                  color: '#2EF2A8',
                  borderColor: 'rgba(46,242,168,.4)',
                  background: 'rgba(46,242,168,.1)',
                  alignSelf: 'flex-start',
                }}
              >
                Featured this week
              </span>
              <h2 className="h" style={{ fontSize: 38, lineHeight: 1.1, fontWeight: 800 }}>{featured.title}</h2>
              <p className="muted" style={{ margin: 0, fontSize: 16, lineHeight: 1.55, maxWidth: 480 }}>
                {featured.description} By {featured.by} · {featured.items.length} titles · {featured.likes} likes
              </p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn mint"
                  onClick={() => navigate('collection', { id: featured.id })}
                >
                  Open collection
                </button>
                <button
                  type="button"
                  className={`btn ${isFollowingFeatured ? 'on' : 'ghost'}`}
                  onClick={() => toggleCollectionFollow(featured.id)}
                >
                  {isFollowingFeatured ? 'Following' : 'Follow'}
                </button>
              </div>
            </div>

            <div style={{ flex: '0 1 420px', minWidth: 260, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
              {featured.tiles.map((g, i) => (
                <div
                  key={i}
                  className={g}
                  style={{ aspectRatio: '2/3', borderRadius: 14, marginTop: i % 2 === 1 ? 20 : 0 }}
                />
              ))}
            </div>
          </div>
        </section>

        {/* Directory Controls & Grid */}
        <section className="wrap" style={{ paddingTop: 40, paddingBottom: 56 }}>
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
            <div role="tablist" aria-label="Collections view" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {['Popular', 'New', 'Following', 'Mine'].map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  className={`tab ${tab === t ? 'on' : ''}`}
                  onClick={() => setTab(t)}
                >
                  {t}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '0 14px',
                  borderRadius: 12,
                  background: '#191626',
                  border: '1px solid #2D2842',
                  minHeight: 44,
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#A9A7B8" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-4-4" />
                </svg>
                <input
                  aria-label="Search collections"
                  placeholder="Search collections"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  style={{ background: 'none', border: 0, color: '#F2F2F3', fontSize: 14, outline: 'none' }}
                />
              </label>
              <select
                className="field"
                aria-label="Filter by type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                style={{ width: 'auto' }}
              >
                <option>All types</option>
                <option>Anime</option>
                <option>Manga</option>
                <option>Manhwa</option>
                <option>Novel</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="panel" style={{ textAlign: 'center', padding: 48 }}>
              <div className="h" style={{ fontSize: 20, marginBottom: 8 }}>No collections match</div>
              <p className="muted" style={{ margin: '0 0 18px' }}>Try clearing your search or creating a new collection.</p>
              <button type="button" className="btn ghost" onClick={() => { setTab('Popular'); setQuery(''); setTypeFilter('All types'); }}>
                Reset filters
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 22 }}>
              {filtered.map((c) => (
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
                  <div style={{ fontWeight: 600, fontSize: 17, marginTop: 14, lineHeight: 1.3 }}>{c.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 10 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }} className="muted">
                      <span
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: '50%',
                          background: '#2D2842',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: 11,
                          fontWeight: 700,
                          color: '#F2F2F3',
                        }}
                      >
                        {c.by.charAt(0).toUpperCase()}
                      </span>
                      {c.by}
                    </span>
                    <span className="muted" style={{ fontSize: 13 }}>
                      {c.items.length} titles · {c.likes} likes
                    </span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
