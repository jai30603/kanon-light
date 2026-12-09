import { TIERS } from '../data.js';
import { store, showToast } from '../store.js';
import { headerHtml, chipHtml, esc } from '../components.js';

let libTab = 'All';
let libView = 'list';

export function renderLibrary() {
  const statuses = ['All', 'Watching', 'Plan to watch', 'Completed', 'On hold', 'Dropped'];
  const entries = Object.entries(store.state.library).map(([titleId, info]) => ({
    title: store.getTitle(titleId),
    ...info,
    verdict: store.state.verdicts[titleId] || null
  }));

  const filtered = libTab === 'All' ? entries : entries.filter((e) => e.status === libTab);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('library')}
      <main class="wrap" style="padding-top:40px;padding-bottom:64px">
        <div style="display:flex;flex-wrap:wrap;gap:20px;justify-content:space-between;align-items:flex-end;margin-bottom:28px">
          <div>
            <h1 class="h" style="font-size:44px;font-weight:800">Your Library</h1>
            <p class="muted" style="margin:10px 0 0;font-size:17px;max-width:560px;line-height:1.5">Track what you're watching or reading, update progress, and keep your verdicts in one place.</p>
          </div>
          <a class="btn mint" href="#/explore">Browse catalog</a>
        </div>

        <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:space-between;align-items:center;margin-bottom:24px">
        <div style="display:flex;gap:8px;flex-wrap:wrap" role="tablist" aria-label="Library status">
          ${statuses.map((st) => {
            const count = st === 'All' ? entries.length : entries.filter((e) => e.status === st).length;
            return `<button type="button" class="fil ${libTab === st ? 'on' : ''}" data-lib-tab="${st}">${st} <span>${count}</span></button>`;
          }).join('')}
        </div>
        <div class="vtoggle" role="group" aria-label="View">
          <button type="button" class="${libView === 'list' ? 'on' : ''}" data-lib-view="list" aria-pressed="${libView === 'list'}">List</button>
          <button type="button" class="${libView === 'grid' ? 'on' : ''}" data-lib-view="grid" aria-pressed="${libView === 'grid'}">Posters</button>
        </div>
        </div>

        ${libView === 'grid' && filtered.length ? `<div class="lib-grid">${filtered.map((e) => {
          const pct = e.title.totalUnits ? Math.min(100, Math.round((e.progress / e.title.totalUnits) * 100)) : 0;
          return `<a href="#/title/${esc(e.title.id)}" class="lib-tile">
            <div class="poster ${e.title.g}"><div class="ini">${esc(e.title.ini)}</div><div class="scrim"></div><div class="type">${esc(e.title.type)}</div><div class="v">${e.verdict ? chipHtml(e.verdict) : ''}</div></div>
            <div style="font-weight:600;font-size:14px;margin-top:10px;line-height:1.3">${esc(e.title.title)}</div>
            <div class="prog" style="margin-top:8px" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
            <div class="muted" style="font-size:12px;margin-top:6px">${esc(e.status)} · ${e.progress} / ${e.title.totalUnits}</div>
          </a>`;
        }).join('')}</div>` : `<div style="display:flex;flex-direction:column;gap:14px">
          ${filtered.length ? filtered.map((e) => `
            <div class="panel" style="padding:18px;display:flex;flex-wrap:wrap;gap:18px;align-items:center">
              <a href="#/title/${esc(e.title.id)}" class="mini ${e.title.g}" style="width:56px;height:82px;font-size:18px">${esc(e.title.ini)}</a>
              <div style="flex:1 1 260px;min-width:0">
                <a href="#/title/${esc(e.title.id)}" style="font-weight:700;font-size:17px">${esc(e.title.title)}</a>
                <div class="muted" style="font-size:13px;margin-top:4px">${esc(e.title.type)} · ${esc(e.title.year)} · ${e.progress} / ${e.title.totalUnits}</div>
                <div class="prog" style="margin-top:10px;max-width:260px" role="progressbar" aria-valuenow="${e.title.totalUnits ? Math.min(100, Math.round((e.progress / e.title.totalUnits) * 100)) : 0}" aria-valuemin="0" aria-valuemax="100"><i style="width:${e.title.totalUnits ? Math.min(100, Math.round((e.progress / e.title.totalUnits) * 100)) : 0}%"></i></div>
                <div style="margin-top:8px">${e.verdict ? chipHtml(e.verdict) : '<span class="chip t-none">Not rated yet</span>'}</div>
              </div>
              <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
                <select class="field" style="width:auto" data-lib-row-status="${esc(e.title.id)}" aria-label="Status for ${esc(e.title.title)}">
                  ${statuses.slice(1).map((st) => `<option value="${st}" ${e.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                </select>
                <button type="button" class="btn ghost sm" data-lib-row-inc="${esc(e.title.id)}">+1</button>
                <a class="btn ghost sm" href="#/title/${esc(e.title.id)}">Rate</a>
              </div>
            </div>
          `).join('') : `
            <div class="panel" style="text-align:center;padding:40px">
              <div class="h" style="font-size:20px;margin-bottom:8px">Nothing in "${esc(libTab)}" yet</div>
              <p class="muted" style="margin:0 0 18px">Explore titles and add them to your library.</p>
              <a class="btn mint" href="#/explore">Explore titles</a>
            </div>
          `}
        </div>`}
      </main>
    </div>
  `;
}

export function bindLibrary(root, rerender) {
  root.querySelectorAll('[data-lib-view]').forEach((b) => b.addEventListener('click', () => { libView = b.dataset.libView; rerender(); }));
  root.querySelectorAll('[data-lib-tab]').forEach((b) => b.addEventListener('click', () => { libTab = b.dataset.libTab; rerender(); }));
  root.querySelectorAll('[data-lib-row-status]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const id = sel.dataset.libRowStatus;
      const status = e.target.value;
      const t = store.getTitle(id);
      store.setLibrary(id, status === 'Completed' ? { status, progress: t.totalUnits } : { status });
      showToast(`${t.title}: ${status}`);
    });
  });
  root.querySelectorAll('[data-lib-row-inc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.libRowInc;
      const t = store.getTitle(id);
      const cur = store.state.library[id]?.progress || 0;
      const next = Math.min(t.totalUnits, cur + 1);
      store.setLibrary(id, { progress: next, status: next === t.totalUnits ? 'Completed' : 'Watching' });
      showToast(`${t.title}: ${next} / ${t.totalUnits}`);
    });
  });
}
