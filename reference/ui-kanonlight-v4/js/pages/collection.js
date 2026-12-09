import { TIERS, TIER_ORDER } from '../data.js';
import { ICONS } from '../icons.js';
import { store, showToast } from '../store.js';
import { headerHtml, chipHtml, esc } from '../components.js';

let colFilterType = 'all';
let colSort = 'order';

export function renderCollectionPage(colId) {
  const col = store.getCollection(colId);
  const liked = store.state.likedCollections.includes(col.id);
  const followed = store.state.followedCollections.includes(col.id);
  const followingCurator = store.state.followedUsers.includes(col.by);

  const resolved = col.items.map((it, idx) => ({
    n: idx + 1,
    note: it.note,
    title: store.getTitle(it.titleId)
  }));

  const types = ['all', 'Anime', 'Manga', 'Manhwa', 'Novel'];
  let items = colFilterType === 'all' ? resolved : resolved.filter((x) => x.title.type === colFilterType);
  if (colSort === 'tier') items = [...items].sort((a, b) => TIER_ORDER.indexOf(a.title.tier) - TIER_ORDER.indexOf(b.title.tier));
  else if (colSort === 'newest') items = [...items].sort((a, b) => b.title.year - a.title.year);

  const similar = store.getAllCollections().filter((c) => c.id !== col.id).slice(0, 3);

  return `
    <div style="width:100%;background:#0B0A12">
      ${headerHtml('collections')}
      <main>
        <section style="background:radial-gradient(900px 420px at 15% 0%,rgba(150,110,255,.3),transparent 60%),linear-gradient(180deg,#171230,#0B0A12)">
          <div class="wrap" style="padding-top:28px;padding-bottom:40px">
            <div class="muted" style="font-size:13px;margin-bottom:20px"><a href="#/collections">Collections</a> / ${esc(col.title)}</div>
            <div style="display:flex;flex-wrap:wrap;gap:40px;align-items:flex-end">
              <div class="mosaic-lg">
                ${col.mosaic.map((g, idx) => `<div class="${g}">${esc(col.mosaicIni?.[idx] || '')}</div>`).join('')}
              </div>
              <div style="flex:1 1 520px;min-width:0;display:flex;flex-direction:column;gap:16px">
                <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
                  <span class="chip t-none">Public collection</span>
                  <span class="muted" style="font-size:14px">${col.items.length} titles · Updated ${esc(col.updated)}</span>
                </div>
                <h1 class="h" style="font-size:52px;line-height:1.05;font-weight:800">${esc(col.title)}</h1>
                <p class="muted" style="margin:0;font-size:17px;line-height:1.6;max-width:640px">${esc(col.desc)}</p>
                <a href="#/profile/${esc(col.by)}" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
                  <span style="width:40px;height:40px;border-radius:50%;background:#2D2842;display:grid;place-items:center;font-weight:700">${esc(col.by.charAt(0).toUpperCase())}</span>
                  <div>
                    <div style="font-size:15px;font-weight:600">Curated by ${esc(col.by)}</div>
                    <div class="muted" style="font-size:13px">Taste match with you: 92% (sample)</div>
                  </div>
                </a>
                <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:4px">
                  <button type="button" class="btn ${liked ? 'on' : 'ghost'}" id="col-like-btn" aria-pressed="${liked}">${ICONS.heart}${liked ? `Liked ${col.likes + 1}` : `Like ${col.likes}`}</button>
                  <button type="button" class="btn ${followed ? 'on' : 'ghost'}" id="col-follow-btn" aria-pressed="${followed}">${ICONS.bookmark}${followed ? 'Following' : 'Follow collection'}</button>
                  <button type="button" class="btn ghost" data-share-text="${esc(col.title)}">${ICONS.share}Share</button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="wrap" style="padding-top:32px">
          <div class="panel" style="display:flex;flex-wrap:wrap;gap:24px;align-items:center;justify-content:space-between">
            <div style="flex:1 1 420px;min-width:0">
              <h2 class="h" style="font-size:18px;margin-bottom:4px">Mood of this collection</h2>
              <div class="muted" style="font-size:13px">How the community rated these titles overall (sample)</div>
            </div>
            <div style="flex:2 1 520px;min-width:0">
              <div style="display:flex;height:14px;border-radius:7px;overflow:hidden;gap:2px">
                ${col.mood.map((m) => `<i style="width:${m.pct}%;background:${m.color}"></i>`).join('')}
              </div>
              <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:10px;font-size:12px" class="muted">
                ${col.mood.map((m) => `<span>${esc(m.label)} ${m.pct}%</span>`).join('')}
              </div>
            </div>
          </div>
        </section>

        <section class="wrap" style="padding-top:32px">
          <div style="display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between;align-items:center;margin-bottom:24px">
            <div style="display:flex;gap:8px;flex-wrap:wrap" role="group" aria-label="Filter by type">
              ${types.map((tp) => {
                const count = tp === 'all' ? resolved.length : resolved.filter((x) => x.title.type === tp).length;
                return `<button type="button" class="fil ${colFilterType === tp ? 'on' : ''}" data-col-type="${tp}">${tp === 'all' ? 'All' : tp} <span>${count}</span></button>`;
              }).join('')}
            </div>
            <label class="muted" style="display:flex;align-items:center;gap:8px;font-size:13px">Sort
              <select id="col-sort" class="field" style="width:auto">
                <option value="order" ${colSort === 'order' ? 'selected' : ''}>Curator order</option>
                <option value="tier" ${colSort === 'tier' ? 'selected' : ''}>Highest verdict</option>
                <option value="newest" ${colSort === 'newest' ? 'selected' : ''}>Newest</option>
              </select>
            </label>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:28px 22px">
            ${items.map((it) => `
              <a class="item" href="#/title/${esc(it.title.id)}">
                <div class="poster ${it.title.g}">
                  <span class="type">${esc(it.title.type)}</span>
                  <span class="rank">${it.n}</span>
                  <div class="ini">${esc(it.title.ini)}</div>
                  <div class="scrim"></div>
                  ${chipHtml(it.title.tier, 'position:absolute;left:10px;bottom:10px')}
                </div>
                <div style="margin-top:12px;font-weight:600;font-size:16px;line-height:1.3">${esc(it.title.title)}</div>
                <div class="muted" style="font-size:13px;margin-top:2px">${esc(it.title.meta)}</div>
                <p class="note">${esc(it.note)}</p>
              </a>
            `).join('')}
          </div>
        </section>

        <section class="wrap" style="padding-top:48px">
          <div class="panel" style="display:flex;flex-wrap:wrap;gap:20px;align-items:center;justify-content:space-between;border-color:#4B4272">
            <a href="#/profile/${esc(col.by)}" style="display:flex;align-items:center;gap:14px">
              <span style="width:52px;height:52px;border-radius:50%;background:#2D2842;display:grid;place-items:center;font-weight:700;font-size:18px">${esc(col.by.charAt(0).toUpperCase())}</span>
              <div>
                <div class="h" style="font-size:18px">More from ${esc(col.by)}</div>
                <div class="muted" style="font-size:14px;margin-top:2px">6 collections · 1.2k followers (sample)</div>
              </div>
            </a>
            <button type="button" class="btn ${followingCurator ? 'on' : 'ghost'}" data-follow-user="${esc(col.by)}">${followingCurator ? 'Following ' + esc(col.by) : 'Follow ' + esc(col.by)}</button>
          </div>
        </section>

        <section class="wrap" style="padding-top:36px;padding-bottom:56px">
          <h2 class="h" style="font-size:24px;margin-bottom:16px">Similar collections</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px">
            ${similar.map((c) => `
              <a href="#/collection/${esc(c.id)}" class="panel col" style="display:block;padding:14px">
                <div class="mosaic">${c.mosaic.map((g) => `<div class="${g}"></div>`).join('')}</div>
                <div style="font-weight:600;font-size:16px;margin-top:14px">${esc(c.title)}</div>
                <div class="muted" style="font-size:13px;margin-top:2px">Curated by ${esc(c.by)}</div>
              </a>
            `).join('')}
          </div>
          <p class="muted" style="font-size:12px;margin:24px 0 0">Design mockup. Titles, names, counts and notes are sample data; poster art is a generated placeholder.</p>
        </section>
      </main>
    </div>
  `;
}

export function bindCollectionPage(root, colId, rerender) {
  root.querySelector('#col-like-btn')?.addEventListener('click', () => {
    store.update((s) => {
      const idx = s.likedCollections.indexOf(colId);
      if (idx >= 0) s.likedCollections.splice(idx, 1);
      else s.likedCollections.push(colId);
    });
  });

  root.querySelector('#col-follow-btn')?.addEventListener('click', () => {
    store.update((s) => {
      const idx = s.followedCollections.indexOf(colId);
      if (idx >= 0) {
        s.followedCollections.splice(idx, 1);
        showToast('Unfollowed collection');
      } else {
        s.followedCollections.push(colId);
        showToast('Following collection');
      }
    });
  });

  root.querySelectorAll('[data-col-type]').forEach((b) => b.addEventListener('click', () => { colFilterType = b.dataset.colType; rerender(); }));
  root.querySelector('#col-sort')?.addEventListener('change', (e) => { colSort = e.target.value; rerender(); });
}
