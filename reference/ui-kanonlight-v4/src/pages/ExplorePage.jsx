import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import PosterCard from '../components/PosterCard';
import { useApp } from '../context/AppContext';
import { TITLES, VERDICT_TIERS } from '../data/mockData';

export default function ExplorePage() {
  const { route, searchQuery, setSearchQuery, setModal } = useApp();
  const [typeFilter, setTypeFilter] = useState(route.params?.type || 'All');
  const [tierFilter, setTierFilter] = useState('All');
  const [sortBy, setSortBy] = useState('Most rated');

  useEffect(() => {
    if (route.params?.type) {
      setTypeFilter(route.params.type);
    }
  }, [route.params]);

  const types = ['All', 'Anime', 'Manga', 'Manhwa', 'Novel'];

  const filtered = TITLES.filter((t) => {
    if (typeFilter !== 'All' && t.type !== typeFilter) return false;
    if (tierFilter !== 'All' && t.communityTier !== tierFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = `${t.title} ${t.nativeTitle} ${t.type} ${t.genres.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => {
    if (sortBy === 'Newest') return b.year - a.year;
    if (sortBy === 'A–Z') return a.title.localeCompare(b.title);
    return b.verdictCount - a.verdictCount;
  });

  return (
    <div style={{ width: '100%', background: '#0B0A12', minHeight: '100vh' }}>
      <Header />
      <main className="wrap" style={{ paddingTop: 36, paddingBottom: 64 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 28 }}>
          <div>
            <h1 className="h" style={{ fontSize: 44, fontWeight: 800 }}>Explore</h1>
            <p className="muted" style={{ margin: '8px 0 0', fontSize: 17 }}>
              Browse anime, manga, manhwa, and novels by community verdict.
            </p>
          </div>
          <button
            type="button"
            className="btn ghost"
            onClick={() => setModal({ type: 'verdict-guide' })}
          >
            Six verdict tiers guide
          </button>
        </div>

        {/* Filters */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {types.map((tp) => {
              const count = tp === 'All' ? TITLES.length : TITLES.filter((x) => x.type === tp).length;
              return (
                <button
                  key={tp}
                  type="button"
                  className={`fil ${typeFilter === tp ? 'on' : ''}`}
                  onClick={() => setTypeFilter(tp)}
                >
                  {tp} <span>{count}</span>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <select
              className="field"
              aria-label="Filter by verdict tier"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
              style={{ width: 'auto' }}
            >
              <option value="All">All tiers</option>
              {VERDICT_TIERS.map((t) => (
                <option key={t.key} value={t.key}>{t.name}</option>
              ))}
            </select>
            <select
              className="field"
              aria-label="Sort titles"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{ width: 'auto' }}
            >
              <option>Most rated</option>
              <option>Newest</option>
              <option>A–Z</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="panel" style={{ textAlign: 'center', padding: 48 }}>
            <div className="h" style={{ fontSize: 20, marginBottom: 8 }}>No titles found</div>
            <p className="muted" style={{ margin: '0 0 18px' }}>Try adjusting your search or tier filter.</p>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setTypeFilter('All');
                setTierFilter('All');
                setSearchQuery('');
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '28px 22px' }}>
            {filtered.map((t) => (
              <PosterCard key={t.id} item={t} fluid />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
