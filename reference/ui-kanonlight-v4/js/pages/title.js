import { TIERS, TIER_ORDER } from '../data.js';
import { ICONS } from '../icons.js';
import { store, showToast, openModal } from '../store.js';
import { headerHtml, posterCardHtml, verdictPickerHtml, chipHtml, esc } from '../components.js';

let reviewFilter = 'all';
let reviewSort = 'helpful';

export function renderTitlePage(titleId) {
  const title = store.getTitle(titleId);
  const myVerdict = store.state.verdicts[title.id] || null;
  const libEntry = store.state.library[title.id] || { status: 'Plan to watch', progress: 0 };

  const allReviews = [
    ...(store.state.userReviews[title.id] || []),
    ...title.reviews
  ];
  const filteredReviews = reviewFilter === 'all'
    ? allReviews
    : allReviews.filter((r) => r.tier === reviewFilter);

  const sortedReviews = [...filteredReviews].sort((a, b) => {
    if (reviewSort === 'highest') return TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier);
    if (reviewSort === 'newest') return a.id.localeCompare(b.id);
    return (b.helpful || 0) - (a.helpful || 0);
  });

  const inCollections = store.getAllCollections().filter((c) => c.items.some((it) => it.titleId === title.id));
  const similar = title.similarIds.map((id) => store.getTitle(id));

  const statuses = ['Plan to watch', 'Watching', 'Completed', 'On hold', 'Dropped'];

  return `
    <div style="width:100%;background:#0B0A12">
      ${headerHtml('explore')}
      <main>
        <section style="background:radial-gradient(900px 420px at 80% 0%,rgba(150,110,255,.32),transparent 60%),linear-gradient(180deg,#171230,#0B0A12)">
          <div class="wrap" style="padding-top:28px;padding-bottom:44px">
            <div class="muted" style="font-size:13px;margin-bottom:20px">
              <a href="#/explore">Explore</a> / <a href="#/explore?type=${esc(title.type)}">${esc(title.type)}</a> / ${esc(title.title)}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:40px;align-items:flex-end">
              <div style="flex:0 0 260px">
                <div class="poster ${title.g}" style="box-shadow:0 30px 70px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.18)">
                  <span class="type">${esc(title.type)}</span>
                  <div class="ini" style="font-size:64px">${esc(title.ini)}</div>
                  <div class="scrim"></div>
                  ${chipHtml(myVerdict || title.tier, 'position:absolute;left:10px;bottom:10px')}
                </div>
              </div>
              <div style="flex:1 1 520px;min-width:0;display:flex;flex-direction:column;gap:16px">
                <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
                  <span class="chip t-none">${esc(title.type)} · ${esc(title.format)}</span>
                  <span class="muted" style="font-size:14px">${esc(title.heroMeta)}</span>
                </div>
                <h1 class="h" style="font-size:56px;line-height:1.05;font-weight:800">${esc(title.title)}</h1>
                <div class="muted" style="font-size:15px">Native title: ${esc(title.nativeTitle)}</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  ${title.genres.map((g) => `<span class="chip t-none">${esc(g)}</span>`).join('')}
                </div>
                <div class="qfacts">
                  <div><span>Status</span><b>${esc(title.status)}</b></div>
                  <div><span>Length</span><b>${esc(title.episodesLabel)}</b></div>
                  <div><span>Studio</span><b>${esc(title.studio)}</b></div>
                  <div><span>Source</span><b>${esc(title.source)}</b></div>
                </div>
                <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px">
                  <button type="button" class="btn mint" id="watch-trailer-btn">${ICONS.play}Watch trailer</button>
                  <button type="button" class="btn ghost" id="add-to-col-btn">${ICONS.plus}Add to collection</button>
                  <button type="button" class="btn ghost" data-share-text="${esc(title.title)}">${ICONS.share}Share</button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="wrap" style="padding-top:36px;display:flex;flex-wrap:wrap;gap:28px;align-items:flex-start">
          <div style="flex:1 1 640px;min-width:0;display:flex;flex-direction:column;gap:28px">
            <div class="panel">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:18px">
                <div>
                  <h2 class="h" style="font-size:22px">Community verdict</h2>
                  <div class="muted" style="font-size:13px;margin-top:4px">Sample data: ${(title.verdictCount + (myVerdict ? 1 : 0)).toLocaleString('en-US')} verdicts</div>
                </div>
                <span class="chip ${TIERS[title.tier].cls}" style="height:34px;font-size:14px;padding:0 14px"><i></i>${TIERS[title.tier].name} leads</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:12px">
                ${TIER_ORDER.map((k) => {
                  const pct = title.breakdown[k] ?? 0;
                  return `
                    <div style="display:flex;align-items:center;gap:14px">
                      <span class="chip ${TIERS[k].cls}" style="width:132px;justify-content:flex-start"><i></i>${TIERS[k].name}</span>
                      <div class="bar"><i style="width:${pct}%;background:${TIERS[k].color}"></i></div>
                      <span style="width:40px;text-align:right;font-size:14px;font-weight:600">${pct}%</span>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="panel">
              <h2 class="h" style="font-size:22px;margin-bottom:4px">How your Taste Circle rated it</h2>
              <div class="muted" style="font-size:13px;margin-bottom:16px">People you follow or match with (sample)</div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px">
                ${title.circleRatings.map((c) => `
                  <a href="#/profile/${esc(c.user)}" style="display:flex;align-items:center;gap:12px;padding:12px;border-radius:14px;background:#191626">
                    <span style="width:38px;height:38px;border-radius:50%;background:#2D2842;display:grid;place-items:center;font-weight:700">${esc(c.user.charAt(0).toUpperCase())}</span>
                    <div style="flex:1;min-width:0">
                      <div style="font-size:14px;font-weight:600">${esc(c.user)}</div>
                      ${chipHtml(c.tier, 'margin-top:4px;height:22px')}
                    </div>
                  </a>
                `).join('')}
              </div>
            </div>

            <div class="panel">
              <h2 class="h" style="font-size:22px;margin-bottom:12px">About</h2>
              <p style="margin:0;font-size:16px;line-height:1.65;color:#DAD8E6;max-width:680px">${esc(title.synopsis)}</p>
            </div>

            <div class="panel">
              <h2 class="h" style="font-size:22px;margin-bottom:14px">Trailer</h2>
              <div id="trailer-box" style="cursor:pointer;position:relative;aspect-ratio:16/9;border-radius:16px;overflow:hidden;background:radial-gradient(circle at 70% 30%,rgba(150,110,255,.4),transparent 60%),linear-gradient(160deg,#1F3F85,#0B0A12);display:grid;place-items:center">
                <span style="width:72px;height:72px;border-radius:50%;background:rgba(11,10,18,.7);border:2px solid #2EF2A8;display:grid;place-items:center">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="#2EF2A8" aria-hidden="true"><path d="M8 5l11 7-11 7z"></path></svg>
                </span>
              </div>
              <div class="muted" style="font-size:12px;margin-top:10px">Plays from YouTube. Nothing is uploaded to Kanon Light.</div>
            </div>

            <div class="panel">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px">
                <h2 class="h" style="font-size:22px">Reviews</h2>
                <label style="display:flex;align-items:center;gap:8px;font-size:13px" class="muted">Sort
                  <select id="review-sort" class="field" style="width:auto;padding:8px 12px;font-size:14px">
                    <option value="helpful" ${reviewSort === 'helpful' ? 'selected' : ''}>Most helpful</option>
                    <option value="newest" ${reviewSort === 'newest' ? 'selected' : ''}>Newest</option>
                    <option value="highest" ${reviewSort === 'highest' ? 'selected' : ''}>Highest verdict</option>
                  </select>
                </label>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px">
                <button class="fil ${reviewFilter === 'all' ? 'on' : ''}" type="button" data-rfil="all">All</button>
                ${TIER_ORDER.map((k) => `<button class="fil ${reviewFilter === k ? 'on' : ''}" type="button" data-rfil="${k}">${TIERS[k].name}</button>`).join('')}
              </div>
              <div style="display:flex;flex-direction:column;gap:14px">
                ${sortedReviews.length ? sortedReviews.map((r) => {
                  const isHelpful = store.state.helpfulReviews.includes(r.id);
                  return `
                    <article style="padding:18px;border-radius:16px;background:#191626;display:flex;flex-direction:column;gap:10px">
                      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                        <a href="#/profile/${esc(r.user)}" style="display:inline-flex;align-items:center;gap:8px">
                          <span style="width:30px;height:30px;border-radius:50%;background:#2D2842;display:grid;place-items:center;font-size:12px;font-weight:700">${esc(r.user.charAt(0).toUpperCase())}</span>
                          <span style="font-weight:600;font-size:14px">${esc(r.user)}</span>
                        </a>
                        ${chipHtml(r.tier)}
                        ${r.spoilers ? `<span class="chip t-warn">Spoilers</span>` : ''}
                        <span class="muted" style="font-size:12px">${esc(r.when)}</span>
                      </div>
                      <p style="margin:0;font-size:15px;line-height:1.6;color:#DAD8E6">${esc(r.text)}</p>
                      <div class="act-bar">
                        <button type="button" class="act-btn ${isHelpful ? 'liked' : ''}" data-helpful-review="${esc(r.id)}">Helpful (${(r.helpful || 0) + (isHelpful ? 1 : 0)})</button>
                        <button type="button" class="act-btn" data-share-text="Review of ${esc(title.title)}">Share</button>
                      </div>
                    </article>
                  `;
                }).join('') : `<div class="muted" style="font-size:14px;padding:12px 0">No reviews in this tier yet. Pick a verdict on the right to add one.</div>`}
              </div>
            </div>
          </div>

          <aside style="flex:1 1 340px;min-width:0;max-width:420px;display:flex;flex-direction:column;gap:20px">
            <div class="panel" style="border-color:#4B4272">
              <h2 class="h" style="font-size:19px;margin-bottom:14px">Your verdict</h2>
              ${verdictPickerHtml(title.id, myVerdict)}
              ${myVerdict ? `
                <div style="display:flex;flex-direction:column;gap:12px;margin-top:16px">
                  <label for="rv-text" style="font-size:13px;font-weight:600" class="muted">Add a review (optional)</label>
                  <textarea id="rv-text" class="field" rows="4" placeholder="What stayed with you?"></textarea>
                  <label style="display:flex;align-items:center;gap:10px;font-size:14px"><input id="rv-spoiler" type="checkbox" style="width:18px;height:18px;accent-color:#2EF2A8">Contains spoilers</label>
                  <button id="save-verdict-btn" class="btn mint" type="button">Save verdict</button>
                </div>
              ` : ''}
            </div>

            <div class="panel">
              <h2 class="h" style="font-size:19px;margin-bottom:14px">Your library</h2>
              <label for="lib-status" class="muted" style="font-size:13px;font-weight:600">Status</label>
              <select id="lib-status" class="field" style="margin-top:6px">
                ${statuses.map((st) => `<option value="${st}" ${libEntry.status === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
              <label for="lib-ep" class="muted" style="font-size:13px;font-weight:600;display:block;margin-top:14px">${esc(title.unitName)}</label>
              <div style="display:flex;gap:8px;margin-top:6px">
                <input id="lib-ep" class="field" value="${libEntry.progress} / ${title.totalUnits}" aria-label="${esc(title.unitName)}">
                <button type="button" class="btn ghost sm" id="lib-plus-one" style="min-height:44px;white-space:nowrap">+1</button>
              </div>
            </div>

            <div class="panel">
              <h2 class="h" style="font-size:19px;margin-bottom:8px">Details</h2>
              <div class="fact"><span class="muted">Format</span><span>${esc(title.format)}</span></div>
              <div class="fact"><span class="muted">Episodes</span><span>${esc(title.episodesLabel)}</span></div>
              <div class="fact"><span class="muted">Year</span><span>${esc(title.year)}</span></div>
              <div class="fact"><span class="muted">Status</span><span>${esc(title.status)}</span></div>
              <div class="fact"><span class="muted">Studio</span><span>${esc(title.studio)}</span></div>
              <div class="fact"><span class="muted">Source</span><span>${esc(title.source)}</span></div>
              <div class="muted" style="font-size:12px;margin-top:10px">Facts in this mockup are sample data.</div>
            </div>

            <div class="panel">
              <h2 class="h" style="font-size:19px;margin-bottom:12px">In collections</h2>
              <div style="display:flex;flex-direction:column;gap:10px">
                ${inCollections.map((c) => `
                  <a href="#/collection/${esc(c.id)}" style="display:flex;gap:12px;align-items:center;padding:10px;border-radius:14px;background:#191626">
                    <span style="width:44px;height:44px;border-radius:10px" class="${c.mosaic[0]}"></span>
                    <span style="flex:1;font-size:14px;font-weight:600">${esc(c.title)}<br><span class="muted" style="font-weight:400;font-size:12px">by ${esc(c.by)}</span></span>
                  </a>
                `).join('')}
              </div>
            </div>
          </aside>
        </section>

        <section class="wrap" style="padding-top:44px;padding-bottom:56px">
          <h2 class="h" style="font-size:26px;margin-bottom:12px">More like this</h2>
          <div class="row-scroll">
            ${similar.map((t) => posterCardHtml(t)).join('')}
          </div>
          <p class="muted" style="font-size:12px;margin:20px 0 0">Design mockup. Titles, names, percentages and facts are sample data; poster art is a generated placeholder.</p>
        </section>
      </main>
    </div>
  `;
}

export function bindTitlePage(root, titleId, rerender) {
  const title = store.getTitle(titleId);

  const openTrailer = () => {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <h3 class="h" style="font-size:20px">${esc(title.title)} — Trailer</h3>
        <button type="button" class="btn ghost sm" data-close-modal>Close</button>
      </div>
      <div class="${title.g}" style="aspect-ratio:16/9;border-radius:16px;display:grid;place-items:center;padding:24px;text-align:center">
        <div>
          <div class="h" style="font-size:28px;margin-bottom:8px">${esc(title.title)}</div>
          <div class="muted" style="font-size:14px">YouTube trailer embed placeholder for ${esc(title.title)} (${title.year}).</div>
        </div>
      </div>
    `);
  };

  root.querySelector('#watch-trailer-btn')?.addEventListener('click', openTrailer);
  root.querySelector('#trailer-box')?.addEventListener('click', openTrailer);

  root.querySelector('#add-to-col-btn')?.addEventListener('click', () => {
    const cols = store.getAllCollections();
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <h3 class="h" style="font-size:20px">Add "${esc(title.title)}" to collection</h3>
        <button type="button" class="btn ghost sm" data-close-modal>Close</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${cols.map((c) => {
          const has = c.items.some((i) => i.titleId === title.id);
          return `<button type="button" class="cc" data-pick-col="${esc(c.id)}" style="width:100%;border:1px solid ${has ? '#2EF2A8' : '#2D2842'};cursor:pointer;color:inherit;font:inherit">
            <span class="mini ${c.mosaic[0]}" style="width:36px;height:36px;border-radius:10px">${esc(c.title.charAt(0))}</span>
            <span style="flex:1;text-align:left;font-weight:600;font-size:14px">${esc(c.title)}</span>
            <span class="chip ${has ? 'mint-chip' : 't-none'}">${has ? 'Added' : 'Add'}</span>
          </button>`;
        }).join('')}
      </div>
    `, (modalRoot, close) => {
      modalRoot.querySelectorAll('[data-pick-col]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cid = btn.dataset.pickCol;
          const col = store.getCollection(cid);
          if (!col.items.some((i) => i.titleId === title.id)) {
            col.items.push({ titleId: title.id, note: 'Added from title page.' });
            showToast(`Added to ${col.title}`);
          } else {
            showToast(`Already in ${col.title}`);
          }
          close();
        });
      });
    });
  });

  root.querySelectorAll('[data-rfil]').forEach((btn) => {
    btn.addEventListener('click', () => {
      reviewFilter = btn.dataset.rfil;
      rerender();
    });
  });

  root.querySelector('#review-sort')?.addEventListener('change', (e) => {
    reviewSort = e.target.value;
    rerender();
  });

  root.querySelectorAll('[data-helpful-review]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rid = btn.dataset.helpfulReview;
      store.update((s) => {
        const idx = s.helpfulReviews.indexOf(rid);
        if (idx >= 0) s.helpfulReviews.splice(idx, 1);
        else s.helpfulReviews.push(rid);
      });
    });
  });

  root.querySelector('#save-verdict-btn')?.addEventListener('click', () => {
    const text = root.querySelector('#rv-text')?.value.trim();
    const spoilers = root.querySelector('#rv-spoiler')?.checked;
    const myVerdict = store.state.verdicts[title.id];
    if (text && myVerdict) {
      store.addReview(title.id, myVerdict, text, spoilers);
      showToast('Verdict and review saved');
    } else {
      showToast('Verdict saved');
    }
  });

  root.querySelector('#lib-status')?.addEventListener('change', (e) => {
    const status = e.target.value;
    const patch = { status };
    if (status === 'Completed') patch.progress = title.totalUnits;
    store.setLibrary(title.id, patch);
    showToast(`Marked as ${status}`);
  });

  root.querySelector('#lib-plus-one')?.addEventListener('click', () => {
    const cur = store.state.library[title.id]?.progress || 0;
    const next = Math.min(title.totalUnits, cur + 1);
    store.setLibrary(title.id, { progress: next, status: next === title.totalUnits ? 'Completed' : 'Watching' });
    showToast(`Progress updated: ${next} / ${title.totalUnits}`);
  });

  root.querySelector('#lib-ep')?.addEventListener('change', (e) => {
    const num = parseInt(e.target.value, 10);
    if (!Number.isNaN(num)) {
      const clamped = Math.max(0, Math.min(title.totalUnits, num));
      store.setLibrary(title.id, { progress: clamped });
      showToast(`Progress updated: ${clamped} / ${title.totalUnits}`);
    }
  });
}
