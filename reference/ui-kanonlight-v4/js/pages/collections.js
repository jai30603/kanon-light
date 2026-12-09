import { TITLES } from '../data.js';
import { ICONS } from '../icons.js';
import { store, showToast, openModal } from '../store.js';
import { headerHtml, esc } from '../components.js';

let dirTab = 'popular';
let dirSearch = '';
let dirType = 'All types';

export function renderCollectionsDir() {
  const all = store.getAllCollections();
  const me = store.state.user?.username || 'jail';

  let list = all.filter((c) => {
    if (dirTab === 'following' && !store.state.followedCollections.includes(c.id)) return false;
    if (dirTab === 'mine' && c.by !== me) return false;
    if (dirSearch && !c.title.toLowerCase().includes(dirSearch.toLowerCase()) && !c.by.toLowerCase().includes(dirSearch.toLowerCase())) return false;
    if (dirType !== 'All types') {
      const hasType = c.items.some((it) => store.getTitle(it.titleId).type === dirType);
      if (!hasType) return false;
    }
    return true;
  });

  if (dirTab === 'popular') list = [...list].sort((a, b) => b.likes - a.likes);

  const featured = store.getCollection('slow-burns');
  const isFollowingFeat = store.state.followedCollections.includes(featured.id);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('collections')}
      <main>
        <section class="wrap" style="padding-top:40px;display:flex;flex-wrap:wrap;gap:20px;justify-content:space-between;align-items:flex-end">
          <div>
            <h1 class="h" style="font-size:44px;font-weight:800">Collections</h1>
            <p class="muted" style="margin:10px 0 0;font-size:17px;max-width:560px;line-height:1.5">Hand-picked lists from the community. Find your next watch or read, or build your own.</p>
          </div>
          <button type="button" class="btn mint" id="create-col-btn">${ICONS.plus}Create collection</button>
        </section>

        <section class="wrap" style="padding-top:32px">
          <div style="position:relative;border-radius:28px;overflow:hidden;border:1px solid #2D2842;background:radial-gradient(800px 360px at 90% 0%,rgba(150,110,255,.35),transparent 60%),linear-gradient(120deg,#1A1530,#0F0D1A);display:flex;flex-wrap:wrap;gap:32px;align-items:center;padding:36px">
            <div style="flex:1 1 420px;min-width:0;display:flex;flex-direction:column;gap:14px">
              <span class="chip" style="color:#2EF2A8;border-color:rgba(46,242,168,.4);background:rgba(46,242,168,.1);align-self:flex-start">Featured this week</span>
              <h2 class="h" style="font-size:38px;line-height:1.1;font-weight:800">${esc(featured.title)}</h2>
              <p class="muted" style="margin:0;font-size:16px;line-height:1.55;max-width:480px">Stories that take their time and pay it all back. By ${esc(featured.by)} · ${featured.items.length} titles · ${featured.likes} likes (sample)</p>
              <div style="display:flex;gap:12px;flex-wrap:wrap">
                <a class="btn mint" href="#/collection/${esc(featured.id)}">Open collection</a>
                <button type="button" class="btn ${isFollowingFeat ? 'on' : 'ghost'}" id="follow-featured-col">${isFollowingFeat ? 'Following' : 'Follow'}</button>
              </div>
            </div>
            <div style="flex:0 1 420px;min-width:260px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px">
              <div class="g5" style="aspect-ratio:2/3;border-radius:14px"></div>
              <div class="g3" style="aspect-ratio:2/3;border-radius:14px;margin-top:20px"></div>
              <div class="g2" style="aspect-ratio:2/3;border-radius:14px"></div>
              <div class="g4" style="aspect-ratio:2/3;border-radius:14px;margin-top:20px"></div>
            </div>
          </div>
        </section>

        <section class="wrap" style="padding-top:40px">
          <div style="display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between;align-items:center;margin-bottom:24px">
            <div role="tablist" aria-label="Collections view" style="display:flex;gap:6px;flex-wrap:wrap">
              ${[['popular', 'Popular'], ['new', 'New'], ['following', 'Following'], ['mine', 'Mine']].map(([k, lbl]) => `
                <button class="tab ${dirTab === k ? 'on' : ''}" type="button" role="tab" aria-selected="${dirTab === k}" data-dir-tab="${k}">${lbl}</button>
              `).join('')}
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap">
              <label style="display:flex;align-items:center;gap:8px;padding:0 14px;border-radius:12px;background:#191626;border:1px solid #2D2842;min-height:44px">
                ${ICONS.searchSm}
                <input id="col-search-in" aria-label="Search collections" placeholder="Search collections" value="${esc(dirSearch)}" style="background:none;border:0;color:#F2F2F3;font-size:14px;font-family:inherit">
              </label>
              <select id="col-type-sel" class="field" style="width:auto" aria-label="Filter by type">
                ${['All types', 'Anime', 'Manga', 'Manhwa', 'Novel'].map((tp) => `<option value="${tp}" ${dirType === tp ? 'selected' : ''}>${tp}</option>`).join('')}
              </select>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:22px">
            ${list.length ? list.map((c) => `
              <a href="#/collection/${esc(c.id)}" class="panel col">
                <div class="mosaic">${c.mosaic.map((g) => `<div class="${g}"></div>`).join('')}</div>
                <div style="font-weight:600;font-size:17px;margin-top:14px;line-height:1.3">${esc(c.title)}</div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px">
                  <span style="display:flex;align-items:center;gap:8px;font-size:13px" class="muted">
                    <span style="width:24px;height:24px;border-radius:50%;background:#2D2842;display:grid;place-items:center;font-size:11px;font-weight:700;color:#F2F2F3">${esc(c.by.charAt(0).toUpperCase())}</span>
                    ${esc(c.by)}
                  </span>
                  <span class="muted" style="font-size:13px">${c.items.length} titles · ${c.likes} likes</span>
                </div>
              </a>
            `).join('') : `<div class="panel muted" style="grid-column:1/-1;text-align:center;padding:36px">No collections here yet.</div>`}
          </div>

          <p class="muted" style="font-size:12px;margin:32px 0 56px">Design mockup. Collection names, curators and counts are sample data; poster art is a generated placeholder.</p>
        </section>
      </main>
    </div>
  `;
}

export function bindCollectionsDir(root, rerender) {
  root.querySelectorAll('[data-dir-tab]').forEach((b) => b.addEventListener('click', () => { dirTab = b.dataset.dirTab; rerender(); }));
  root.querySelector('#col-search-in')?.addEventListener('input', (e) => { dirSearch = e.target.value; rerender(); });
  root.querySelector('#col-type-sel')?.addEventListener('change', (e) => { dirType = e.target.value; rerender(); });

  root.querySelector('#follow-featured-col')?.addEventListener('click', () => {
    store.update((s) => {
      const idx = s.followedCollections.indexOf('slow-burns');
      if (idx >= 0) s.followedCollections.splice(idx, 1);
      else s.followedCollections.push('slow-burns');
    });
  });

  root.querySelector('#create-col-btn')?.addEventListener('click', () => {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <h3 class="h" style="font-size:22px">Create collection</h3>
        <button type="button" class="btn ghost sm" data-close-modal>Close</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:14px">
        <div><label class="lbl">Title</label><input id="new-col-title" class="in" placeholder="Late night favorites"></div>
        <div><label class="lbl">Description</label><textarea id="new-col-desc" class="field" rows="3" placeholder="What ties these titles together?"></textarea></div>
        <div><label class="lbl">Starter titles</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${TITLES.slice(0, 6).map((t) => `<label class="fil" style="cursor:pointer"><input type="checkbox" value="${esc(t.id)}" class="new-col-item" style="accent-color:#2EF2A8">${esc(t.title)}</label>`).join('')}
          </div>
        </div>
        <button type="button" class="btn mint" id="save-new-col">Create collection</button>
      </div>
    `, (modalRoot, close) => {
      modalRoot.querySelector('#save-new-col')?.addEventListener('click', () => {
        const title = modalRoot.querySelector('#new-col-title')?.value.trim();
        const desc = modalRoot.querySelector('#new-col-desc')?.value.trim() || 'Curated on Kanon Light.';
        const picked = [...modalRoot.querySelectorAll('.new-col-item:checked')].map((el) => el.value);
        if (!title) { showToast('Enter a collection title'); return; }
        const items = (picked.length ? picked : ['vinland-saga', 'frieren']).map((id) => ({ titleId: id, note: 'Picked for this list.' }));
        const newCol = {
          id: 'col-' + Date.now(),
          title,
          by: store.state.user?.username || 'jail',
          likes: 1,
          updated: 'Just now',
          desc,
          mosaic: items.map((i) => store.getTitle(i.titleId).g).concat(['g1', 'g2', 'g3', 'g4']).slice(0, 4),
          mosaicIni: items.map((i) => store.getTitle(i.titleId).ini).concat(['KL', 'KL', 'KL', 'KL']).slice(0, 4),
          mood: [{ label: 'Masterpiece', pct: 60, color: '#B7A2FF' }, { label: 'Solid', pct: 40, color: '#6DB9FF' }],
          items
        };
        store.update((s) => { s.customCollections.unshift(newCol); });
        close();
        showToast('Collection created');
        location.hash = `#/collection/${newCol.id}`;
      });
    });
  });
}
