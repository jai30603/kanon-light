import React, { useState } from 'react';
import Header from '../components/Header';
import KanongramSubnav from '../components/KanongramSubnav';
import { useApp } from '../context/AppContext';
import { TITLES, VERDICT_MAP } from '../data/mockData';

export default function KanongramFeedPage() {
  const {
    state,
    navigate,
    addFeedPost,
    toggleFeedLike,
    voteFeedPoll,
    toggleClubJoin,
    showToast,
  } = useApp();

  const [composerKind, setComposerKind] = useState('Review');
  const [composerText, setComposerText] = useState('');
  const [composerTitle, setComposerTitle] = useState('vinland-saga');
  const [feedFilter, setFeedFilter] = useState('For you');

  const handlePost = () => {
    if (!composerText.trim()) {
      showToast('Write a thought first');
      return;
    }
    addFeedPost(composerKind, composerText.trim(), {
      titleId: composerTitle,
      tier: state.verdicts[composerTitle] || 'master',
      clubName: composerKind === 'Club' ? 'Naruto Fan Club' : undefined,
    });
    setComposerText('');
  };

  const posts = state.feedPosts.filter((p) => {
    if (feedFilter === 'Following') {
      return state.followedUsers.includes(p.username) || p.username === state.user.username;
    }
    if (feedFilter === 'Clubs') return p.kind === 'Club';
    return true;
  });

  const joinedClubs = state.clubs.filter((c) => c.joined);
  const suggestedClubs = state.clubs.filter((c) => !c.joined).slice(0, 2);

  return (
    <div style={{ width: '100%', background: '#0B0A12', minHeight: '100vh' }}>
      <Header />
      <main className="wrap" style={{ paddingTop: 28, paddingBottom: 56 }}>
        <KanongramSubnav />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
          {/* Left Aside */}
          <aside style={{ flex: '1 1 250px', maxWidth: 280, minWidth: 230, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="panel" style={{ padding: 20 }}>
              <div className="muted" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase' }}>
                Your vibe
              </div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 12 }}>
                <div className="mini g1">NA</div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>Watching Naruto</div>
                  <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>Mumbai area · hyped</div>
                </div>
              </div>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => navigate('kanongram-vibe')}
                style={{ marginTop: 14, width: '100%' }}
              >
                Update vibe
              </button>
            </div>

            <div className="panel" style={{ padding: 20 }}>
              <h2 className="h" style={{ fontSize: 16, marginBottom: 12 }}>Your clubs</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {joinedClubs.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="cc"
                    style={{ border: 0, color: 'inherit', cursor: 'pointer', textAlign: 'left' }}
                    onClick={() => navigate('kanongram-clubs', { clubId: c.id })}
                  >
                    <span className={`mini ${c.g}`} style={{ width: 36, height: 36, borderRadius: 10 }}>
                      {c.ini}
                    </span>
                    <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>{c.name}</span>
                    {c.newCount > 0 && <span className="chip mint-chip">{c.newCount} new</span>}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          {/* Center Feed */}
          <section style={{ flex: '2 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <span className="av">{state.user.initial}</span>
                <input
                  aria-label="Share something"
                  placeholder="Share a thought, review, verdict or poll"
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handlePost()}
                  style={{
                    flex: 1,
                    height: 44,
                    borderRadius: 999,
                    border: '1px solid #2D2842',
                    background: '#191626',
                    color: '#F2F2F3',
                    padding: '0 18px',
                    fontSize: 15,
                  }}
                />
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {['Verdict', 'Review', 'Poll', 'Versus', 'Vibe'].map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={`fil ${composerKind === k ? 'on' : ''}`}
                    onClick={() => {
                      if (k === 'Vibe') navigate('kanongram-vibe');
                      else if (k === 'Poll' || k === 'Versus') navigate('kanongram-arena');
                      else setComposerKind(k);
                    }}
                  >
                    {k}
                  </button>
                ))}
                {(composerKind === 'Verdict' || composerKind === 'Review') && (
                  <select
                    className="field"
                    value={composerTitle}
                    onChange={(e) => setComposerTitle(e.target.value)}
                    style={{ width: 'auto', minHeight: 36, padding: '6px 10px', fontSize: 13 }}
                  >
                    {TITLES.map((t) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </select>
                )}
                <span style={{ flex: 1 }} />
                <button type="button" className="btn mint sm" onClick={handlePost}>
                  Post
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              {['For you', 'Following', 'Clubs'].map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`fil ${feedFilter === f ? 'on' : ''}`}
                  onClick={() => setFeedFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>

            {posts.map((p) => {
              const titleObj = p.titleId ? TITLES.find((t) => t.id === p.titleId) : null;
              const tier = p.tier ? VERDICT_MAP[p.tier] : null;
              const totalVotes = p.options ? p.options.reduce((s, o) => s + o.votes, 0) : 0;
              const titleA = p.titleAId ? TITLES.find((t) => t.id === p.titleAId) : null;
              const titleB = p.titleBId ? TITLES.find((t) => t.id === p.titleBId) : null;

              return (
                <article key={p.id} className="panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <button
                      type="button"
                      className="av"
                      style={{ border: 0, color: 'inherit', cursor: 'pointer' }}
                      onClick={() => navigate('profile', { username: p.username })}
                    >
                      {p.initial}
                    </button>
                    <div style={{ flex: 1 }}>
                      <b
                        style={{ fontSize: 14, cursor: 'pointer' }}
                        onClick={() => navigate('profile', { username: p.username })}
                      >
                        {p.username}
                      </b>{' '}
                      <span className="muted" style={{ fontSize: 13 }}>
                        {p.kind === 'Verdict' && `gave a verdict · ${p.when}`}
                        {p.kind === 'Review' && `wrote a review · ${p.when}`}
                        {p.kind === 'Vibe' && `is watching · ${p.when}`}
                        {p.kind === 'Poll' && `started a poll · ${p.when}`}
                        {p.kind === 'Versus' && `started a versus · ${p.when}`}
                        {p.kind === 'Club' && `in ${p.clubName} · ${p.when}`}
                      </span>
                    </div>
                    {p.kind === 'Vibe' && <span className="chip mint-chip">Vibe</span>}
                    {p.kind === 'Poll' && <span className="chip t-none">Poll</span>}
                    {p.kind === 'Versus' && <span className="chip t-none">Versus</span>}
                    {p.kind === 'Club' && <span className="chip t-none">Club</span>}
                  </div>

                  {titleObj && (p.kind === 'Verdict' || p.kind === 'Review') && (
                    <div
                      className="cc"
                      style={{ padding: 14, cursor: 'pointer' }}
                      onClick={() => navigate('title', { id: titleObj.id })}
                    >
                      <div className={`mini ${titleObj.g}`}>{titleObj.ini}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600 }}>{titleObj.title}</div>
                        <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>
                          {titleObj.type} · {titleObj.year}
                        </div>
                      </div>
                      {tier && (
                        <span className={`chip ${tier.cls}`}>
                          <i />
                          {tier.name}
                        </span>
                      )}
                    </div>
                  )}

                  {titleObj && p.kind === 'Vibe' && (
                    <div
                      className="cc"
                      style={{ padding: 14, background: 'linear-gradient(110deg, rgba(46,242,168,.1), rgba(150,110,255,.12))' }}
                    >
                      <div className={`mini ${titleObj.g}`}>{titleObj.ini}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600 }}>{p.vibeAction} {titleObj.title}</div>
                        <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{p.vibeArea} · {p.vibeMood}</div>
                      </div>
                      <button type="button" className="btn ghost sm" onClick={() => navigate('kanongram-vibe')}>
                        See vibes
                      </button>
                    </div>
                  )}

                  {p.kind === 'Poll' && p.options && (
                    <>
                      <div style={{ fontWeight: 600, fontSize: 16 }}>{p.question}</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {p.options.map((o, idx) => {
                          const pct = totalVotes ? Math.round((o.votes / totalVotes) * 100) : 0;
                          return (
                            <button
                              key={idx}
                              type="button"
                              className={`opt ${p.votedIndex === idx ? 'mine' : ''}`}
                              onClick={() => voteFeedPoll(p.id, idx)}
                            >
                              <i style={{ width: `${pct}%` }} />
                              <span>{o.label}</span>
                              <span style={{ marginLeft: 'auto' }}>{pct}%</span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="muted" style={{ fontSize: 13 }}>
                        {totalVotes} votes · {p.endsIn}
                      </div>
                    </>
                  )}

                  {p.kind === 'Versus' && titleA && titleB && (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <div
                          className={titleA.g}
                          style={{ flex: 1, borderRadius: 14, padding: 16, minHeight: 92, display: 'flex', alignItems: 'flex-end', fontWeight: 700, cursor: 'pointer' }}
                          onClick={() => navigate('title', { id: titleA.id })}
                        >
                          {titleA.title}
                        </div>
                        <span className="h" style={{ fontSize: 20, color: '#2EF2A8' }}>VS</span>
                        <div
                          className={titleB.g}
                          style={{ flex: 1, borderRadius: 14, padding: 16, minHeight: 92, display: 'flex', alignItems: 'flex-end', fontWeight: 700, cursor: 'pointer' }}
                          onClick={() => navigate('title', { id: titleB.id })}
                        >
                          {titleB.title}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn ghost sm"
                        style={{ alignSelf: 'flex-start' }}
                        onClick={() => navigate('kanongram-arena')}
                      >
                        Vote in the Arena
                      </button>
                    </>
                  )}

                  {p.text && (
                    <p style={{ margin: 0, lineHeight: 1.6, color: '#DAD8E6' }}>{p.text}</p>
                  )}

                  {typeof p.likes === 'number' && (
                    <div style={{ display: 'flex', gap: 20, fontSize: 13, color: '#A9A7B8' }}>
                      <button
                        type="button"
                        onClick={() => toggleFeedLike(p.id)}
                        style={{
                          background: 'none',
                          border: 0,
                          color: p.liked ? '#2EF2A8' : 'inherit',
                          fontWeight: p.liked ? 600 : 400,
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        {p.liked ? 'Liked' : 'Like'} {p.likes}
                      </button>
                      <button
                        type="button"
                        onClick={() => showToast('Comments are open on the title thread')}
                        style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', padding: 0 }}
                      >
                        Comment {(p.comments || []).length}
                      </button>
                      <button
                        type="button"
                        onClick={() => showToast('Post link copied')}
                        style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', padding: 0 }}
                      >
                        Share
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </section>

          {/* Right Aside */}
          <aside style={{ flex: '1 1 300px', maxWidth: 340, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="panel" style={{ padding: 20 }}>
              <h2 className="h" style={{ fontSize: 16, marginBottom: 12 }}>Watching right now</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { id: 'naruto', g: 'g1', ini: 'NA', title: 'Naruto', count: '214 people' },
                  { id: 'frieren', g: 'g2', ini: 'FR', title: 'Frieren', count: '188 people' },
                  { id: 'dungeon-meshi', g: 'g4', ini: 'DM', title: 'Dungeon Meshi', count: '121 people' },
                ].map((w) => (
                  <div
                    key={w.id}
                    className="cc"
                    style={{ cursor: 'pointer' }}
                    onClick={() => navigate('title', { id: w.id })}
                  >
                    <div className={`mini ${w.g}`}>{w.ini}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{w.title}</div>
                      <div className="muted" style={{ fontSize: 12 }}>{w.count}</div>
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => navigate('kanongram-vibe')}
                style={{ marginTop: 14, width: '100%' }}
              >
                Open Vibe
              </button>
            </div>

            <div
              className="panel"
              style={{ padding: 20, cursor: 'pointer' }}
              onClick={() => navigate('kanongram-arena')}
            >
              <h2 className="h" style={{ fontSize: 16, marginBottom: 12 }}>Hot in the Arena</h2>
              <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.4 }}>Naruto vs Bleach</div>
              <div style={{ display: 'flex', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2, margin: '10px 0 6px' }}>
                <i style={{ width: '56%', background: '#B7A2FF' }} />
                <i style={{ width: '44%', background: '#6DB9FF' }} />
              </div>
              <div className="muted" style={{ fontSize: 12 }}>4.1k votes</div>
            </div>

            <div className="panel" style={{ padding: 20 }}>
              <h2 className="h" style={{ fontSize: 16, marginBottom: 12 }}>Clubs to join</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {suggestedClubs.map((c) => (
                  <div key={c.id} className="cc">
                    <span
                      style={{ flex: 1, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
                      onClick={() => navigate('kanongram-clubs', { clubId: c.id })}
                    >
                      {c.name}
                    </span>
                    <button
                      className="btn ghost sm"
                      type="button"
                      onClick={() => toggleClubJoin(c.id)}
                    >
                      Join
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
