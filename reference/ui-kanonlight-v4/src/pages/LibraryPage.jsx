import React, { useState } from 'react';
import Header from '../components/Header';
import PosterCard from '../components/PosterCard';
import { useApp } from '../context/AppContext';
import { TITLES, VERDICT_TIERS, VERDICT_MAP } from '../data/mockData';

const STATUSES = ['All', 'Watching', 'Completed', 'Plan to watch', 'On hold', 'Dropped'];

export default function LibraryPage() {
  const { state, navigate, setVerdict } = useApp();
  const [statusTab, setStatusTab] = useState('All');
  const [tierFilter, setTierFilter] = useState('All');

  const libraryEntries = TITLES.filter(
    (t) => state.library[t.id] || state.verdicts[t.id]
  ).map((t) => ({
    ...t,
    lib: state.library[t.id] || { status: 'Completed', progress: t.episodes },
    myVerdict: state.verdicts[t.id] || null,
  }));

  const filtered = libraryEntries.filter((item) => {
    if (statusTab !== 'All' && item.lib.status !== statusTab) return false;
    if (tierFilter !== 'All' && item.myVerdict !== tierFilter) return false;
    return true;
  });

  return (
    <div style={{ width: '100%', background: '#0B0A12', minHeight: '100vh' }}>
      <Header />
      <main className="wrap" style={{ paddingTop: 36, paddingBottom: 64 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 24 }}>
          <div>
            <h1 className="h" style={{ fontSize: 44, fontWeight: 800 }}>Your Library</h1>
            <p className="muted" style={{ margin: '8px 0 0', fontSize: 17 }}>
              {libraryEntries.length} tracked titles · {Object.keys(state.verdicts).length} verdicts given
            </p>
          </div>
          <button type="button" className="btn mint" onClick={() => navigate('explore')}>
            Find more titles
          </button>
        </div>

        {/* Status tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {STATUSES.map((s) => {
              const count = s === 'All' ? libraryEntries.length : libraryEntries.filter((x) => x.lib.status === s).length;
              return (
                <button
                  key={s}
                  type="button"
                  className={`tab ${statusTab === s ? 'on' : ''}`}
                  onClick={() => setStatusTab(s)}
                >
                  {s} ({count})
                </button>
              );
            })}
          </div>
          <select
            className="field"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            style={{ width: 'auto' }}
            aria-label="Filter by your verdict"
          >
            <option value="All">All verdicts</option>
            {VERDICT_TIERS.map((t) => (
              <option key={t.key} value={t.key}>{t.name}</option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="panel" style={{ textAlign: 'center', padding: 48 }}>
            <div className="h" style={{ fontSize: 20, marginBottom: 8 }}>Nothing here yet</div>
            <p className="muted" style={{ margin: '0 0 18px' }}>Explore titles to rate them or add them to your watchlist.</p>
            <button type="button" className="btn mint" onClick={() => navigate('explore')}>
              Browse Explore
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '28px 22px' }}>
            {filtered.map((item) => {
              const tier = item.myVerdict ? VERDICT_MAP[item.myVerdict] : null;
              return (
                <div key={item.id} className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <PosterCard item={item} fluid />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }} className="muted">
                    <span>{item.lib.status}</span>
                    <span>{item.lib.progress}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span className={`chip ${tier ? tier.cls : 't-none'}`} style={{ fontSize: 11 }}>
                      {tier && <i />}
                      {tier ? tier.name : 'Unrated'}
                    </span>
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => navigate('title', { id: item.id })}
                    >
                      Edit
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
