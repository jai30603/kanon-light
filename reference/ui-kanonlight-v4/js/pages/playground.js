import { TITLES } from '../data.js';
import { ICONS } from '../icons.js';
import { store, showToast, openModal } from '../store.js';
import { headerHtml, esc } from '../components.js';

let pgActivity = 'all'; // 'all' | 'whatif' | 'battle' | 'theory'
let pgSort = 'trending'; // 'trending' | 'latest' | 'discussed'
let pgUniverse = 'all';
let pgHideSpoilers = false;
const revealedSpoilers = new Set();

const TYPE_META = {
  whatif: { label: 'What If', cls: 't-solid', sub: 'Hypothetical scenario', cardCls: 'pg-whatif' },
  battle: { label: 'Battle Lab', cls: 'mint-chip', sub: 'Matchup debate', cardCls: 'pg-battle' },
  theory: { label: 'Theory Hub', cls: 't-master', sub: 'Editorial theory', cardCls: 'pg-theory' }
};

export function renderPlayground(sub = null, param = null) {
  if (sub === 'post' && param) {
    return renderPlaygroundDetail(param);
  }
  if (sub && ['whatif', 'battle', 'theory'].includes(sub)) {
    pgActivity = sub;
  }

  const allPosts = store.getPlaygroundPosts();
  const visiblePosts = allPosts.filter((p) => !p.hidden);
  const universes = ['all', ...new Set(visiblePosts.map((p) => p.anime.split('·')[0].trim()))];

  let list = visiblePosts.filter((p) => {
    if (pgActivity !== 'all' && p.type !== pgActivity) return false;
    if (pgUniverse !== 'all' && !p.anime.toLowerCase().includes(pgUniverse.toLowerCase())) return false;
    if (pgHideSpoilers && p.spoiler) return false;
    return true;
  });

  if (pgSort === 'latest') {
    list = [...list].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  } else if (pgSort === 'discussed') {
    list = [...list].sort((a, b) => (b.comments?.length || 0) - (a.comments?.length || 0));
  } else {
    list = [...list].sort((a, b) => {
      const featDiff = (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
      if (featDiff !== 0) return featDiff;
      const scoreA = (a.likes || 0) + (a.comments?.length || 0) * 2;
      const scoreB = (b.likes || 0) + (b.comments?.length || 0) * 2;
      return scoreB - scoreA;
    });
  }

  const cfg = store.state.playgroundConfig;
  const counts = {
    all: visiblePosts.length,
    whatif: visiblePosts.filter((p) => p.type === 'whatif').length,
    battle: visiblePosts.filter((p) => p.type === 'battle').length,
    theory: visiblePosts.filter((p) => p.type === 'theory').length
  };

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('playground')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        <!-- Hero -->
        <section class="pg-hero" style="margin-bottom:24px">
          <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:center;justify-content:space-between">
            <div style="max-width:640px">
              <div class="eyebrow">KANON LIGHT / COMMUNITY</div>
              <h1 class="h" style="font-size:44px;font-weight:800;line-height:1.06;margin-top:8px">FAN PLAYGROUND</h1>
              <p class="muted" style="margin:10px 0 0;font-size:16px;line-height:1.55">Your imagination. Your theories. Your battles. Step beyond the story and explore what could have been.</p>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
              <button type="button" class="btn ghost sm" id="pg-mod-settings-btn" title="Moderation & Activity Settings">Moderation</button>
              <button type="button" class="btn mint glow" id="pg-create-btn">${ICONS.plus}Create Something</button>
            </div>
          </div>
        </section>

        <!-- Activity Navigation + Discovery Controls -->
        <section style="display:flex;flex-wrap:wrap;gap:14px;justify-content:space-between;align-items:center;margin-bottom:24px">
          <nav class="sub" aria-label="Playground activities">
            <button type="button" class="${pgActivity === 'all' ? 'on' : ''}" data-pg-act="all">All Activities <span class="muted" style="margin-left:6px;font-size:13px">${counts.all}</span></button>
            ${cfg.whatif ? `<button type="button" class="${pgActivity === 'whatif' ? 'on' : ''}" data-pg-act="whatif">What If <span class="muted" style="margin-left:6px;font-size:13px">${counts.whatif}</span></button>` : ''}
            ${cfg.battle ? `<button type="button" class="${pgActivity === 'battle' ? 'on' : ''}" data-pg-act="battle">Battle Lab <span class="muted" style="margin-left:6px;font-size:13px">${counts.battle}</span></button>` : ''}
            ${cfg.theory ? `<button type="button" class="${pgActivity === 'theory' ? 'on' : ''}" data-pg-act="theory">Theory Hub <span class="muted" style="margin-left:6px;font-size:13px">${counts.theory}</span></button>` : ''}
          </nav>

          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <div style="display:flex;gap:6px" role="group" aria-label="Sort feed">
              ${[['trending', 'Trending'], ['latest', 'Latest'], ['discussed', 'Most Discussed']].map(([k, lbl]) => `
                <button type="button" class="fil ${pgSort === k ? 'on' : ''}" data-pg-sort="${k}">${lbl}</button>
              `).join('')}
            </div>
            <select id="pg-universe-sel" class="field" style="width:auto;min-height:36px;padding:6px 12px" aria-label="Filter by anime universe">
              ${universes.map((u) => `<option value="${esc(u)}" ${pgUniverse === u ? 'selected' : ''}>${u === 'all' ? 'All universes' : esc(u)}</option>`).join('')}
            </select>
            <button type="button" class="fil ${pgHideSpoilers ? 'on' : ''}" id="pg-spoiler-filter" aria-pressed="${pgHideSpoilers}">Hide spoilers</button>
          </div>
        </section>

        <!-- Main Layout: Feed + Compact Sidebar -->
        <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start">
          <section style="flex:2 1 640px;min-width:0;display:flex;flex-direction:column;gap:18px">
            ${list.length ? list.map((p) => renderPlaygroundCard(p)).join('') : `
              <div class="panel" style="text-align:center;padding:44px 24px">
                <div class="h" style="font-size:20px;margin-bottom:8px">No posts match these filters</div>
                <p class="muted" style="margin:0 0 18px">Try switching activity tabs or start the first discussion.</p>
                <button type="button" class="btn mint" id="pg-empty-create">Create Something</button>
              </div>
            `}
          </section>

          <aside style="flex:1 1 280px;max-width:340px;min-width:250px;display:flex;flex-direction:column;gap:16px">
            <div class="panel">
              <div class="eyebrow" style="margin-bottom:10px">Three ways to play</div>
              <div style="display:flex;flex-direction:column;gap:10px">
                <button type="button" class="cc" data-pg-act="whatif" style="width:100%;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer">
                  <span class="chip t-solid">What If</span>
                  <span class="muted" style="font-size:13px;flex:1">Alternate timelines &amp; choices</span>
                </button>
                <button type="button" class="cc" data-pg-act="battle" style="width:100%;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer">
                  <span class="chip mint-chip">Battle Lab</span>
                  <span class="muted" style="font-size:13px;flex:1">Matchups, conditions &amp; votes</span>
                </button>
                <button type="button" class="cc" data-pg-act="theory" style="width:100%;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer">
                  <span class="chip t-master">Theory Hub</span>
                  <span class="muted" style="font-size:13px;flex:1">Lore &amp; deep interpretations</span>
                </button>
              </div>
            </div>

            <div class="panel">
              <h2 class="h" style="font-size:17px;margin-bottom:10px">Community guidelines</h2>
              <ul style="margin:0;padding:0 0 0 18px;display:flex;flex-direction:column;gap:8px;font-size:13px;line-height:1.5;color:#DAD8E6">
                <li>Mark manga or late-arc plot points with the spoiler toggle.</li>
                <li>Battle Lab votes are for fun—back up your pick in the comments.</li>
                <li>Text and structured cards only in V1 (no image uploads).</li>
              </ul>
            </div>
          </aside>
        </div>
      </main>
    </div>
  `;
}

function renderPlaygroundCard(p) {
  const meta = TYPE_META[p.type] || TYPE_META.whatif;
  const liked = store.state.playgroundLikes.includes(p.id);
  const likeCount = (p.likes || 0) + (liked ? 1 : 0);
  const isSpoilerConcealed = p.spoiler && !revealedSpoilers.has(p.id);

  const header = `
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
      <a href="#/profile/${esc(p.author)}" style="display:inline-flex;align-items:center;gap:8px">
        <span class="av" style="width:32px;height:32px;font-size:12px">${esc(p.author.charAt(0).toUpperCase())}</span>
        <span style="font-weight:600;font-size:14px">${esc(p.author)}</span>
      </a>
      <span class="muted" style="font-size:13px">· ${esc(p.createdAt)}</span>
      <span style="flex:1"></span>
      ${p.featured ? `<span class="chip t-goated">Featured</span>` : ''}
      ${p.spoiler ? `<span class="chip t-warn">Spoilers</span>` : ''}
      <span class="chip ${meta.cls}">${meta.label}</span>
    </div>
  `;

  const bodyContent = isSpoilerConcealed
    ? `
      <div class="pg-spoiler-box">
        <div>
          <div style="font-weight:600;font-size:14px;color:#F5AA74">Spoiler-sensitive content</div>
          <div class="muted" style="font-size:13px;margin-top:2px">This ${meta.label} post contains plot details for ${esc(p.anime)}.</div>
        </div>
        <button type="button" class="btn ghost sm" data-reveal-spoiler="${esc(p.id)}">Reveal spoiler</button>
      </div>
    `
    : `<p style="margin:0;font-size:15px;line-height:1.6;color:#DAD8E6">${esc(p.description)}</p>`;

  let specificMiddle = '';
  if (p.type === 'battle' && p.charA && p.charB) {
    const myVote = store.state.playgroundVotes[p.id] || null;
    const va = (p.votesA || 0) + (myVote === 'a' ? 1 : 0);
    const vb = (p.votesB || 0) + (myVote === 'b' ? 1 : 0);
    const total = va + vb || 1;
    const pctA = Math.round((va / total) * 100);
    const pctB = 100 - pctA;

    specificMiddle = `
      <div class="pg-vs-grid">
        <button type="button" class="pg-fighter ${myVote === 'a' ? 'voted' : ''}" data-pg-vote="${esc(p.id)}:a" aria-pressed="${myVote === 'a'}">
          <span class="mini ${p.charA.g}" style="width:44px;height:52px">${esc(p.charA.ini)}</span>
          <div style="min-width:0;flex:1">
            <div style="font-weight:700;font-size:15px">${esc(p.charA.name)}</div>
            <div class="muted" style="font-size:12px;margin-top:2px">${esc(p.charA.universe)}</div>
          </div>
          ${myVote ? `<span style="font-family:'Sora',sans-serif;font-weight:700;font-size:14px;color:#C9B8FF">${pctA}%</span>` : ''}
        </button>

        <div class="pg-vs-badge">VS</div>

        <button type="button" class="pg-fighter ${myVote === 'b' ? 'voted' : ''}" data-pg-vote="${esc(p.id)}:b" aria-pressed="${myVote === 'b'}">
          <span class="mini ${p.charB.g}" style="width:44px;height:52px">${esc(p.charB.ini)}</span>
          <div style="min-width:0;flex:1">
            <div style="font-weight:700;font-size:15px">${esc(p.charB.name)}</div>
            <div class="muted" style="font-size:12px;margin-top:2px">${esc(p.charB.universe)}</div>
          </div>
          ${myVote ? `<span style="font-family:'Sora',sans-serif;font-weight:700;font-size:14px;color:#86CBFF">${pctB}%</span>` : ''}
        </button>
      </div>
      ${myVote ? `
        <div>
          <div style="display:flex;height:8px;border-radius:4px;overflow:hidden;gap:2px"><i style="width:${pctA}%;background:#B7A2FF"></i><i style="width:${pctB}%;background:#6DB9FF"></i></div>
          <div class="muted" style="font-size:12px;margin-top:6px">${total.toLocaleString('en-US')} community votes · You backed ${esc(myVote === 'a' ? p.charA.name : p.charB.name)}</div>
        </div>
      ` : ''}
      ${p.conditions ? `<div class="muted" style="font-size:13px"><b>Conditions:</b> ${esc(p.conditions)}</div>` : ''}
    `;
  }

  return `
    <article class="pg-card ${meta.cardCls} ${p.featured ? 'pg-featured' : ''} ${p.hidden ? 'pg-hidden-post' : ''}">
      ${header}
      <div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px">
          <span class="chip t-none" style="height:22px;font-size:11px">${esc(p.anime)}</span>
          ${p.type === 'whatif' ? `<span class="muted" style="font-size:12px">${meta.sub}</span>` : ''}
          ${p.type === 'theory' && p.classification ? `<span class="chip t-master" style="height:22px;font-size:11px">${esc(p.classification)}</span>` : ''}
        </div>
        <a href="#/playground/post/${esc(p.id)}" class="h" style="display:block;font-size:21px;font-weight:700;line-height:1.3">${esc(p.title)}</a>
      </div>

      ${specificMiddle}
      ${bodyContent}

      ${p.tags?.length ? `
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${p.tags.map((tg) => `<span class="chip t-none" style="height:24px;font-size:11px">#${esc(tg)}</span>`).join('')}
        </div>
      ` : ''}

      <div class="act-bar" style="padding-top:4px;border-top:1px solid #221E33">
        <button type="button" class="act-btn ${liked ? 'liked' : ''}" data-pg-like="${esc(p.id)}">${liked ? 'Liked' : 'Like'} ${likeCount}</button>
        <a class="act-btn" href="#/playground/post/${esc(p.id)}">Comments ${p.comments?.length || 0}</a>
        <button type="button" class="act-btn" data-share-text="${esc(p.title)}">Share</button>
        <span style="flex:1"></span>
        <button type="button" class="act-btn" data-pg-report="${esc(p.id)}">Report</button>
        <button type="button" class="act-btn" data-pg-moderate="${esc(p.id)}">Moderate</button>
      </div>
    </article>
  `;
}

function renderPlaygroundDetail(postId) {
  const p = store.getPlaygroundPost(postId);
  if (!p) {
    return `
      <div style="width:100%;min-height:100vh;background:#0B0A12">
        ${headerHtml('playground')}
        <main class="wrap" style="padding-top:48px">
          <div class="panel" style="text-align:center;padding:48px">
            <h1 class="h" style="font-size:24px;margin-bottom:10px">Post not found</h1>
            <a class="btn mint" href="#/playground">Back to Fan Playground</a>
          </div>
        </main>
      </div>
    `;
  }

  const meta = TYPE_META[p.type] || TYPE_META.whatif;
  const liked = store.state.playgroundLikes.includes(p.id);
  const likeCount = (p.likes || 0) + (liked ? 1 : 0);
  const isSpoilerConcealed = p.spoiler && !revealedSpoilers.has(p.id);

  let battleBlock = '';
  if (p.type === 'battle' && p.charA && p.charB) {
    const myVote = store.state.playgroundVotes[p.id] || null;
    const va = (p.votesA || 0) + (myVote === 'a' ? 1 : 0);
    const vb = (p.votesB || 0) + (myVote === 'b' ? 1 : 0);
    const total = va + vb || 1;
    const pctA = Math.round((va / total) * 100);
    const pctB = 100 - pctA;

    battleBlock = `
      <div class="pg-vs-grid" style="margin:8px 0">
        <button type="button" class="pg-fighter ${myVote === 'a' ? 'voted' : ''}" data-pg-vote="${esc(p.id)}:a" aria-pressed="${myVote === 'a'}">
          <span class="mini ${p.charA.g}" style="width:52px;height:64px">${esc(p.charA.ini)}</span>
          <div style="flex:1"><div style="font-weight:700;font-size:17px">${esc(p.charA.name)}</div><div class="muted" style="font-size:13px">${esc(p.charA.universe)}</div></div>
          <span style="font-family:'Sora',sans-serif;font-weight:800;color:#C9B8FF">${pctA}%</span>
        </button>
        <div class="pg-vs-badge" style="font-size:22px">VS</div>
        <button type="button" class="pg-fighter ${myVote === 'b' ? 'voted' : ''}" data-pg-vote="${esc(p.id)}:b" aria-pressed="${myVote === 'b'}">
          <span class="mini ${p.charB.g}" style="width:52px;height:64px">${esc(p.charB.ini)}</span>
          <div style="flex:1"><div style="font-weight:700;font-size:17px">${esc(p.charB.name)}</div><div class="muted" style="font-size:13px">${esc(p.charB.universe)}</div></div>
          <span style="font-family:'Sora',sans-serif;font-weight:800;color:#86CBFF">${pctB}%</span>
        </button>
      </div>
      <div style="display:flex;height:10px;border-radius:5px;overflow:hidden;gap:2px"><i style="width:${pctA}%;background:#B7A2FF"></i><i style="width:${pctB}%;background:#6DB9FF"></i></div>
      <div class="muted" style="font-size:13px">${total.toLocaleString('en-US')} votes · ${p.conditions ? 'Conditions: ' + esc(p.conditions) : 'Standard rules'}</div>
    `;
  }

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('playground')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:920px">
        <div style="margin-bottom:18px">
          <a href="#/playground" class="muted" style="font-size:14px;font-weight:600">← Back to Fan Playground</a>
        </div>

        <article class="pg-card ${meta.cardCls}" style="padding:28px">
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
            <a href="#/profile/${esc(p.author)}" style="display:inline-flex;align-items:center;gap:10px">
              <span class="av">${esc(p.author.charAt(0).toUpperCase())}</span>
              <div>
                <div style="font-weight:700;font-size:15px">${esc(p.author)}</div>
                <div class="muted" style="font-size:12px">${esc(p.createdAt)}</div>
              </div>
            </a>
            <span style="flex:1"></span>
            ${p.featured ? `<span class="chip t-goated">Featured</span>` : ''}
            ${p.spoiler ? `<span class="chip t-warn">Spoilers</span>` : ''}
            <span class="chip ${meta.cls}">${meta.label}</span>
          </div>

          <div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px">
              <span class="chip t-none">${esc(p.anime)}</span>
              ${p.classification ? `<span class="chip t-master">${esc(p.classification)}</span>` : ''}
            </div>
            <h1 class="h" style="font-size:32px;font-weight:800;line-height:1.15">${esc(p.title)}</h1>
          </div>

          ${battleBlock}

          ${isSpoilerConcealed ? `
            <div class="pg-spoiler-box">
              <div>
                <div style="font-weight:600;font-size:15px;color:#F5AA74">Spoiler-sensitive discussion</div>
                <div class="muted" style="font-size:13px;margin-top:2px">Click reveal to read the full ${meta.label.toLowerCase()} description.</div>
              </div>
              <button type="button" class="btn ghost sm" data-reveal-spoiler="${esc(p.id)}">Reveal spoiler</button>
            </div>
          ` : `<p style="margin:0;font-size:16px;line-height:1.7;color:#DAD8E6">${esc(p.description)}</p>`}

          ${p.tags?.length ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              ${p.tags.map((tg) => `<span class="chip t-none">#${esc(tg)}</span>`).join('')}
            </div>
          ` : ''}

          <div class="act-bar" style="padding-top:10px;border-top:1px solid #221E33">
            <button type="button" class="act-btn ${liked ? 'liked' : ''}" data-pg-like="${esc(p.id)}">${liked ? 'Liked' : 'Like'} ${likeCount}</button>
            <span class="act-btn">${p.comments?.length || 0} comments</span>
            <button type="button" class="act-btn" data-share-text="${esc(p.title)}">Share</button>
            <span style="flex:1"></span>
            <button type="button" class="act-btn" data-pg-report="${esc(p.id)}">Report</button>
            <button type="button" class="act-btn" data-pg-moderate="${esc(p.id)}">Moderate</button>
          </div>
        </article>

        <!-- One-level Comments -->
        <section class="panel" style="margin-top:22px">
          <h2 class="h" style="font-size:20px;margin-bottom:14px">Comments (${p.comments?.length || 0})</h2>
          <div style="display:flex;gap:10px;margin-bottom:18px;flex-wrap:wrap">
            <input id="pg-comment-in" class="in" placeholder="Share your take..." style="flex:1;min-width:220px;height:44px">
            <button type="button" class="btn mint" id="pg-comment-submit" data-post-id="${esc(p.id)}">Post comment</button>
          </div>

          <div>
            ${p.comments?.length ? p.comments.map((c) => `
              <div class="pg-comment">
                <a href="#/profile/${esc(c.user)}" class="av" style="width:32px;height:32px;font-size:12px">${esc(c.user.charAt(0).toUpperCase())}</a>
                <div style="flex:1;min-width:0">
                  <div style="display:flex;gap:8px;align-items:baseline">
                    <a href="#/profile/${esc(c.user)}" style="font-weight:600;font-size:14px">${esc(c.user)}</a>
                    <span class="muted" style="font-size:12px">${esc(c.when)}</span>
                  </div>
                  <p style="margin:4px 0 0;font-size:14px;line-height:1.55;color:#DAD8E6">${esc(c.text)}</p>
                </div>
              </div>
            `).join('') : `<div class="muted" style="font-size:14px;padding:8px 0">No comments yet. Start the discussion above.</div>`}
          </div>
        </section>
      </main>
    </div>
  `;
}

function openCreateModal() {
  let activeType = pgActivity === 'all' ? 'whatif' : pgActivity;
  const animeOptions = ['Naruto', 'Jujutsu Kaisen', 'One Piece', 'Death Note', 'Vinland Saga', 'Attack on Titan', 'Bleach', 'Berserk', 'Frieren'];

  const renderModalBody = () => `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
      <h3 class="h" style="font-size:22px">Create Something</h3>
      <button type="button" class="btn ghost sm" data-close-modal>Close</button>
    </div>

    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px" role="tablist" aria-label="Activity type">
      ${[['whatif', 'What If'], ['battle', 'Battle Lab'], ['theory', 'Theory Hub']].map(([k, lbl]) => `
        <button type="button" class="tab ${activeType === k ? 'on' : ''}" data-create-type="${k}">${lbl}</button>
      `).join('')}
    </div>

    <div id="pg-create-fields" style="display:flex;flex-direction:column;gap:14px">
      ${activeType === 'whatif' ? `
        <div><label class="lbl">Scenario title</label><input id="pg-f-title" class="in" placeholder="What if Gojo had been present during Shibuya?"></div>
        <div><label class="lbl">Anime / universe</label><select id="pg-f-anime" class="field">${animeOptions.map((a) => `<option>${a}</option>`).join('')}</select></div>
        <div><label class="lbl">Scenario description</label><textarea id="pg-f-desc" class="field" rows="4" placeholder="Describe how the story diverges..."></textarea></div>
      ` : activeType === 'battle' ? `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div><label class="lbl">Character A</label><input id="pg-f-ca" class="in" placeholder="Satoru Gojo"></div>
          <div><label class="lbl">Character A universe</label><input id="pg-f-ua" class="in" placeholder="Jujutsu Kaisen"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div><label class="lbl">Character B</label><input id="pg-f-cb" class="in" placeholder="Madara Uchiha"></div>
          <div><label class="lbl">Character B universe</label><input id="pg-f-ub" class="in" placeholder="Naruto"></div>
        </div>
        <div><label class="lbl">Battle conditions</label><input id="pg-f-cond" class="in" placeholder="Standard intel · Neutral terrain"></div>
        <div><label class="lbl">Scenario / debate prompt</label><textarea id="pg-f-desc" class="field" rows="3" placeholder="Explain the win conditions or key matchup questions..."></textarea></div>
      ` : `
        <div><label class="lbl">Theory title</label><input id="pg-f-title" class="in" placeholder="What is the real meaning behind..."></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div><label class="lbl">Anime</label><select id="pg-f-anime" class="field">${animeOptions.map((a) => `<option>${a}</option>`).join('')}</select></div>
          <div><label class="lbl">Classification (optional)</label><select id="pg-f-class" class="field"><option>Lore</option><option>Foreshadowing</option><option>Character</option><option>Prediction</option></select></div>
        </div>
        <div><label class="lbl">Theory description</label><textarea id="pg-f-desc" class="field" rows="4" placeholder="Lay out your evidence and interpretation..."></textarea></div>
        <div><label class="lbl">Tags (comma separated)</label><input id="pg-f-tags" class="in" placeholder="Void Century, Foreshadowing"></div>
      `}

      <label style="display:flex;align-items:center;gap:10px;font-size:14px">
        <input id="pg-f-spoiler" type="checkbox" style="width:18px;height:18px;accent-color:#2EF2A8">
        Contains spoilers
      </label>

      <button type="button" class="btn mint lg" id="pg-f-submit">Publish to Fan Playground</button>
    </div>
  `;

  openModal(renderModalBody(), (modalRoot, close) => {
    const wireModal = () => {
      modalRoot.querySelectorAll('[data-create-type]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeType = btn.dataset.createType;
          modalRoot.querySelector('.modal-card').innerHTML = renderModalBody();
          modalRoot.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', close));
          wireModal();
        });
      });

      modalRoot.querySelector('#pg-f-submit')?.addEventListener('click', () => {
        const desc = modalRoot.querySelector('#pg-f-desc')?.value.trim();
        const spoiler = !!modalRoot.querySelector('#pg-f-spoiler')?.checked;
        const author = store.state.user?.username || 'jail';

        if (!desc) { showToast('Please add a description'); return; }

        let newPost = null;
        if (activeType === 'battle') {
          const ca = modalRoot.querySelector('#pg-f-ca')?.value.trim();
          const ua = modalRoot.querySelector('#pg-f-ua')?.value.trim() || 'Anime';
          const cb = modalRoot.querySelector('#pg-f-cb')?.value.trim();
          const ub = modalRoot.querySelector('#pg-f-ub')?.value.trim() || 'Anime';
          const cond = modalRoot.querySelector('#pg-f-cond')?.value.trim() || 'Standard rules';
          if (!ca || !cb) { showToast('Enter both Character A and Character B'); return; }
          newPost = {
            id: 'pg-' + Date.now(),
            type: 'battle',
            title: `${ca} vs ${cb}`,
            anime: ua === ub ? ua : `${ua} · ${ub}`,
            charA: { name: ca, universe: ua, ini: ca.slice(0, 2).toUpperCase(), g: 'g5' },
            charB: { name: cb, universe: ub, ini: cb.slice(0, 2).toUpperCase(), g: 'g3' },
            conditions: cond,
            description: desc,
            author,
            createdAt: 'Just now',
            timestamp: Date.now(),
            votesA: 1,
            votesB: 0,
            likes: 0,
            spoiler,
            tags: ['Battle Lab', ua],
            comments: []
          };
        } else {
          const title = modalRoot.querySelector('#pg-f-title')?.value.trim();
          const anime = modalRoot.querySelector('#pg-f-anime')?.value || 'Naruto';
          if (!title) { showToast('Enter a title'); return; }
          const rawTags = modalRoot.querySelector('#pg-f-tags')?.value || '';
          const tags = rawTags.split(',').map((s) => s.trim()).filter(Boolean);
          newPost = {
            id: 'pg-' + Date.now(),
            type: activeType,
            title,
            anime,
            classification: activeType === 'theory' ? modalRoot.querySelector('#pg-f-class')?.value : undefined,
            description: desc,
            author,
            createdAt: 'Just now',
            timestamp: Date.now(),
            likes: 0,
            spoiler,
            tags: tags.length ? tags : [activeType === 'whatif' ? 'What If' : 'Theory'],
            comments: []
          };
        }

        store.update((s) => { s.playgroundCustomPosts.unshift(newPost); });
        pgActivity = activeType;
        close();
        showToast('Published to Fan Playground');
      });
    };
    wireModal();
  });
}

export function bindPlayground(root, rerender) {
  root.querySelectorAll('[data-pg-act]').forEach((b) => {
    b.addEventListener('click', () => {
      pgActivity = b.dataset.pgAct;
      rerender();
    });
  });

  root.querySelectorAll('[data-pg-sort]').forEach((b) => {
    b.addEventListener('click', () => {
      pgSort = b.dataset.pgSort;
      rerender();
    });
  });

  root.querySelector('#pg-universe-sel')?.addEventListener('change', (e) => {
    pgUniverse = e.target.value;
    rerender();
  });

  root.querySelector('#pg-spoiler-filter')?.addEventListener('click', () => {
    pgHideSpoilers = !pgHideSpoilers;
    rerender();
  });

  root.querySelector('#pg-create-btn')?.addEventListener('click', openCreateModal);
  root.querySelector('#pg-empty-create')?.addEventListener('click', openCreateModal);

  root.querySelectorAll('[data-reveal-spoiler]').forEach((b) => {
    b.addEventListener('click', () => {
      revealedSpoilers.add(b.dataset.revealSpoiler);
      rerender();
    });
  });

  root.querySelectorAll('[data-pg-like]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.pgLike;
      store.update((s) => {
        const idx = s.playgroundLikes.indexOf(id);
        if (idx >= 0) s.playgroundLikes.splice(idx, 1);
        else s.playgroundLikes.push(id);
      });
    });
  });

  root.querySelectorAll('[data-pg-vote]').forEach((b) => {
    b.addEventListener('click', () => {
      const [id, side] = b.dataset.pgVote.split(':');
      store.update((s) => {
        s.playgroundVotes[id] = s.playgroundVotes[id] === side ? null : side;
      });
    });
  });

  root.querySelector('#pg-comment-submit')?.addEventListener('click', (e) => {
    const pid = e.currentTarget.dataset.postId;
    const inp = root.querySelector('#pg-comment-in');
    const txt = inp?.value.trim();
    if (!txt) { showToast('Write a comment first'); return; }
    store.update((s) => {
      s.playgroundComments[pid] = s.playgroundComments[pid] || [];
      s.playgroundComments[pid].push({
        id: 'pgc-' + Date.now(),
        user: s.user?.username || 'jail',
        when: 'Just now',
        text: txt
      });
    });
    showToast('Comment posted');
  });

  root.querySelectorAll('[data-pg-report]').forEach((b) => {
    b.addEventListener('click', () => {
      showToast('Post reported for moderation review');
    });
  });

  root.querySelectorAll('[data-pg-moderate]').forEach((b) => {
    b.addEventListener('click', () => {
      const pid = b.dataset.pgModerate;
      const post = store.getPlaygroundPost(pid);
      if (!post) return;
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <h3 class="h" style="font-size:20px">Moderation actions</h3>
          <button type="button" class="btn ghost sm" data-close-modal>Close</button>
        </div>
        <div class="muted" style="font-size:13px;margin-bottom:16px">${esc(post.title)}</div>
        <div style="display:flex;flex-direction:column;gap:10px">
          <button type="button" class="btn ghost" id="mod-feature">${post.featured ? 'Unfeature post' : 'Feature post'}</button>
          <button type="button" class="btn ghost" id="mod-hide">${post.hidden ? 'Unhide post' : 'Hide post'}</button>
          <button type="button" class="btn ghost" id="mod-delete" style="color:#F07478;border-color:rgba(240,116,120,.4)">Delete post</button>
        </div>
      `, (m, close) => {
        m.querySelector('#mod-feature')?.addEventListener('click', () => {
          store.update((s) => {
            const idx = s.playgroundFeatured.indexOf(pid);
            if (idx >= 0) s.playgroundFeatured.splice(idx, 1);
            else s.playgroundFeatured.push(pid);
          });
          close();
          showToast(post.featured ? 'Removed from featured' : 'Post featured');
        });
        m.querySelector('#mod-hide')?.addEventListener('click', () => {
          store.update((s) => {
            const idx = s.playgroundHidden.indexOf(pid);
            if (idx >= 0) s.playgroundHidden.splice(idx, 1);
            else s.playgroundHidden.push(pid);
          });
          close();
          showToast(post.hidden ? 'Post unhidden' : 'Post hidden');
        });
        m.querySelector('#mod-delete')?.addEventListener('click', () => {
          store.update((s) => {
            if (!s.playgroundDeleted.includes(pid)) s.playgroundDeleted.push(pid);
          });
          close();
          showToast('Post deleted');
          location.hash = '#/playground';
        });
      });
    });
  });

  root.querySelector('#pg-mod-settings-btn')?.addEventListener('click', () => {
    const cfg = store.state.playgroundConfig;
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <h3 class="h" style="font-size:20px">Admin: Activity types</h3>
        <button type="button" class="btn ghost sm" data-close-modal>Close</button>
      </div>
      <p class="muted" style="margin:0 0 14px;font-size:13px">Independently enable or disable Fan Playground V1 activities.</p>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${[['whatif', 'What If'], ['battle', 'Battle Lab'], ['theory', 'Theory Hub']].map(([k, lbl]) => `
          <div class="sw">
            <span>${lbl}</span>
            <button type="button" class="tg ${cfg[k] ? 'on' : ''}" data-cfg-toggle="${k}" aria-checked="${cfg[k]}"></button>
          </div>
        `).join('')}
      </div>
    `, (m) => {
      m.querySelectorAll('[data-cfg-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.cfgToggle;
          store.update((s) => { s.playgroundConfig[key] = !s.playgroundConfig[key]; });
          btn.classList.toggle('on');
          if (pgActivity === key && !store.state.playgroundConfig[key]) pgActivity = 'all';
        });
      });
    });
  });
}
