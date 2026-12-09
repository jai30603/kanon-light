import { ICONS } from './icons.js';
import { TIERS, TIER_ORDER, TITLES, USERS, CLUBS } from './data.js';
import { store } from './store.js';

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function chipHtml(tierKey, extraStyle = '', prefix = '') {
  if (!tierKey || !TIERS[tierKey]) {
    return `<span class="chip t-none" style="${extraStyle}">Pick one</span>`;
  }
  const t = TIERS[tierKey];
  return `<span class="chip ${t.cls}" style="${extraStyle}"><i></i>${esc(prefix + t.name)}</span>`;
}

export function verdictPickerHtml(titleId, currentTier) {
  const buttons = TIER_ORDER.map((k) => {
    const t = TIERS[k];
    const on = currentTier === k;
    return `<button class="pk ${t.cls} ${on ? 'on' : ''}" type="button" title="${t.name}" aria-label="${t.name}" aria-pressed="${on}" data-pick-verdict="${k}" data-title-id="${esc(titleId)}">${ICONS.tiers[k]}</button>`;
  }).join('');

  const readout = currentTier && TIERS[currentTier]
    ? `<span class="chip ${TIERS[currentTier].cls}" aria-live="polite">${TIERS[currentTier].name}</span>`
    : `<span class="chip t-none" aria-live="polite">Pick one</span>`;

  return `
    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
      <div role="group" aria-label="Choose your verdict" style="display:inline-flex;gap:4px;padding:4px;border-radius:999px;background:rgba(11,10,18,.6);border:1px solid #3A3456">
        ${buttons}
      </div>
      ${readout}
    </div>
  `;
}

export function posterCardHtml(title, { showRank = null, showTier = true, sizeClass = 'card' } = {}) {
  const userVerdict = store.state.verdicts[title.id];
  const tierKey = userVerdict || title.tier;
  const tierChip = showTier && tierKey ? `<span class="chip v ${TIERS[tierKey].cls}"><i></i>${TIERS[tierKey].name}</span>` : '';
  const rankBadge = showRank ? `<span class="rank">${showRank}</span>` : '';

  return `
    <a class="${sizeClass}" href="#/title/${esc(title.id)}">
      <div class="poster ${title.g}">
        <span class="type">${esc(title.type)}</span>
        ${rankBadge}
        <div class="ini">${esc(title.ini)}</div>
        <div class="scrim"></div>
        ${tierChip}
      </div>
      <div style="margin-top:12px;font-weight:600;font-size:15px;line-height:1.3">${esc(title.title)}</div>
      <div class="muted" style="font-size:13px;margin-top:2px">${esc(title.meta)}</div>
    </a>
  `;
}

function resolveHeaderContext(activeNav) {
  const raw = (typeof location !== 'undefined' ? location.hash : '#/home').replace(/^#\/?/, '');
  const seg = raw.split('?')[0].split('/').filter(Boolean)[0] || 'home';
  const isNight = seg === 'canonverse' || seg === 'studio';
  let active = activeNav;
  if (seg === 'home') active = 'home';
  else if (seg === 'explore' || seg === 'title' || seg === 'tiers') active = 'explore';
  else if (seg === 'collections' || seg === 'collection') active = 'collections';
  else if (seg === 'kanongram') active = 'kanongram';
  else if (seg === 'playground') active = 'playground';
  else if (seg === 'taste') active = 'taste';
  else if (seg === 'media') active = 'media';
  else if (seg === 'cardverse') active = 'cardverse';
  else if (seg === 'canonverse') active = 'canonverse';
  else if (seg === 'studio') active = 'studio';
  else if (['library', 'profile', 'academy', 'awards', 'journey', 'contribute'].includes(seg)) active = '';
  return { isNight, active };
}

export function headerHtml(activeNav, { showSearch = true, hud = false } = {}) {
  const { isNight, active } = resolveHeaderContext(activeNav);

  const lightNavItems = [
    { id: 'home', label: 'Home', hash: '#/home', icon: ICONS.home },
    { id: 'explore', label: 'Explore', hash: '#/explore', icon: ICONS.explore },
    { id: 'collections', label: 'Collections', hash: '#/collections', icon: ICONS.collections },
    { id: 'kanongram', label: 'Kanongram', hash: '#/kanongram/feed', icon: ICONS.kanongram },
    { id: 'playground', label: 'Fan Playground', hash: '#/playground', icon: ICONS.playground },
    { id: 'taste', label: 'Taste Circle', hash: '#/taste', icon: ICONS.taste },
    { id: 'media', label: 'Media & News', hash: '#/media', icon: ICONS.media },
    { id: 'cardverse', label: 'Cardverse', hash: '#/cardverse/discover', icon: ICONS.cards }
  ];

  const nightNavItems = [
    { id: 'canonverse', label: 'Canonverse', hash: '#/canonverse/discover', icon: ICONS.collections },
    { id: 'studio', label: 'Kanon Studio', hash: '#/studio', icon: ICONS.academy }
  ];

  const navItems = isNight ? nightNavItems : lightNavItems;

  const navLinks = navItems.map((n) => {
    const isOn = active === n.id;
    return `<button type="button" class="hdr-nav-link ${isOn ? 'on' : ''}" aria-label="${n.label}" title="${n.label}" aria-current="${isOn ? 'page' : 'false'}" data-nav="${n.hash}">${n.icon}<span>${n.label}</span></button>`;
  }).join('');

  const bottomLinks = navItems.slice(0, 5).map((n) => {
    const isOn = active === n.id;
    return `<button type="button" class="bn-link ${isOn ? 'on' : ''}" aria-label="${n.label}" aria-current="${isOn ? 'page' : 'false'}" data-nav="${n.hash}">${n.icon}<span>${n.label.split(' ')[0]}</span></button>`;
  }).join('');

  const drawerLinks = navItems.map((n) => {
    const isOn = active === n.id;
    return `<button type="button" class="drawer-link ${isOn ? 'on' : ''} ${isNight ? 'night' : ''}" data-nav="${n.hash}">${n.icon}<span>${n.label}</span></button>`;
  }).join('');

  const expSwitchHtml = `
    <div class="exp-switch" role="group" aria-label="Experience selector">
      <button type="button" class="exp-btn light ${!isNight ? 'on' : ''}" data-exp-switch="light" aria-pressed="${!isNight}">
        <span class="exp-name">KanonLight</span>
        <span class="exp-sub">Anime &amp; Fandom</span>
      </button>
      <button type="button" class="exp-btn night ${isNight ? 'on' : ''}" data-exp-switch="night" aria-pressed="${isNight}">
        <span class="exp-name">KanonNight</span>
        <span class="exp-sub">Creator &amp; Stories</span>
      </button>
    </div>
  `;

  const user = store.state.user;
  const authRight = user
    ? `
      <div class="user-menu-wrap">
        <button type="button" class="av" id="user-menu-btn" aria-label="Account menu" aria-haspopup="menu" aria-expanded="false" style="width:40px;height:40px;border:1px solid #3A3456;color:#F2F2F3;cursor:pointer">${esc(user.initial)}</button>
        <div class="user-dropdown" id="user-dropdown" role="menu" hidden>
          <div style="padding:6px 10px 8px;border-bottom:1px solid #221E33;margin-bottom:4px">
            <div style="font-weight:700;font-size:14px">${esc(user.username)}</div>
            <div class="muted" style="font-size:12px">Mobile verified</div>
          </div>
          <div class="dd-group-lbl">My Account</div>
          <a href="#/profile/${esc(user.username)}" role="menuitem">My Profile</a>
          <a href="#/library" role="menuitem">My Library</a>
          <div class="dd-sep"></div>
          <div class="dd-group-lbl">Learning &amp; Progress</div>
          <a href="#/academy" role="menuitem">Kanon Academy</a>
          <a href="#/awards" role="menuitem">Awards &amp; Points</a>
          <div class="dd-sep"></div>
          <div class="dd-group-lbl">Contribute</div>
          <a href="#/contribute" role="menuitem">Contribution Center</a>
          <div class="dd-sep"></div>
          <div class="dd-group-lbl">Account</div>
          <button type="button" id="logout-btn" role="menuitem" style="color:#F07478">Sign Out</button>
        </div>
      </div>
    `
    : `
      <a class="btn ghost sm" href="#/login">Log in</a>
      <a class="btn mint sm" href="#/register">Sign up</a>
    `;

  const drawerProfileSection = user
    ? `
      <div style="border-top:1px solid #221E33;padding-top:14px">
        <div class="dd-group-lbl">My Account · @${esc(user.username)}</div>
        <a class="drawer-link" href="#/profile/${esc(user.username)}">My Profile</a>
        <a class="drawer-link" href="#/library">My Library</a>
        <div class="dd-group-lbl" style="margin-top:8px">Learning &amp; Progress</div>
        <a class="drawer-link" href="#/academy">Kanon Academy</a>
        <a class="drawer-link" href="#/awards">Awards &amp; Points</a>
        <div class="dd-group-lbl" style="margin-top:8px">Contribute</div>
        <a class="drawer-link" href="#/contribute">Contribution Center</a>
        <button type="button" class="drawer-link" id="drawer-logout-btn" style="color:#F07478;margin-top:8px">Sign Out</button>
      </div>
    `
    : `
      <div style="border-top:1px solid #221E33;padding-top:14px;display:flex;gap:10px">
        <a class="btn ghost" style="flex:1" href="#/login">Log in</a>
        <a class="btn mint" style="flex:1" href="#/register">Sign up</a>
      </div>
    `;

  const searchBox = showSearch
    ? `
      <div class="search-wrap hdr-search-wrap">
        <label class="hdr-search-label" style="display:flex;align-items:center;gap:10px;height:40px;padding:0 14px;border-radius:999px;background:#191626;border:1px solid #2D2842;min-width:220px">
          ${ICONS.search}
          <input id="global-search" aria-label="Search titles" placeholder="Search anime, manga, manhwa, novels" autocomplete="off" style="flex:1;min-width:0;background:none;border:0;color:#F2F2F3;font-size:13.5px;font-family:inherit">
        </label>
        <div class="search-dropdown" id="search-dropdown" hidden></div>
      </div>
    `
    : '';

  const menuSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>`;
  const closeSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>`;

  return `
    <header class="site-header ${hud ? 'hud-header' : ''} ${isNight ? 'kanon-night' : ''}">
      <div class="wrap hdr-top">
        <div class="world-wrap">
          <button type="button" class="world-btn" id="world-btn" aria-haspopup="menu" aria-expanded="false" aria-label="Switch world. Current: ${isNight ? 'KanonNight' : 'KanonLight'}">
            <span class="world-mark" style="background:${isNight ? '#966EFF' : '#2EF2A8'}">K</span>
            <span class="hdr-brand-text">${isNight ? 'KanonNight' : 'Kanon Light'}</span>
            <svg class="world-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
          </button>
          <div class="world-menu" id="world-menu" role="menu" hidden>
            <div class="dd-group-lbl">Switch world</div>
            <button type="button" class="world-opt ${!isNight ? 'on' : ''}" role="menuitemradio" aria-checked="${!isNight}" data-exp-switch="light">
              <span class="world-mark sm" style="background:#2EF2A8">K</span>
              <span class="world-txt"><b>KanonLight</b><small>Anime &amp; Fandom</small></span>
              ${!isNight ? '<span class="world-tick">Current</span>' : ''}
            </button>
            <button type="button" class="world-opt night ${isNight ? 'on' : ''}" role="menuitemradio" aria-checked="${isNight}" data-exp-switch="night">
              <span class="world-mark sm" style="background:#966EFF">K</span>
              <span class="world-txt"><b>KanonNight</b><small>Creator &amp; Stories</small></span>
              ${isNight ? '<span class="world-tick">Current</span>' : ''}
            </button>
          </div>
        </div>
        <div style="flex:1"></div>
        ${searchBox}
        ${authRight}
        <button type="button" class="mobile-menu-btn" id="mobile-nav-btn" aria-label="Open navigation menu" aria-expanded="false">${menuSvg}</button>
      </div>
      <div class="hdr-nav-row">
        <nav class="wrap hdr-nav-inner" aria-label="${isNight ? 'KanonNight navigation' : 'KanonLight navigation'}">
          ${navLinks}
        </nav>
      </div>
    </header>
    <div class="mobile-drawer-backdrop" id="mobile-drawer-backdrop" hidden>
      <aside class="mobile-drawer" aria-label="Mobile navigation">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="font-family:'Sora',sans-serif;font-weight:800;font-size:17px">${isNight ? 'KanonNight' : 'KanonLight'}</span>
          <button type="button" class="mobile-menu-btn" style="display:grid" id="mobile-drawer-close" aria-label="Close navigation menu">${closeSvg}</button>
        </div>
        ${expSwitchHtml}
        <div style="display:flex;flex-direction:column;gap:4px">
          <div class="dd-group-lbl">${isNight ? 'KanonNight · Creator & Stories' : 'KanonLight · Anime & Fandom'}</div>
          ${drawerLinks}
        </div>
        ${drawerProfileSection}
      </aside>
    </div>
    <nav class="bottom-nav" aria-label="Quick navigation">${bottomLinks}</nav>
  `;
}

export function renderSearchResults(query) {
  const q = query.trim().toLowerCase();
  if (!q) return '';
  const titleHits = TITLES.filter((t) => t.title.toLowerCase().includes(q) || t.type.toLowerCase().includes(q) || t.genres.some((g) => g.toLowerCase().includes(q))).slice(0, 4);
  const colHits = store.getAllCollections().filter((c) => c.title.toLowerCase().includes(q)).slice(0, 2);
  const userHits = USERS.filter((u) => u.username.toLowerCase().includes(q)).slice(0, 2);
  const clubHits = CLUBS.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 2);

  if (!titleHits.length && !colHits.length && !userHits.length && !clubHits.length) {
    return `<div class="muted" style="padding:14px;font-size:14px">No matches for "${esc(query)}".</div>`;
  }

  return [
    ...titleHits.map((t) => `
      <a class="search-item" href="#/title/${esc(t.id)}">
        <span class="mini ${t.g}" style="width:34px;height:48px;font-size:12px">${esc(t.ini)}</span>
        <span style="flex:1;min-width:0">
          <div style="font-weight:600;font-size:14px">${esc(t.title)}</div>
          <div class="muted" style="font-size:12px">${esc(t.type)} · ${esc(t.year)}</div>
        </span>
        ${chipHtml(t.tier)}
      </a>
    `),
    ...colHits.map((c) => `
      <a class="search-item" href="#/collection/${esc(c.id)}">
        <span class="av" style="border-radius:10px">C</span>
        <span style="flex:1"><div style="font-weight:600;font-size:14px">${esc(c.title)}</div><div class="muted" style="font-size:12px">Collection by ${esc(c.by)}</div></span>
      </a>
    `),
    ...clubHits.map((c) => `
      <a class="search-item" href="#/kanongram/clubs/${esc(c.id)}">
        <span class="mini ${c.g}" style="width:34px;height:34px;border-radius:10px">${esc(c.ini)}</span>
        <span style="flex:1"><div style="font-weight:600;font-size:14px">${esc(c.name)}</div><div class="muted" style="font-size:12px">Club · ${esc(c.members)} members</div></span>
      </a>
    `),
    ...userHits.map((u) => `
      <a class="search-item" href="#/profile/${esc(u.username)}">
        <span class="av">${esc(u.initial)}</span>
        <span style="flex:1"><div style="font-weight:600;font-size:14px">@${esc(u.username)}</div><div class="muted" style="font-size:12px">${u.tastePct}% taste match</div></span>
      </a>
    `)
  ].join('');
}
