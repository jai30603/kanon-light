import { TIERS, TIER_ORDER } from '../data.js';
import { ICONS } from '../icons.js';
import { headerHtml } from '../components.js';

export function renderTiers() {
  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding:48px 32px 64px;display:flex;flex-direction:column;gap:36px">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap">
          <div>
            <h1 class="h" style="font-size:40px;font-weight:800">Six verdict tiers</h1>
            <p class="muted" style="margin:10px 0 0;font-size:16px;max-width:760px;line-height:1.5">Every tier has its own color, shape and label, so none relies on color alone. The meter shows where a verdict sits from best to worst.</p>
          </div>
          <a class="btn ghost" href="#/explore">Back to Explore</a>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px">
          ${TIER_ORDER.map((k) => {
            const t = TIERS[k];
            return `
              <div class="tier ${t.cls}">
                ${ICONS.tiers[k]}
                <div class="n">${t.name}</div>
                <p>${t.desc}</p>
              </div>
            `;
          }).join('')}
        </div>

        <div style="display:flex;align-items:center;gap:6px;max-width:760px">
          <span class="muted" style="font-size:12px;width:56px">Best</span>
          ${TIER_ORDER.map((k) => `<div class="seg" style="background:${TIERS[k].color}"></div>`).join('')}
          <span class="muted" style="font-size:12px;width:56px;text-align:right">Worst</span>
        </div>

        <div>
          <h2 class="h" style="font-size:28px">Poster card</h2>
          <p class="muted" style="margin:8px 0 0;font-size:15px">One shared component. The fallback uses initials, so the app looks complete before real images exist.</p>
        </div>

        <div style="display:flex;gap:40px;align-items:flex-start;flex-wrap:wrap">
          <a href="#/title/vinland-saga" style="display:flex;flex-direction:column;gap:12px;width:200px">
            <div class="poster g1"><span class="type">Anime</span><div class="ini">VS</div><div class="scrim"></div><span class="chip t-master v"><i></i>Masterpiece</span></div>
            <div style="font-size:13px;font-weight:600">Default</div>
            <span class="muted" style="font-size:13px">Vinland Saga · 2019</span>
          </a>
          <a href="#/title/frieren" style="display:flex;flex-direction:column;gap:12px;width:200px">
            <div class="poster g2" style="transform:translateY(-8px);box-shadow:inset 0 0 0 1px rgba(46,242,168,.6),0 20px 44px rgba(0,0,0,.5)"><span class="type">Anime</span><div class="ini">FR</div><div class="scrim"></div><span class="chip t-goated v"><i></i>GOATED</span></div>
            <div style="font-size:13px;font-weight:600">Hover or focus</div>
            <span class="muted" style="font-size:13px">Lifts, mint ring, no layout shift</span>
          </a>
          <a href="#/title/solo-leveling" style="display:flex;flex-direction:column;gap:12px;width:200px">
            <div class="poster g3"><span class="type">Manhwa</span><div class="ini">SL</div><div class="scrim"></div></div>
            <div style="font-size:13px;font-weight:600">No verdict yet</div>
            <span class="muted" style="font-size:13px">Chip hidden until rated</span>
          </a>
          <a href="#/title/lord-of-the-mysteries" style="display:flex;flex-direction:column;gap:12px;width:200px">
            <div class="poster" style="background:#191626;display:grid;place-items:center"><span class="type">Novel</span><div class="ini" style="color:#6F6A88">?</div><div class="scrim"></div><span class="chip t-skip v"><i></i>Skip</span></div>
            <div style="font-size:13px;font-weight:600">Image failed to load</div>
            <span class="muted" style="font-size:13px">Falls back to the initials frame</span>
          </a>
          <div style="flex:1;min-width:260px;border:1px solid #2D2842;border-radius:20px;background:#12101C;padding:22px;display:flex;flex-direction:column;gap:12px">
            <div style="font-size:15px;font-weight:600">Mapping from the current four tiers</div>
            <p class="muted" style="margin:0;font-size:14px;line-height:1.55">Existing ratings must be migrated when the six tiers ship. Suggested: Masterpiece stays, Recommended becomes Solid, Decent becomes One-time watch, Skip stays. GOATED and Not for me start empty. Needs your decision.</p>
          </div>
        </div>
      </main>
    </div>
  `;
}
