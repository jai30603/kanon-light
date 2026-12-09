import {
  CARDVERSE_ELEMENTS,
  CARDVERSE_COLLECTIONS,
  CARDVERSE_CARDS,
  CARDVERSE_PACKS,
  CARDVERSE_MARKETPLACE,
  CARDVERSE_TRADES
} from '../data.js';
import { store, showToast, openModal } from '../store.js';
import { headerHtml, esc } from '../components.js';

let cvRarity = 'All';
let cvElement = 'all';
let cvCollection = 'all';
let cvSeason = 'all';
let vaultDuplicatesOnly = false;
let vaultSort = 'recent';
let mkMaxPrice = 'all';
let tradeTab = 'all';
let selectedPackId = null;
let packOpening = false;
let packRevealed = null;
let cardFlipped = false;
let dailyChestOpened = false;
let coinsBalance = 1650;
let matchRound = 0;
let matchHistory = [];
let chkAge = false;
let chkTerms = false;
let chkMethod = 0;
let chkPaid = false;

function getElement(id) {
  return CARDVERSE_ELEMENTS.find((e) => e.id === id) || CARDVERSE_ELEMENTS[0];
}

function rarityClass(rarity) {
  return 'cv-r-' + (rarity || 'bronze').toLowerCase();
}

function rarityChipClass(rarity) {
  return 'r-chip-' + (rarity || 'bronze').toLowerCase();
}

function cardArtSvg(card, el) {
  const col = el.color;
  const shapes = {
    ember: `<polygon points="50,14 82,78 18,78" fill="none" stroke="${col}" stroke-width="2.2"/><circle cx="50" cy="54" r="14" fill="${col}" fill-opacity=".22" stroke="${col}" stroke-width="1.5"/>`,
    tide: `<circle cx="50" cy="48" r="28" fill="none" stroke="${col}" stroke-width="2"/><path d="M22 52 Q36 38 50 52 T78 52" fill="none" stroke="${col}" stroke-width="2.2"/><path d="M26 62 Q38 50 50 62 T74 62" fill="none" stroke="${col}" stroke-width="1.6" opacity=".7"/>`,
    gale: `<circle cx="50" cy="50" r="26" fill="none" stroke="${col}" stroke-width="1.8" stroke-dasharray="6 4"/><path d="M30 44 C42 28, 62 28, 70 46 C76 60, 62 74, 46 70" fill="none" stroke="${col}" stroke-width="2.2"/>`,
    terra: `<polygon points="50,16 78,33 78,67 50,84 22,67 22,33" fill="none" stroke="${col}" stroke-width="2.2"/><polygon points="50,28 67,39 67,61 50,72 33,61 33,39" fill="${col}" fill-opacity=".15" stroke="${col}" stroke-width="1.4"/>`,
    umbra: `<circle cx="50" cy="50" r="26" fill="${col}" fill-opacity=".12" stroke="${col}" stroke-width="1.8"/><path d="M58 26 A22 22 0 1 0 72 66 A18 18 0 1 1 58 26 Z" fill="${col}" fill-opacity=".4"/>`,
    prism: `<polygon points="50,10 62,36 86,45 62,54 50,80 38,54 14,45 38,36" fill="${col}" fill-opacity=".16" stroke="${col}" stroke-width="2"/><circle cx="50" cy="45" r="7" fill="${col}"/>`
  };
  return `
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="1"/>
      ${shapes[card.motif] || shapes.prism}
      <text x="50" y="94" text-anchor="middle" fill="rgba(255,255,255,.55)" font-family="Sora,sans-serif" font-size="9" font-weight="700">${esc(card.name.split(' ').map((w) => w[0]).join(''))}</text>
    </svg>
  `;
}

function collectibleCardHtml(card, { instance = null, extraFooter = '' } = {}) {
  const el = getElement(card.element);
  const col = store.getCardverseCollection(card.collectionId);
  const href = instance
    ? `#/cardverse/card/${esc(card.id)}/${esc(instance.instanceId)}`
    : `#/cardverse/card/${esc(card.id)}`;

  return `
    <a href="${href}" class="cv-card ${rarityClass(card.rarity)}">
      <div class="cv-art">
        <span class="cv-num">#${esc(card.number)}</span>
        <span class="cv-el" title="${esc(el.name)} (${esc(el.tag)})" style="color:${el.color}">${el.symbol}</span>
        ${cardArtSvg(card, el)}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
        <span class="chip ${rarityChipClass(card.rarity)}" style="height:22px;font-size:11px;padding:0 8px">${esc(card.rarity)}</span>
        ${instance ? `<span class="cv-serial">${esc(instance.serial)}</span>` : `<span class="muted" style="font-size:11px">${esc(card.edition)}</span>`}
      </div>
      <div>
        <div style="font-weight:700;font-size:15px;line-height:1.25">${esc(card.name)}</div>
        <div class="muted" style="font-size:12px;margin-top:2px">${esc(col.name)} · ${esc(el.name)}</div>
      </div>
      ${extraFooter}
    </a>
  `;
}

function subNavHtml(active) {
  const tabs = [
    ['discover', 'Discover'],
    ['vault', 'My Vault'],
    ['packs', 'Packs'],
    ['marketplace', 'Marketplace'],
    ['trades', 'Trades'],
    ['showcase', 'Showcase'],
    ['arena', 'Battle Arena (Soon)']
  ];
  return `
    <nav class="sub" aria-label="Cardverse sections" style="margin-bottom:24px">
      ${tabs.map(([k, lbl]) => `<a class="${active === k ? 'on' : ''}" href="#/cardverse/${k}">${lbl}</a>`).join('')}
    </nav>
  `;
}

export function renderCardverse(sub = 'discover', param = null, extra = null) {
  const active = sub || 'discover';
  if (active === 'card' && param) return renderCardDetail(param, extra);
  if (active === 'vault') return renderVault();
  if (active === 'packs') return renderPacks();
  if (active === 'marketplace') return renderMarketplace();
  if (active === 'trades') return renderTrades();
  if (active === 'showcase') return renderShowcase();
  if (active === 'arena') return renderBattleArenaPreview();
  if (active === 'match') return renderPracticeMatch();
  if (active === 'checkout') return renderCheckoutPreview();
  return renderDiscover();
}

function filterCardsList(cards) {
  return cards.filter((c) => {
    if (cvRarity !== 'All' && c.rarity !== cvRarity) return false;
    if (cvElement !== 'all' && c.element !== cvElement) return false;
    if (cvCollection !== 'all' && c.collectionId !== cvCollection) return false;
    if (cvSeason !== 'all' && c.season !== cvSeason) return false;
    return true;
  });
}

function filtersBarHtml({ showDuplicates = false, showSort = false } = {}) {
  const rarities = ['All', 'Bronze', 'Silver', 'Gold', 'Diamond'];
  return `
    <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;margin-bottom:22px">
      <div style="display:flex;gap:6px;flex-wrap:wrap" role="group" aria-label="Filter by rarity">
        ${rarities.map((r) => `<button type="button" class="fil ${cvRarity === r ? 'on' : ''}" data-cv-rarity="${r}">${r}</button>`).join('')}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <select id="cv-el-sel" class="field" style="width:auto;min-height:36px;padding:6px 12px" aria-label="Filter by element">
          <option value="all" ${cvElement === 'all' ? 'selected' : ''}>All elements</option>
          ${CARDVERSE_ELEMENTS.map((e) => `<option value="${e.id}" ${cvElement === e.id ? 'selected' : ''}>${e.symbol} ${e.name} (Placeholder)</option>`).join('')}
        </select>
        <select id="cv-col-sel" class="field" style="width:auto;min-height:36px;padding:6px 12px" aria-label="Filter by collection">
          <option value="all" ${cvCollection === 'all' ? 'selected' : ''}>All collections</option>
          ${CARDVERSE_COLLECTIONS.map((c) => `<option value="${c.id}" ${cvCollection === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
        <select id="cv-season-sel" class="field" style="width:auto;min-height:36px;padding:6px 12px" aria-label="Filter by season">
          <option value="all" ${cvSeason === 'all' ? 'selected' : ''}>All seasons</option>
          <option value="Season One" ${cvSeason === 'Season One' ? 'selected' : ''}>Season One</option>
          <option value="Season Two" ${cvSeason === 'Season Two' ? 'selected' : ''}>Season Two</option>
        </select>
        ${showDuplicates ? `<button type="button" class="fil ${vaultDuplicatesOnly ? 'on' : ''}" id="cv-dup-toggle">Duplicates</button>` : ''}
        ${showSort ? `
          <select id="cv-vault-sort" class="field" style="width:auto;min-height:36px;padding:6px 12px" aria-label="Sort vault">
            <option value="recent" ${vaultSort === 'recent' ? 'selected' : ''}>Recently acquired</option>
            <option value="rarity" ${vaultSort === 'rarity' ? 'selected' : ''}>Rarity</option>
            <option value="name" ${vaultSort === 'name' ? 'selected' : ''}>Character name</option>
            <option value="collection" ${vaultSort === 'collection' ? 'selected' : ''}>Collection</option>
          </select>
        ` : ''}
      </div>
    </div>
  `;
}

function renderDiscover() {
  const vault = store.state.cardverseVault;
  const uniqueCount = new Set(vault.map((v) => v.cardId)).size;
  const featuredCard = CARDVERSE_CARDS[0];
  const filtered = filterCardsList(CARDVERSE_CARDS);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('discover')}

        <!-- Hero -->
        <section class="cv-hero" style="margin-bottom:32px">
          <div style="display:flex;flex-wrap:wrap;gap:32px;align-items:center;justify-content:space-between">
            <div style="flex:1 1 440px;min-width:0;display:flex;flex-direction:column;gap:16px">
              <div class="eyebrow">KANON LIGHT · COLLECTIBLE UNIVERSE</div>
              <h1 class="h" style="font-size:48px;font-weight:800;line-height:1.04">CARDVERSE</h1>
              <p class="muted" style="margin:0;font-size:17px;line-height:1.55;max-width:520px">A universe of characters. A collection of your own. Discover original collectibles, complete seasonal sets, and curate your showcase.</p>
              <div style="display:flex;gap:18px;flex-wrap:wrap;padding:6px 0">
                <div><div class="h" style="font-size:24px;color:#2EF2A8">${vault.length}</div><div class="muted" style="font-size:12px">Cards owned</div></div>
                <div><div class="h" style="font-size:24px">${uniqueCount}/${CARDVERSE_CARDS.length}</div><div class="muted" style="font-size:12px">Unique characters</div></div>
                <div><div class="h" style="font-size:24px">${vault.filter((v) => v.showcased).length}</div><div class="muted" style="font-size:12px">Showcased</div></div>
              </div>
              <div style="display:flex;gap:12px;flex-wrap:wrap">
                <a class="btn mint" href="#/cardverse/packs">Open Packs</a>
                <a class="btn ghost" href="#/cardverse/vault">View My Vault</a>
              </div>
            </div>
            <div style="flex:0 0 220px;margin:0 auto">
              ${collectibleCardHtml(featuredCard, { instance: vault[0] })}
            </div>
          </div>
        </section>

        <!-- Featured Cards + Filters -->
        <section style="margin-bottom:44px">
          <div class="sec">
            <div>
              <h2 class="h" style="font-size:26px">Discover Cards</h2>
              <div class="muted" style="font-size:14px;margin-top:4px">Original Cardverse characters across four rarities and six elements (placeholder)</div>
            </div>
          </div>
          ${filtersBarHtml()}
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:18px">
            ${filtered.length ? filtered.map((c) => collectibleCardHtml(c)).join('') : `<div class="panel muted" style="grid-column:1/-1;text-align:center">No cards match these filters.</div>`}
          </div>
        </section>

        <!-- Featured Collections -->
        <section>
          <div class="sec">
            <div>
              <h2 class="h" style="font-size:26px">Featured Collections</h2>
              <div class="muted" style="font-size:14px;margin-top:4px">Explore seasonal chapters and track completion</div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:18px">
            ${CARDVERSE_COLLECTIONS.map((col) => {
              const setCards = CARDVERSE_CARDS.filter((c) => c.collectionId === col.id);
              const ownedInSet = setCards.filter((c) => vault.some((v) => v.cardId === c.id)).length;
              const pct = Math.round((ownedInSet / Math.max(1, setCards.length)) * 100);
              return `
                <button type="button" class="panel col" data-pick-cv-col="${esc(col.id)}" style="text-align:left;color:inherit;font:inherit">
                  <div class="${col.g}" style="height:100px;border-radius:12px;display:flex;align-items:flex-end;padding:12px;font-family:'Sora',sans-serif;font-weight:700;font-size:13px">${esc(col.season)}</div>
                  <div style="font-weight:700;font-size:17px;margin-top:14px">${esc(col.name)}</div>
                  <p class="muted" style="margin:6px 0 12px;font-size:13px;line-height:1.45">${esc(col.desc)}</p>
                  <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px" class="muted">
                    <span>${ownedInSet} / ${setCards.length} collected</span>
                    <span>${pct}%</span>
                  </div>
                  <div class="bar"><i style="width:${pct}%;background:#2EF2A8"></i></div>
                </button>
              `;
            }).join('')}
          </div>
        </section>
      </main>
    </div>
  `;
}

function renderCardDetail(cardId, instanceId = null) {
  const card = store.getCardverseCard(cardId);
  const el = getElement(card.element);
  const col = store.getCardverseCollection(card.collectionId);
  const ownedInstances = store.state.cardverseVault.filter((v) => v.cardId === card.id);
  const instance = instanceId
    ? ownedInstances.find((v) => v.instanceId === instanceId) || ownedInstances[0]
    : ownedInstances[0] || null;
  const related = CARDVERSE_CARDS.filter((c) => c.id !== card.id && (c.collectionId === card.collectionId || c.element === card.element)).slice(0, 4);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('discover')}
        <div style="margin-bottom:20px">
          <a href="#/cardverse/discover" class="muted" style="font-size:14px;font-weight:600">← Back to Cardverse</a>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:36px;align-items:flex-start">
          <div style="flex:0 0 280px;margin:0 auto">
            ${!cardFlipped ? `
              <div class="cv-card ${rarityClass(card.rarity)}" style="padding:16px;cursor:default">
                <div class="cv-art">
                  <span class="cv-num">#${esc(card.number)}</span>
                  <span class="cv-el" style="color:${el.color}">${el.symbol}</span>
                  ${cardArtSvg(card, el)}
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <span class="chip ${rarityChipClass(card.rarity)}">${esc(card.rarity)}</span>
                  ${instance ? `<span class="cv-serial">${esc(instance.serial)}</span>` : `<span class="muted" style="font-size:12px">${esc(card.edition)}</span>`}
                </div>
              </div>
            ` : `
              <div class="cv-card" style="padding:24px;min-height:360px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;border-color:#C9B8FF;background:radial-gradient(circle at 50% 40%,rgba(130,90,255,.35),transparent 60%),linear-gradient(rgba(150,130,255,.1) 1px,transparent 1px) 0 0/28px 28px,linear-gradient(90deg,rgba(150,130,255,.1) 1px,transparent 1px) 0 0/28px 28px,#0A0814">
                <div class="eyebrow">Kanon Light</div>
                <div class="h" style="font-size:28px;margin-top:8px">Cardverse</div>
                <div class="muted" style="font-size:13px;margin-top:10px">Original character · #${esc(card.number)}</div>
                <div class="chip t-master" style="margin-top:14px">${esc(el.name)} Element</div>
              </div>
            `}
            <div style="display:flex;gap:8px;margin-top:12px">
              <button type="button" class="btn ghost sm" id="cv-flip-btn" style="flex:1">${cardFlipped ? 'Show front' : 'Flip card'}</button>
              <button type="button" class="btn ghost sm" id="cv-inspect-btn" style="flex:1">Inspect art</button>
            </div>
          </div>

          <div style="flex:1 1 480px;min-width:0;display:flex;flex-direction:column;gap:20px">
            <div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
                <span class="chip ${rarityChipClass(card.rarity)}">${esc(card.rarity)}</span>
                <span class="chip t-none" style="color:${el.color}">${el.symbol} ${esc(el.name)} (Placeholder)</span>
                <span class="chip ${ownedInstances.length ? 'mint-chip' : 't-none'}">${ownedInstances.length ? `Owned (${ownedInstances.length}x)` : 'Not in Vault'}</span>
              </div>
              <h1 class="h" style="font-size:40px;font-weight:800">${esc(card.name)}</h1>
              <div class="muted" style="font-size:16px;margin-top:4px">${esc(card.title)}</div>
            </div>

            <div class="panel">
              <h2 class="h" style="font-size:18px;margin-bottom:8px">Character Lore</h2>
              <p style="margin:0;color:#DAD8E6;line-height:1.6">${esc(card.lore)}</p>
            </div>

            <div class="panel">
              <h2 class="h" style="font-size:18px;margin-bottom:10px">Card Details</h2>
              <div class="fact"><span class="muted">Collection</span><span>${esc(col.name)}</span></div>
              <div class="fact"><span class="muted">Season</span><span>${esc(card.season)}</span></div>
              <div class="fact"><span class="muted">Edition</span><span>${esc(instance?.edition || card.edition)}</span></div>
              <div class="fact"><span class="muted">Card number</span><span>#${esc(card.number)}</span></div>
              ${instance ? `<div class="fact"><span class="muted">Instance serial</span><span style="color:#2EF2A8;font-weight:700">${esc(instance.serial)}</span></div>` : ''}
              <div class="fact"><span class="muted">Card history</span><span style="text-align:right;max-width:340px">${esc(card.history)}</span></div>
            </div>

            <div style="display:flex;gap:10px;flex-wrap:wrap">
              ${instance ? `
                <button type="button" class="btn ${instance.showcased ? 'on' : 'mint'}" data-toggle-showcase="${esc(instance.instanceId)}">
                  ${instance.showcased ? 'In Showcase' : 'Add to Showcase'}
                </button>
              ` : `<a class="btn mint" href="#/cardverse/packs">Find in Packs</a>`}
              <button type="button" class="btn ghost" data-pick-cv-col="${esc(col.id)}">View ${esc(col.name)}</button>
            </div>
          </div>
        </div>

        <section style="margin-top:44px">
          <h2 class="h" style="font-size:22px;margin-bottom:16px">Related Cards</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:18px">
            ${related.map((c) => collectibleCardHtml(c)).join('')}
          </div>
        </section>
      </main>
    </div>
  `;
}

function renderVault() {
  const vault = store.state.cardverseVault;
  const countsByCard = {};
  vault.forEach((v) => { countsByCard[v.cardId] = (countsByCard[v.cardId] || 0) + 1; });

  const resolved = vault.map((v) => ({
    instance: v,
    card: store.getCardverseCard(v.cardId)
  }));

  const filtered = resolved.filter(({ card }) => {
    if (cvRarity !== 'All' && card.rarity !== cvRarity) return false;
    if (cvElement !== 'all' && card.element !== cvElement) return false;
    if (cvCollection !== 'all' && card.collectionId !== cvCollection) return false;
    if (cvSeason !== 'all' && card.season !== cvSeason) return false;
    if (vaultDuplicatesOnly && (countsByCard[card.id] || 0) < 2) return false;
    return true;
  });

  const rarityRank = { Diamond: 4, Gold: 3, Silver: 2, Bronze: 1 };
  const sorted = [...filtered].sort((a, b) => {
    if (vaultSort === 'rarity') return rarityRank[b.card.rarity] - rarityRank[a.card.rarity];
    if (vaultSort === 'name') return a.card.name.localeCompare(b.card.name);
    if (vaultSort === 'collection') return a.card.collectionId.localeCompare(b.card.collectionId);
    return 0;
  });

  const uniqueChars = Object.keys(countsByCard).length;
  const completedSets = CARDVERSE_COLLECTIONS.filter((col) => {
    const setCards = CARDVERSE_CARDS.filter((c) => c.collectionId === col.id);
    return setCards.every((c) => countsByCard[c.id]);
  }).length;

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('vault')}

        <section class="panel" style="margin-bottom:28px">
          <div style="display:flex;flex-wrap:wrap;gap:28px;justify-content:space-between;align-items:center">
            <div>
              <div class="eyebrow">PERSONAL INVENTORY</div>
              <h1 class="h" style="font-size:32px;font-weight:800;margin-top:6px">My Vault</h1>
              <div class="muted" style="font-size:14px;margin-top:4px">Each owned card instance carries its own edition and serial number.</div>
            </div>
            <div style="display:flex;gap:28px;flex-wrap:wrap">
              <div class="stat"><div class="n" style="color:#2EF2A8">${vault.length}</div><div class="l">Total owned</div></div>
              <div class="stat"><div class="n">${uniqueChars}</div><div class="l">Unique</div></div>
              <div class="stat"><div class="n">${completedSets}/${CARDVERSE_COLLECTIONS.length}</div><div class="l">Sets completed</div></div>
            </div>
          </div>
        </section>

        ${filtersBarHtml({ showDuplicates: true, showSort: true })}

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:18px;margin-bottom:44px">
          ${sorted.length ? sorted.map(({ card, instance }) => collectibleCardHtml(card, {
            instance,
            extraFooter: `<div class="muted" style="font-size:11px">Acquired ${esc(instance.acquiredAt)}</div>`
          })).join('') : `<div class="panel muted" style="grid-column:1/-1;text-align:center">No owned cards match these filters.</div>`}
        </div>

        <section>
          <h2 class="h" style="font-size:22px;margin-bottom:14px">Collection Completion</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px">
            ${CARDVERSE_COLLECTIONS.map((col) => {
              const setCards = CARDVERSE_CARDS.filter((c) => c.collectionId === col.id);
              const owned = setCards.filter((c) => countsByCard[c.id]).length;
              const pct = Math.round((owned / Math.max(1, setCards.length)) * 100);
              return `
                <div class="panel" style="padding:18px">
                  <div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:8px">
                    <span>${esc(col.name)}</span>
                    <span class="muted" style="font-size:13px">${owned} / ${setCards.length}</span>
                  </div>
                  <div class="bar"><i style="width:${pct}%;background:#2EF2A8"></i></div>
                </div>
              `;
            }).join('')}
          </div>
        </section>
      </main>
    </div>
  `;
}

function renderPacks() {
  const activePack = CARDVERSE_PACKS.find((p) => p.id === selectedPackId) || null;

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('packs')}
        <div style="margin-bottom:24px">
          <div class="eyebrow">PROTOTYPE PACK EXPERIENCE</div>
          <h1 class="h" style="font-size:34px;font-weight:800;margin-top:6px">Cardverse Packs</h1>
          <p class="muted" style="margin:8px 0 0;font-size:15px">Preview pack contents and illustrative rarity odds before opening. Deterministic mock pulls—no real purchases.</p>
        </div>

        ${activePack ? `
          <section class="panel" style="margin-bottom:28px;border-color:#2EF2A8">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px">
              <span class="chip mint-chip">${esc(activePack.category)}</span>
              <button type="button" class="btn ghost sm" id="cv-pack-back">All Packs</button>
            </div>

            ${packRevealed ? `
              <h2 class="h" style="font-size:24px;margin-bottom:16px">Pack Opened — Mock Pulls Revealed</h2>
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:16px;margin-bottom:20px">
                ${packRevealed.map((item) => collectibleCardHtml(store.getCardverseCard(item.cardId), { instance: item })).join('')}
              </div>
              <div style="display:flex;gap:10px;flex-wrap:wrap">
                <a class="btn mint" href="#/cardverse/vault">Inspect in My Vault</a>
                <button type="button" class="btn ghost" id="cv-pack-reset">Open another</button>
              </div>
            ` : `
              <div style="display:flex;flex-wrap:wrap;gap:28px;align-items:center">
                <div class="${activePack.g} ${packOpening ? 'cv-pack-anim' : ''}" style="width:200px;height:270px;border-radius:18px;display:grid;place-items:center;padding:20px;text-align:center;border:1px solid rgba(255,255,255,.18);margin:0 auto">
                  <div>
                    <div class="eyebrow" style="color:#F2F2F3">${esc(activePack.cardCount)} Cards</div>
                    <div class="h" style="font-size:20px;margin-top:8px">${esc(activePack.name)}</div>
                  </div>
                </div>
                <div style="flex:1 1 360px;min-width:0;display:flex;flex-direction:column;gap:14px">
                  <h2 class="h" style="font-size:28px">${esc(activePack.name)}</h2>
                  <p class="muted" style="margin:0;line-height:1.55">${esc(activePack.desc)}</p>
                  <div>
                    <div style="font-size:13px;font-weight:600;margin-bottom:8px">Published Rarity Odds (Illustrative Only)</div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap">
                      ${activePack.odds.map((o) => `<span class="chip ${rarityChipClass(o.rarity)}">${esc(o.rarity)} ${esc(o.pct)}</span>`).join('')}
                    </div>
                  </div>
                  <div style="margin-top:6px">
                    <button type="button" class="btn mint lg" id="cv-open-pack-btn" ${packOpening ? 'disabled' : ''}>
                      ${packOpening ? 'Opening pack...' : 'Open Pack (Prototype)'}
                    </button>
                  </div>
                </div>
              </div>
            `}
          </section>
        ` : ''}

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px">
          ${CARDVERSE_PACKS.map((p) => `
            <button type="button" class="panel col" data-select-pack="${esc(p.id)}" style="text-align:left;color:inherit;font:inherit;display:flex;flex-direction:column;gap:12px">
              <div class="${p.g}" style="height:130px;border-radius:14px;display:flex;flex-direction:column;justify-content:space-between;padding:14px">
                <span class="chip t-none" style="align-self:flex-start;background:rgba(11,10,18,.7)">${esc(p.category)}</span>
                <span style="font-family:'Sora',sans-serif;font-weight:700;font-size:15px">${p.cardCount} Cards · ${esc(p.rarityLabel)}</span>
              </div>
              <div style="font-weight:700;font-size:17px">${esc(p.name)}</div>
              <div class="muted" style="font-size:13px;line-height:1.45">${esc(p.desc)}</div>
              <div class="muted" style="font-size:12px;margin-top:auto">${esc(p.availability)}</div>
            </button>
          `).join('')}
        </div>
      </main>
    </div>
  `;
}

function renderMarketplace() {
  const filtered = CARDVERSE_MARKETPLACE.filter((l) => {
    const c = store.getCardverseCard(l.cardId);
    if (cvRarity !== 'All' && c.rarity !== cvRarity) return false;
    if (cvElement !== 'all' && c.element !== cvElement) return false;
    if (cvCollection !== 'all' && c.collectionId !== cvCollection) return false;
    if (cvSeason !== 'all' && c.season !== cvSeason) return false;
    if (mkMaxPrice !== 'all' && l.priceNum > Number(mkMaxPrice)) return false;
    return true;
  });

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('marketplace')}
        <div style="display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between;align-items:flex-end;margin-bottom:20px">
          <div>
            <div class="eyebrow">PROTOTYPE EXCHANGE</div>
            <h1 class="h" style="font-size:34px;font-weight:800;margin-top:6px">Store &amp; Marketplace</h1>
            <p class="muted" style="margin:8px 0 0;font-size:15px">Preview of daily free chests, mock Kanon Points (KP) listings, and future checkout UI. No real transactions.</p>
          </div>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <span class="ui2-coin"><i></i>${coinsBalance.toLocaleString('en-US')} Coins (free)</span>
            <a class="btn ghost sm" href="#/cardverse/checkout">Future checkout →</a>
            <select id="cv-mk-price" class="field" style="width:auto" aria-label="Filter by max price">
              <option value="all" ${mkMaxPrice === 'all' ? 'selected' : ''}>Any mock price</option>
              <option value="500" ${mkMaxPrice === '500' ? 'selected' : ''}>Up to 500 KP</option>
              <option value="1200" ${mkMaxPrice === '1200' ? 'selected' : ''}>Up to 1,200 KP</option>
            </select>
          </div>
        </div>

        <section class="panel" style="padding:24px;display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap;margin-bottom:22px;border-color:rgba(150,110,255,.35)">
          <div>
            <div class="eyebrow">Daily Reward</div>
            <h2 class="h" style="font-size:24px;margin-top:4px">Free chest, every day</h2>
            <p class="muted" style="margin:6px 0 0;font-size:14px">Open it for free coins and a shard toward your next card upgrade.</p>
          </div>
          <button type="button" class="btn ${dailyChestOpened ? 'on' : 'mint'}" id="cv-open-chest" ${dailyChestOpened ? 'disabled' : ''}>
            ${dailyChestOpened ? 'Opened: +500 coins, +2 shards' : 'Open free chest'}
          </button>
        </section>

        ${filtersBarHtml()}

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:18px">
          ${filtered.map((l) => {
            const c = store.getCardverseCard(l.cardId);
            return `
              <div class="cv-card ${rarityClass(c.rarity)}">
                <a href="#/cardverse/card/${esc(c.id)}">
                  <div class="cv-art">
                    <span class="cv-num">${esc(l.serial)}</span>
                    <span class="cv-el" style="color:${getElement(c.element).color}">${getElement(c.element).symbol}</span>
                    ${cardArtSvg(c, getElement(c.element))}
                  </div>
                </a>
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <span class="chip ${rarityChipClass(c.rarity)}" style="height:22px;font-size:11px">${esc(c.rarity)}</span>
                  <span style="font-family:'Sora',sans-serif;font-weight:700;font-size:13px;color:#2EF2A8">${esc(l.priceMock)}</span>
                </div>
                <div style="font-weight:700;font-size:15px">${esc(c.name)}</div>
                <div class="muted" style="font-size:12px">Seller: @${esc(l.seller)} · ${esc(l.status)}</div>
                <button type="button" class="btn ghost sm" data-inspect-listing="${esc(l.id)}">Inspect listing</button>
              </div>
            `;
          }).join('')}
        </div>
      </main>
    </div>
  `;
}

function renderTrades() {
  const list = CARDVERSE_TRADES.map((t) => ({
    ...t,
    status: store.state.cardverseTradeStatuses[t.id] || t.status
  })).filter((t) => tradeTab === 'all' || t.direction === tradeTab);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('trades')}
        <div style="margin-bottom:24px">
          <div class="eyebrow">PEER-TO-PEER EXCHANGE PREVIEW</div>
          <h1 class="h" style="font-size:34px;font-weight:800;margin-top:6px">Trades</h1>
          <p class="muted" style="margin:8px 0 0;font-size:15px">Mock trade comparison interface. No real card transfers occur in this prototype.</p>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:22px" role="tablist">
          ${[['all', 'All'], ['incoming', 'Incoming'], ['outgoing', 'Outgoing'], ['completed', 'Completed'], ['history', 'History']].map(([k, lbl]) => `
            <button type="button" class="tab ${tradeTab === k ? 'on' : ''}" data-trade-tab="${k}">${lbl}</button>
          `).join('')}
        </div>

        <div style="display:flex;flex-direction:column;gap:16px">
          ${list.map((tr) => `
            <div class="panel">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
                <div style="display:flex;align-items:center;gap:10px">
                  <span class="av">${esc(tr.peer.charAt(0).toUpperCase())}</span>
                  <div>
                    <div style="font-weight:700">Trade with @${esc(tr.peer)}</div>
                    <div class="muted" style="font-size:12px">${esc(tr.direction)} · ${esc(tr.when)}</div>
                  </div>
                </div>
                <span class="chip ${tr.status === 'Completed' || tr.status === 'Accepted' ? 'mint-chip' : tr.status === 'Pending' ? 't-master' : 't-none'}">${esc(tr.status)}</span>
              </div>

              <div class="cv-trade-grid">
                <div class="cc" style="flex-direction:column;align-items:stretch;gap:8px">
                  <div class="muted" style="font-size:11px;font-weight:700;letter-spacing:.08em">YOUR OFFER</div>
                  ${tr.yourOffer.map((o) => {
                    const c = store.getCardverseCard(o.cardId);
                    return `<div style="display:flex;justify-content:space-between;font-size:14px"><b>${esc(c.name)}</b><span class="cv-serial">${esc(o.serial)}</span></div>`;
                  }).join('')}
                </div>
                <div class="h" style="text-align:center;color:#2EF2A8;font-size:18px">↔</div>
                <div class="cc" style="flex-direction:column;align-items:stretch;gap:8px">
                  <div class="muted" style="font-size:11px;font-weight:700;letter-spacing:.08em">THEIR OFFER</div>
                  ${tr.theirOffer.map((o) => {
                    const c = store.getCardverseCard(o.cardId);
                    return `<div style="display:flex;justify-content:space-between;font-size:14px"><b>${esc(c.name)}</b><span class="cv-serial">${esc(o.serial)}</span></div>`;
                  }).join('')}
                </div>
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:14px">
                <span class="muted" style="font-size:13px">${esc(tr.note)}</span>
                ${tr.status === 'Pending' ? `
                  <div style="display:flex;gap:8px">
                    <button type="button" class="btn mint sm" data-trade-act="${esc(tr.id)}:Accepted">Accept (Mock)</button>
                    <button type="button" class="btn ghost sm" data-trade-act="${esc(tr.id)}:Rejected">Decline</button>
                  </div>
                ` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      </main>
    </div>
  `;
}

function renderShowcase() {
  const vault = store.state.cardverseVault;
  const showcased = vault.filter((v) => v.showcased);
  const available = vault.filter((v) => !v.showcased);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('showcase')}
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:24px">
          <div>
            <div class="eyebrow">PERSONAL DISPLAY</div>
            <h1 class="h" style="font-size:34px;font-weight:800;margin-top:6px">Showcase</h1>
            <p class="muted" style="margin:8px 0 0;font-size:15px">Curate up to 4 cards from your Vault to highlight on your profile.</p>
          </div>
          <a class="btn ghost" href="#/profile/${esc(store.state.user?.username || 'jail')}">View Profile</a>
        </div>

        <section style="margin-bottom:36px">
          <h2 class="h" style="font-size:20px;margin-bottom:14px">Currently Showcased (${showcased.length}/4)</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:18px">
            ${showcased.map((inst) => collectibleCardHtml(store.getCardverseCard(inst.cardId), {
              instance: inst,
              extraFooter: `<button type="button" class="btn ghost sm" data-toggle-showcase="${esc(inst.instanceId)}" style="margin-top:4px">Remove</button>`
            })).join('')}
          </div>
        </section>

        <section>
          <h2 class="h" style="font-size:20px;margin-bottom:14px">Add from Your Vault</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:18px">
            ${available.length ? available.map((inst) => collectibleCardHtml(store.getCardverseCard(inst.cardId), {
              instance: inst,
              extraFooter: `<button type="button" class="btn mint sm" data-toggle-showcase="${esc(inst.instanceId)}" style="margin-top:4px">Feature in Showcase</button>`
            })).join('') : `<div class="panel muted" style="grid-column:1/-1">All owned cards are currently showcased!</div>`}
          </div>
        </section>
      </main>
    </div>
  `;
}

function renderBattleArenaPreview() {
  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('arena')}
        <section class="cv-hero" style="text-align:center;padding:52px 28px">
          <span class="chip t-master" style="margin-bottom:14px">Coming Soon · Practice Mockup Available</span>
          <h1 class="h" style="font-size:40px;font-weight:800">Cardverse Battle Arena</h1>
          <p class="muted" style="margin:12px auto 24px;font-size:16px;max-width:560px;line-height:1.6">Build a deck and face another fan using Hype, Heart, Mind, and Edge stats. Quick matches, no real-money wagers.</p>
          <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
            <a class="btn mint" href="#/cardverse/match">Play a practice match</a>
            <a class="btn ghost" href="#/cardverse/discover">Explore Cards in Discover</a>
          </div>
        </section>
      </main>
    </div>
  `;
}

function renderPracticeMatch() {
  const statNames = ['Hype', 'Heart', 'Mind', 'Edge'];
  const myDeck = [
    { name: 'Kaelen Vey', ini: 'KV', rl: '★ Diamond', rc: '#FFD166', g: 'g1', ver: 'Gold', s: [92, 70, 55, 88] },
    { name: 'Seraphina Nox', ini: 'SN', rl: '✦ Gold', rc: '#C9B8FF', g: 'g2', ver: 'Silver', s: [60, 74, 90, 71] },
    { name: 'Orin Sol', ini: 'OS', rl: '◆ Silver', rc: '#86CBFF', g: 'g3', ver: 'Bronze', s: [66, 58, 77, 69] }
  ];
  const oppDeck = [
    { name: 'Varek Thorne', ini: 'VT', rl: '◆ Silver', rc: '#86CBFF', g: 'g4', s: [78, 49, 72, 81] },
    { name: 'Lyra Ash', ini: 'LA', rl: '✦ Gold', rc: '#C9B8FF', g: 'g5', s: [55, 61, 84, 90] },
    { name: 'Noa Ember', ini: 'NE', rl: '◆ Silver', rc: '#86CBFF', g: 'g1', s: [74, 63, 52, 79] }
  ];
  const idx = Math.min(matchRound, 2);
  const me = myDeck[idx];
  const op = oppDeck[idx];
  const myScore = matchHistory.filter((x) => x.out === 'Won').length;
  const oppScore = matchHistory.filter((x) => x.out === 'Lost').length;
  const over = matchRound >= 3;
  const won = myScore > oppScore;

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:960px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px;flex-wrap:wrap;gap:12px">
          <a href="#/cardverse/arena" class="muted" style="font-size:14px;font-weight:600">← Leave match</a>
          <span class="h" style="font-size:17px">Practice match vs Rival_07 (sample)</span>
          <span class="chip mint-chip">Score ${myScore} : ${oppScore}</span>
        </div>

        ${!over ? `
          <div style="text-align:center">
            <div class="eyebrow">Round ${matchRound + 1} of 3</div>
            <h1 class="h" style="font-size:30px;font-weight:800;margin-top:6px">Pick the stat to play</h1>
            <p class="muted" style="font-size:14px;margin:6px 0 0">Higher number wins the round. Best of three.</p>
          </div>
          <div style="display:flex;justify-content:center;align-items:center;gap:32px;margin-top:28px;flex-wrap:wrap">
            <div class="ui2-battle-card ${me.g}" style="--rc:${me.rc}">
              <div class="ini">${esc(me.ini)}</div>
              <div><span class="chip t-none" style="background:rgba(11,10,18,.75);border-color:${me.rc};color:${me.rc}">${esc(me.rl)}</span></div>
              <div><div class="h" style="font-size:20px">${esc(me.name)}</div><div style="font-size:12px;color:#DAD8E6">Your card · ${esc(me.ver)}</div></div>
            </div>
            <div class="h" style="font-size:32px;color:#2EF2A8">VS</div>
            <div class="ui2-battle-card ${op.g}" style="--rc:${op.rc}">
              <div class="ini">${esc(op.ini)}</div>
              <div><span class="chip t-none" style="background:rgba(11,10,18,.75);border-color:${op.rc};color:${op.rc}">${esc(op.rl)}</span></div>
              <div><div class="h" style="font-size:20px">${esc(op.name)}</div><div style="font-size:12px;color:#DAD8E6">Rival_07 · stats hidden</div></div>
            </div>
          </div>
          <div style="max-width:420px;margin:26px auto 0;display:flex;flex-direction:column;gap:10px">
            ${statNames.map((lbl, k) => `
              <button type="button" class="ui2-stat-btn" data-play-stat="${k}">
                <span>${lbl}</span><b>${me.s[k]}</b>
              </button>
            `).join('')}
          </div>
        ` : `
          <section class="panel" style="padding:40px 24px;text-align:center">
            <div class="eyebrow">Match Over</div>
            <div class="h" style="font-size:56px;font-weight:800;margin-top:10px">${myScore} : ${oppScore}</div>
            <h2 class="h" style="font-size:26px;margin-top:10px">${won ? 'You won the match' : myScore === oppScore ? 'A draw' : 'You lost this one'}</h2>
            <p class="muted" style="font-size:14px;margin:10px auto 22px;max-width:460px">
              ${won ? 'Reward: +120 coins and 1 shard (sample). Rewards are free items only.' : 'Reward: +20 coins for playing (sample). Try another stat order next time.'}
            </p>
            <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
              <button type="button" class="btn mint" id="cv-match-again">Play again</button>
              <a class="btn ghost" href="#/cardverse/discover">Back to collection</a>
            </div>
          </section>
        `}

        ${matchHistory.length ? `
          <div class="panel" style="max-width:460px;margin:22px auto 0;padding:16px 20px">
            ${matchHistory.map((h) => `
              <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #221E33;font-size:14px">
                <span>Round ${h.round}: ${h.stat} ${h.mine} vs ${h.theirs}</span>
                <b style="color:${h.out === 'Won' ? '#2EF2A8' : h.out === 'Lost' ? '#F07478' : '#A9A7B8'}">${h.out}</b>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </main>
    </div>
  `;
}

function renderCheckoutPreview() {
  const methods = ['UPI (Google Pay, PhonePe, others)', 'Debit or credit card', 'Net banking'];
  const canPay = chkAge && chkTerms;
  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:1020px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:22px;flex-wrap:wrap;gap:12px">
          <a href="#/cardverse/marketplace" class="muted" style="font-size:14px;font-weight:600">← Back to Store &amp; Marketplace</a>
          <span class="chip t-warn">Future Feature Preview · Admin Switch OFF</span>
        </div>

        ${!chkPaid ? `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px;align-items:start">
            <section style="display:flex;flex-direction:column;gap:18px">
              <div><div class="eyebrow">Checkout (Mockup)</div><h1 class="h" style="font-size:32px;font-weight:800;margin-top:6px">Confirm your purchase</h1></div>
              <div class="panel" style="padding:22px">
                <h2 class="h" style="font-size:17px;margin-bottom:12px">1. Confirm you can buy</h2>
                <label class="ui2-chk"><input type="checkbox" id="chk-age" ${chkAge ? 'checked' : ''}> I am 18 or older, or a parent or guardian has agreed to this purchase.</label>
                <label class="ui2-chk" style="margin-top:10px"><input type="checkbox" id="chk-terms" ${chkTerms ? 'checked' : ''}> I understand this card is a digital item with no cash value and is not an investment.</label>
              </div>
              <div class="panel" style="padding:22px">
                <h2 class="h" style="font-size:17px;margin-bottom:12px">2. Pay with</h2>
                <div style="display:flex;flex-direction:column;gap:8px">
                  ${methods.map((m, i) => `
                    <button type="button" class="ui2-opt ${chkMethod === i ? 'sel' : ''}" data-chk-method="${i}">
                      <span class="dot"></span><span>${esc(m)}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
              <button type="button" class="btn mint" id="chk-pay-btn" ${canPay ? '' : 'disabled'}>Pay ₹199 (Mock)</button>
            </section>
            <aside class="panel" style="padding:24px">
              <div class="eyebrow">Order Summary</div>
              <div style="margin-top:14px">
                <div class="h" style="font-size:20px">Kaelen Vey · Limited Edition #37/100</div>
                <div class="muted" style="font-size:13px;margin-top:4px">Gold Edition · Ember Element</div>
              </div>
              <div style="margin-top:18px;border-top:1px solid #221E33;padding-top:12px;display:flex;flex-direction:column;gap:8px;font-size:14px">
                <div style="display:flex;justify-content:space-between"><span class="muted">Card</span><span>₹169</span></div>
                <div style="display:flex;justify-content:space-between"><span class="muted">GST (sample)</span><span>₹30</span></div>
                <div style="display:flex;justify-content:space-between;font-weight:700;font-size:16px;border-top:1px solid #221E33;padding-top:8px"><span>Total</span><span>₹199</span></div>
              </div>
            </aside>
          </div>
        ` : `
          <section class="panel" style="padding:48px 24px;text-align:center">
            <span class="chip mint-chip">Mock Receipt · No Real Charge</span>
            <h2 class="h" style="font-size:30px;margin-top:14px">Order KL-ORD-0001 Confirmed (Sample)</h2>
            <p class="muted" style="font-size:15px;margin:10px auto 22px;max-width:480px">This is a future checkout UI preview only; no real payment was processed.</p>
            <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
              <button type="button" class="btn mint" id="chk-reset-btn">Reset preview</button>
              <a class="btn ghost" href="#/cardverse/marketplace">Back to Store</a>
            </div>
          </section>
        `}
      </main>
    </div>
  `;
}

export function bindCardverse(root, rerender) {
  root.querySelectorAll('[data-cv-rarity]').forEach((b) => {
    b.addEventListener('click', () => { cvRarity = b.dataset.cvRarity; rerender(); });
  });
  root.querySelector('#cv-el-sel')?.addEventListener('change', (e) => { cvElement = e.target.value; rerender(); });
  root.querySelector('#cv-col-sel')?.addEventListener('change', (e) => { cvCollection = e.target.value; rerender(); });
  root.querySelector('#cv-season-sel')?.addEventListener('change', (e) => { cvSeason = e.target.value; rerender(); });
  root.querySelector('#cv-dup-toggle')?.addEventListener('click', () => { vaultDuplicatesOnly = !vaultDuplicatesOnly; rerender(); });
  root.querySelector('#cv-vault-sort')?.addEventListener('change', (e) => { vaultSort = e.target.value; rerender(); });
  root.querySelector('#cv-mk-price')?.addEventListener('change', (e) => { mkMaxPrice = e.target.value; rerender(); });
  root.querySelectorAll('[data-trade-tab]').forEach((b) => {
    b.addEventListener('click', () => { tradeTab = b.dataset.tradeTab; rerender(); });
  });

  root.querySelectorAll('[data-pick-cv-col]').forEach((b) => {
    b.addEventListener('click', () => {
      cvCollection = b.dataset.pickCvCol;
      cvRarity = 'All';
      location.hash = '#/cardverse/discover';
      rerender();
    });
  });

  root.querySelectorAll('[data-toggle-showcase]').forEach((b) => {
    b.addEventListener('click', (e) => {
      e.preventDefault();
      const id = b.dataset.toggleShowcase;
      store.update((s) => {
        const inst = s.cardverseVault.find((v) => v.instanceId === id);
        if (!inst) return;
        if (!inst.showcased && s.cardverseVault.filter((v) => v.showcased).length >= 4) {
          showToast('Showcase holds up to 4 cards');
          return;
        }
        inst.showcased = !inst.showcased;
        showToast(inst.showcased ? 'Added to Showcase' : 'Removed from Showcase');
      });
    });
  });

  root.querySelector('#cv-inspect-btn')?.addEventListener('click', () => {
    const parts = location.hash.split('/');
    const card = store.getCardverseCard(parts[3]);
    const el = getElement(card.element);
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <span class="chip ${rarityChipClass(card.rarity)}">${esc(card.rarity)} · #${esc(card.number)}</span>
        <button type="button" class="btn ghost sm" data-close-modal>Close</button>
      </div>
      <div class="cv-art" style="max-width:300px;margin:0 auto 14px">
        <span class="cv-el" style="color:${el.color}">${el.symbol}</span>
        ${cardArtSvg(card, el)}
      </div>
      <div style="text-align:center">
        <div class="h" style="font-size:22px">${esc(card.name)}</div>
        <div class="muted" style="font-size:13px;margin-top:4px">${esc(card.title)} · ${esc(el.name)} (${esc(el.tag)})</div>
      </div>
    `);
  });

  // Packs
  root.querySelectorAll('[data-select-pack]').forEach((b) => {
    b.addEventListener('click', () => {
      selectedPackId = b.dataset.selectPack;
      packRevealed = null;
      packOpening = false;
      rerender();
    });
  });
  root.querySelector('#cv-pack-back')?.addEventListener('click', () => { selectedPackId = null; packRevealed = null; rerender(); });
  root.querySelector('#cv-pack-reset')?.addEventListener('click', () => { packRevealed = null; rerender(); });

  root.querySelector('#cv-open-pack-btn')?.addEventListener('click', () => {
    const pack = CARDVERSE_PACKS.find((p) => p.id === selectedPackId);
    if (!pack || packOpening) return;
    packOpening = true;
    rerender();
    setTimeout(() => {
      const pulls = pack.mockPullIds.map((cid, idx) => ({
        instanceId: 'inst-pack-' + Date.now() + '-' + idx,
        cardId: cid,
        serial: '#' + String(100 + idx * 17).padStart(3, '0') + '/500',
        edition: store.getCardverseCard(cid).edition,
        acquiredAt: 'Just now',
        showcased: false
      }));
      packOpening = false;
      packRevealed = pulls;
      store.update((s) => { s.cardverseVault = [...pulls, ...s.cardverseVault]; });
      showToast(`Opened ${pack.name} (Mock Pulls)`);
    }, 850);
  });

  // Marketplace
  root.querySelectorAll('[data-inspect-listing]').forEach((b) => {
    b.addEventListener('click', () => {
      const listing = CARDVERSE_MARKETPLACE.find((x) => x.id === b.dataset.inspectListing);
      if (!listing) return;
      const card = store.getCardverseCard(listing.cardId);
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
          <span class="chip t-none">Prototype Listing</span>
          <button type="button" class="btn ghost sm" data-close-modal>Close</button>
        </div>
        <h3 class="h" style="font-size:22px;margin-bottom:6px">${esc(card.name)} (${esc(listing.serial)})</h3>
        <div class="muted" style="font-size:14px;margin-bottom:14px">Seller: @${esc(listing.seller)} · Mock Value: <b style="color:#2EF2A8">${esc(listing.priceMock)}</b></div>
        <p class="muted" style="margin:0 0 18px;font-size:13px;line-height:1.5">This Marketplace view is a UI prototype only. No real purchases, escrow, or ownership transfers are implemented.</p>
        <a class="btn mint" href="#/cardverse/card/${esc(card.id)}" data-close-modal style="width:100%">Inspect Card Definition</a>
      `);
    });
  });

  // Trades
  root.querySelectorAll('[data-trade-act]').forEach((b) => {
    b.addEventListener('click', () => {
      const [tid, next] = b.dataset.tradeAct.split(':');
      store.update((s) => { s.cardverseTradeStatuses[tid] = next; });
      showToast(`Trade marked ${next} (Prototype UI)`);
    });
  });

  // UI Direction (2) additions: Card Flip, Daily Chest, Practice Match, Checkout Preview
  root.querySelector('#cv-flip-btn')?.addEventListener('click', () => {
    cardFlipped = !cardFlipped;
    rerender();
  });

  root.querySelector('#cv-open-chest')?.addEventListener('click', () => {
    if (dailyChestOpened) return;
    dailyChestOpened = true;
    coinsBalance += 500;
    showToast('Opened daily chest: +500 coins, +2 shards (mock)');
    rerender();
  });

  root.querySelectorAll('[data-play-stat]').forEach((b) => {
    b.addEventListener('click', () => {
      const k = Number(b.dataset.playStat);
      const statNames = ['Hype', 'Heart', 'Mind', 'Edge'];
      const myStats = [[92, 70, 55, 88], [60, 74, 90, 71], [66, 58, 77, 69]][Math.min(matchRound, 2)];
      const opStats = [[78, 49, 72, 81], [55, 61, 84, 90], [74, 63, 52, 79]][Math.min(matchRound, 2)];
      const mine = myStats[k];
      const theirs = opStats[k];
      const out = mine > theirs ? 'Won' : mine < theirs ? 'Lost' : 'Tie';
      matchHistory.push({ round: matchRound + 1, stat: statNames[k], mine, theirs, out });
      matchRound += 1;
      if (matchRound >= 3) {
        const wins = matchHistory.filter((x) => x.out === 'Won').length;
        const losses = matchHistory.filter((x) => x.out === 'Lost').length;
        coinsBalance += wins > losses ? 120 : 20;
      }
      rerender();
    });
  });

  root.querySelector('#cv-match-again')?.addEventListener('click', () => {
    matchRound = 0;
    matchHistory = [];
    rerender();
  });

  root.querySelector('#chk-age')?.addEventListener('change', (e) => { chkAge = e.target.checked; rerender(); });
  root.querySelector('#chk-terms')?.addEventListener('change', (e) => { chkTerms = e.target.checked; rerender(); });
  root.querySelectorAll('[data-chk-method]').forEach((b) => {
    b.addEventListener('click', () => { chkMethod = Number(b.dataset.chkMethod); rerender(); });
  });
  root.querySelector('#chk-pay-btn')?.addEventListener('click', () => { chkPaid = true; rerender(); });
  root.querySelector('#chk-reset-btn')?.addEventListener('click', () => { chkPaid = false; chkAge = false; chkTerms = false; rerender(); });
}
