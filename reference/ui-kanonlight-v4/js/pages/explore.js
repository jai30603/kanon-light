import { TITLES, TIERS, TIER_ORDER } from '../data.js';
import { headerHtml, posterCardHtml, esc } from '../components.js';

let expType = 'all';
let expTier = 'all';
let expSort = 'popular';

export function renderExplore() {
  const types = ['all', 'Anime', 'Manga', 'Manhwa', 'Novel'];
  let list = TITLES.filter((t) => {
    if (expType !== 'all' && t.type !== expType) return false;
    if (expTier !== 'all' && t.tier !== expTier) return false;
    return true;
  });

  if (expSort === 'year') list = [...list].sort((a, b) => b.year - a.year);
  else if (expSort === 'tier') list = [...list].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
  else list = [...list].sort((a, b) => b.verdictCount - a.verdictCount);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:40px;padding-bottom:64px">
        <div style="display:flex;flex-wrap:wrap;gap:20px;justify-content:space-between;align-items:flex-end;margin-bottom:28px">
          <div>
            <h1 class="h" style="font-size:44px;font-weight:800">Explore</h1>
            <p class="muted" style="margin:10px 0 0;font-size:17px;max-width:580px;line-height:1.5">Browse anime, manga, manhwa and novels by community verdict tier.</p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <a class="btn ghost" href="#/contribute">Submit a missing title</a>
            <a class="btn ghost" href="#/tiers">Six verdict tiers</a>
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:14px;justify-content:space-between;align-items:center;margin-bottom:18px">
          <div style="display:flex;gap:8px;flex-wrap:wrap" role="group" aria-label="Filter by type">
            ${types.map((tp) => `
              <button type="button" class="fil ${expType === tp ? 'on' : ''}" data-exp-type="${tp}">
                ${tp === 'all' ? 'All' : tp} <span>${tp === 'all' ? TITLES.length : TITLES.filter((x) => x.type === tp).length}</span>
              </button>
            `).join('')}
          </div>
          <label class="muted" style="display:flex;align-items:center;gap:8px;font-size:13px">Sort
            <select id="exp-sort" class="field" style="width:auto">
              <option value="popular" ${expSort === 'popular' ? 'selected' : ''}>Most verdicts</option>
              <option value="tier" ${expSort === 'tier' ? 'selected' : ''}>Highest verdict</option>
              <option value="year" ${expSort === 'year' ? 'selected' : ''}>Newest</option>
            </select>
          </label>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:28px">
          <button type="button" class="tabf ${expTier === 'all' ? 'on' : ''}" data-exp-tier="all">All tiers</button>
          ${TIER_ORDER.map((k) => `<button type="button" class="tabf ${expTier === k ? 'on' : ''}" data-exp-tier="${k}">${TIERS[k].name}</button>`).join('')}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:28px 22px">
          ${list.length ? list.map((t) => posterCardHtml(t, { sizeClass: 'item' })).join('') : `<div class="panel muted" style="grid-column:1/-1">No titles match that filter.</div>`}
        </div>
      </main>
    </div>
  `;
}

export function bindExplore(root, rerender) {
  root.querySelectorAll('[data-exp-type]').forEach((b) => b.addEventListener('click', () => { expType = b.dataset.expType; rerender(); }));
  root.querySelectorAll('[data-exp-tier]').forEach((b) => b.addEventListener('click', () => { expTier = b.dataset.expTier; rerender(); }));
  root.querySelector('#exp-sort')?.addEventListener('change', (e) => { expSort = e.target.value; rerender(); });
}
