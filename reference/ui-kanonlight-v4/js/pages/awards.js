import { PROGRESSION_CONFIG, AWARDS_DATA, BADGES_DATA, ACHIEVEMENTS_DATA, POINT_HISTORY_DATA, ACADEMY_EXAMS } from '../data.js';
import { store, openModal, showToast } from '../store.js';
import { headerHtml, esc } from '../components.js';

let badgeCat = 'All Badges';
let badgeStatus = 'all'; // 'all' | 'earned' | 'locked'
let achFilter = 'all'; // 'all' | 'ongoing' | 'completed'
let historyFilter = 'all'; // 'all' | 'aura' | 'xp'
let featuredBadgeIds = BADGES_DATA.filter((b) => b.earned).slice(0, 2).map((b) => b.id);

function toneClass(tone, earned) {
  if (!earned) return 'tone-locked';
  if (tone === 'gold') return 'tone-gold';
  if (tone === 'mint') return 'tone-mint';
  if (tone === 'sky') return 'tone-sky';
  return 'tone-lavender';
}

export function renderAwards() {
  const user = store.getUser(store.state.user?.username || 'jail');
  const { aura, xp } = PROGRESSION_CONFIG;

  const span = Math.max(1, xp.nextLevelTarget - xp.currentLevelFloor);
  const gainedInLevel = Math.max(0, xp.total - xp.currentLevelFloor);
  const xpPct = Math.min(100, Math.round((gainedInLevel / span) * 100));
  const xpRemaining = Math.max(0, xp.nextLevelTarget - xp.total);

  const earnedAwards = AWARDS_DATA.filter((a) => a.earned).length;
  const earnedBadges = BADGES_DATA.filter((b) => b.earned).length;
  const completedAch = ACHIEVEMENTS_DATA.filter((a) => a.completed).length;

  const badgeCats = ['All Badges', 'Community', 'Discovery', 'Collection', 'Special'];
  const filteredBadges = BADGES_DATA.filter((b) => {
    if (badgeCat !== 'All Badges' && b.category !== badgeCat) return false;
    if (badgeStatus === 'earned' && !b.earned) return false;
    if (badgeStatus === 'locked' && b.earned) return false;
    return true;
  });

  const filteredAch = ACHIEVEMENTS_DATA.filter((a) => {
    if (achFilter === 'ongoing') return !a.completed;
    if (achFilter === 'completed') return a.completed;
    return true;
  });

  const filteredHistory = POINT_HISTORY_DATA.filter((h) => {
    if (historyFilter === 'all') return true;
    return h.type === historyFilter;
  });

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;display:flex;flex-direction:column;gap:40px">
        <!-- A. Page Hero — YOUR JOURNEY -->
        <section class="journey-hero">
          <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:center;justify-content:space-between">
            <div style="display:flex;gap:20px;align-items:center;flex:1 1 420px;min-width:0">
              <a href="#/profile/${esc(user.username)}" class="${user.g}" style="width:76px;height:76px;border-radius:50%;display:grid;place-items:center;font-family:'Sora',sans-serif;font-weight:800;font-size:28px;color:#F2F2F3;box-shadow:0 0 0 3px #2EF2A8;flex:none">${esc(user.initial)}</a>
              <div style="min-width:0">
                <div class="eyebrow">YOUR JOURNEY</div>
                <h1 class="h" style="font-size:38px;font-weight:800;line-height:1.08;margin-top:6px">Awards, Badges &amp; Points</h1>
                <p class="muted" style="margin:8px 0 0;font-size:15px;line-height:1.5">Every contribution leaves a mark. Every milestone becomes part of your story.</p>
              </div>
            </div>

            <div style="display:flex;gap:24px;flex-wrap:wrap;align-items:center">
              <div class="stat"><div class="n" style="color:#C9B8FF">${aura.symbol} ${aura.balance.toLocaleString('en-US')}</div><div class="l">Aura</div></div>
              <div class="stat"><div class="n" style="color:#2EF2A8">Lv. ${xp.level}</div><div class="l">${xp.total.toLocaleString('en-US')} XP</div></div>
              <div class="stat"><div class="n">${earnedAwards + earnedBadges}</div><div class="l">Collected</div></div>
              <div class="stat"><div class="n">${completedAch}/${ACHIEVEMENTS_DATA.length}</div><div class="l">Achievements</div></div>
            </div>
          </div>
        </section>

        <!-- B. Aura & XP Overview -->
        <section>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:20px">
            <!-- Aura Panel -->
            <div class="aura-panel">
              <div style="display:flex;align-items:center;gap:14px">
                <div class="aura-sigil" aria-hidden="true">${aura.symbol}</div>
                <div style="flex:1;min-width:0">
                  <div class="eyebrow" style="color:#C9B8FF">Aura Points</div>
                  <div style="font-weight:600;font-size:15px;margin-top:2px">${esc(aura.identityLabel)}</div>
                </div>
                <span class="chip t-master">Standing</span>
              </div>
              <div style="display:flex;align-items:baseline;gap:10px">
                <div class="h" style="font-size:42px;font-weight:800;color:#E6DEFF">${aura.balance.toLocaleString('en-US')}</div>
                <span class="muted" style="font-size:14px">Aura (sample)</span>
              </div>
              <p class="muted" style="margin:0;font-size:14px;line-height:1.5">${esc(aura.subtitle)}. Separate from XP—reflects presence and recognition across Kanon Light.</p>
              <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:auto">
                <button type="button" class="btn ghost sm" data-jump-history="aura">View Aura history</button>
              </div>
            </div>

            <!-- XP Panel -->
            <div class="xp-panel">
              <div style="display:flex;align-items:center;gap:14px">
                <div class="xp-sigil" aria-hidden="true">${xp.symbol}</div>
                <div style="flex:1;min-width:0">
                  <div class="eyebrow">Experience Points</div>
                  <div style="font-weight:600;font-size:15px;margin-top:2px">Level ${xp.level} · ${esc(xp.levelTitle)}</div>
                </div>
                <span class="chip mint-chip">Lv. ${xp.level}</span>
              </div>
              <div style="display:flex;align-items:baseline;gap:10px">
                <div class="h" style="font-size:42px;font-weight:800;color:#2EF2A8">${xp.total.toLocaleString('en-US')}</div>
                <span class="muted" style="font-size:14px">Total XP (sample)</span>
              </div>
              <div>
                <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px">
                  <span class="muted">Progress to Level ${xp.nextLevel}</span>
                  <span style="font-weight:600">${xpRemaining.toLocaleString('en-US')} XP remaining</span>
                </div>
                <div class="xp-bar" role="progressbar" aria-valuenow="${xpPct}" aria-valuemin="0" aria-valuemax="100" aria-label="XP progress to next level">
                  <i style="width:${xpPct}%"></i>
                </div>
              </div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:auto">
                <button type="button" class="btn mint sm" id="xp-details-btn">XP progression</button>
                <button type="button" class="btn ghost sm" data-jump-history="xp">View XP history</button>
              </div>
            </div>
          </div>
        </section>

        <!-- C. Awards Showcase -->
        <section>
          <div class="sec">
            <div>
              <h2 class="h" style="font-size:26px">Awards Showcase</h2>
              <div class="muted" style="font-size:14px;margin-top:4px">${earnedAwards} of ${AWARDS_DATA.length} awards earned (illustrative sample)</div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px">
            ${AWARDS_DATA.map((a) => `
              <button type="button" class="award-card ${a.earned ? 'earned' : 'locked'}" data-open-award="${esc(a.id)}">
                <div style="display:flex;align-items:center;gap:14px;width:100%">
                  <div class="award-emblem ${toneClass(a.tone, a.earned)}">${esc(a.emblem)}</div>
                  <div style="flex:1;min-width:0">
                    <div style="font-weight:700;font-size:16px">${esc(a.name)}</div>
                    <div class="muted" style="font-size:12px;margin-top:2px">${esc(a.rarity)} · ${a.earned ? 'Earned ' + esc(a.date) : 'Locked'}</div>
                  </div>
                </div>
                <p class="muted" style="margin:0;font-size:14px;line-height:1.5">${esc(a.shortDesc)}</p>
              </button>
            `).join('')}
          </div>
        </section>

        <!-- D. Badge Collection -->
        <section>
          <div class="sec">
            <div>
              <h2 class="h" style="font-size:26px">Badge Collection</h2>
              <div class="muted" style="font-size:14px;margin-top:4px">${earnedBadges} of ${BADGES_DATA.length} badges collected</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap" role="group" aria-label="Filter badge status">
              ${[['all', 'All'], ['earned', 'Earned'], ['locked', 'Locked']].map(([k, lbl]) => `
                <button type="button" class="fil ${badgeStatus === k ? 'on' : ''}" data-badge-status="${k}">${lbl}</button>
              `).join('')}
            </div>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px" role="tablist" aria-label="Badge categories">
            ${badgeCats.map((cat) => `
              <button type="button" class="tabf ${badgeCat === cat ? 'on' : ''}" data-badge-cat="${esc(cat)}">${esc(cat)}</button>
            `).join('')}
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px">
            ${filteredBadges.length ? filteredBadges.map((b) => `
              <button type="button" class="badge-card ${b.earned ? '' : 'locked'}" data-open-badge="${esc(b.id)}">
                <div class="badge-emblem ${toneClass(b.tone, b.earned)}">${esc(b.emblem)}</div>
                <div style="font-weight:700;font-size:15px">${esc(b.name)}</div>
                <div class="muted" style="font-size:12px;line-height:1.4">${esc(b.category)} · ${b.earned ? esc(b.date) : 'Locked'}</div>
              </button>
            `).join('') : `<div class="panel muted" style="grid-column:1/-1;text-align:center">No badges match these filters.</div>`}
          </div>
        </section>

        <!-- E. Achievement Progress -->
        <section>
          <div class="sec">
            <div>
              <h2 class="h" style="font-size:26px">Achievement Progress</h2>
              <div class="muted" style="font-size:14px;margin-top:4px">Track ongoing and completed milestones</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap" role="group" aria-label="Filter achievements">
              ${[['all', 'All'], ['ongoing', 'Ongoing'], ['completed', 'Completed']].map(([k, lbl]) => `
                <button type="button" class="fil ${achFilter === k ? 'on' : ''}" data-ach-filter="${k}">${lbl}</button>
              `).join('')}
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:12px">
            ${filteredAch.map((a) => {
              const pct = Math.min(100, Math.round((a.current / a.target) * 100));
              return `
                <button type="button" class="ach-row" data-open-ach="${esc(a.id)}">
                  <div style="flex:1 1 280px;min-width:0">
                    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                      <span style="font-weight:700;font-size:16px">${esc(a.title)}</span>
                      <span class="chip ${a.completed ? 'mint-chip' : 't-none'}" style="height:22px;font-size:11px">${a.completed ? 'Completed' : 'In progress'}</span>
                    </div>
                    <div class="muted" style="font-size:14px;margin-top:4px">${esc(a.desc)}</div>
                  </div>
                  <div style="flex:1 1 200px;min-width:180px">
                    <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px" class="muted">
                      <span>${a.current} / ${a.target}</span>
                      <span>${esc(a.rewardPreview)}</span>
                    </div>
                    <div class="bar"><i style="width:${pct}%;background:${a.completed ? '#2EF2A8' : '#8A63FF'}"></i></div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        </section>

        <!-- F. Featured Badges Showcase & Academy Certificates (UI Direction 2) -->
        <section>
          <div class="sec">
            <div>
              <h2 class="h" style="font-size:26px">Featured on Your Profile</h2>
              <div class="muted" style="font-size:14px;margin-top:4px">${featuredBadgeIds.length} of 3 slots used — click an earned badge below to feature or unfeature it</div>
            </div>
          </div>
          <div class="panel" style="padding:20px;display:flex;flex-direction:column;gap:18px">
            <div style="display:flex;gap:16px;flex-wrap:wrap">
              ${[0, 1, 2].map((idx) => {
                const bid = featuredBadgeIds[idx];
                const b = BADGES_DATA.find((x) => x.id === bid);
                if (!b) {
                  return `<div class="ui2-slot"><div class="muted" style="font-size:26px;line-height:1">+</div><div class="muted" style="font-size:13px">Slot ${idx + 1} is empty</div></div>`;
                }
                const hexCls = b.tone === 'gold' ? 'k-gold' : b.tone === 'mint' ? 'k-mint' : b.tone === 'sky' ? 'k-blue' : 'k-violet';
                return `
                  <div class="ui2-slot full">
                    <div class="ui2-hex sm ${hexCls}">${esc(b.name.slice(0, 1).toUpperCase())}</div>
                    <div style="font-weight:700;font-size:14px">${esc(b.name)}</div>
                  </div>
                `;
              }).join('')}
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px">
              ${BADGES_DATA.filter((b) => b.earned).map((b) => {
                const isFeat = featuredBadgeIds.includes(b.id);
                const hexCls = b.tone === 'gold' ? 'k-gold' : b.tone === 'mint' ? 'k-mint' : b.tone === 'sky' ? 'k-blue' : 'k-violet';
                return `
                  <button type="button" class="ui2-bcard ${isFeat ? 'feat' : ''}" data-toggle-feat-badge="${esc(b.id)}" aria-pressed="${isFeat}">
                    <div class="ui2-hex sm ${hexCls}">${esc(b.name.slice(0, 1).toUpperCase())}</div>
                    <div style="flex:1;min-width:0">
                      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                        <span class="h" style="font-size:15px">${esc(b.name)}</span>
                        <span class="chip ${isFeat ? 'mint-chip' : 't-none'}">${isFeat ? 'Featured' : 'Earned'}</span>
                      </div>
                      <div class="muted" style="font-size:12px;margin-top:4px">${esc(b.desc)}</div>
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </section>

        <section>
          <div class="sec">
            <div>
              <h2 class="h" style="font-size:26px">Academy Certificates &amp; Exam History</h2>
              <div class="muted" style="font-size:14px;margin-top:4px">Private certificates earned from Kanon Academy exams</div>
            </div>
            <a class="btn ghost sm" href="#/academy/certificates">All certificates →</a>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px;margin-bottom:20px">
            ${(store.state.certificates.length ? store.state.certificates : [{ examId: 'anime-basics', title: 'Anime Basics (pilot)', score: 19, total: 23, date: '6 December 2026', badgeName: 'Anime Scholar' }]).map((c, idx) => `
              <div>
                <div class="ui2-cert ${idx % 2 === 1 ? 'alt' : ''}">
                  <div class="ui2-cert-in">
                    <div style="font-size:10px;letter-spacing:.24em;color:#FFD166;text-transform:uppercase">Kanon Academy</div>
                    <div class="h" style="font-size:20px;font-weight:700">Certificate of Completion</div>
                    <div class="muted" style="font-size:11px">Awarded to</div>
                    <div class="h" style="font-size:24px;color:#2EF2A8">${esc(user.username)}</div>
                    <div style="font-size:13px">for passing <b>${esc(c.title)}</b></div>
                    <div class="muted" style="font-size:11px">Score ${c.score}/${c.total} · ${esc(c.date)}</div>
                  </div>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px">
                  <span class="chip mint-chip">Valid</span>
                  <a class="btn mint sm" href="#/academy/certificate/${esc(c.examId || 'anime-basics')}">View &amp; print</a>
                </div>
              </div>
            `).join('')}
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px">
            <div class="panel" style="overflow-x:auto">
              <h3 class="h" style="font-size:18px;margin-bottom:10px">Exam History (Sample)</h3>
              <table class="ui2-tbl">
                <thead><tr><th>Exam</th><th>Date</th><th>Score</th><th>Result</th></tr></thead>
                <tbody>
                  <tr><td>Anime Basics (pilot)</td><td>6 Dec 2026</td><td>19 / 23 · 83%</td><td><span class="chip mint-chip">Passed</span></td></tr>
                  <tr><td>Manga Essentials</td><td>2 Dec 2026</td><td>21 / 25 · 84%</td><td><span class="chip mint-chip">Passed</span></td></tr>
                  <tr><td>Anime Basics (pilot)</td><td>5 Dec 2026</td><td>14 / 23 · 61%</td><td><span class="chip t-warn">Not passed</span></td></tr>
                </tbody>
              </table>
            </div>
            <div class="panel">
              <h3 class="h" style="font-size:18px;margin-bottom:12px">Available Exams</h3>
              <div style="display:flex;flex-direction:column;gap:12px">
                ${ACADEMY_EXAMS.map((ex) => `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding-bottom:10px;border-bottom:1px solid #221E33">
                    <div>
                      <div style="font-weight:700;font-size:14px">${esc(ex.title)}</div>
                      <div class="muted" style="font-size:12px">${ex.questions.length} questions · ${esc(ex.duration)}</div>
                    </div>
                    <a class="btn ghost sm" href="#/academy/exam/${esc(ex.id)}">Open</a>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </section>

        <!-- G. Point Activity History -->
        <section id="point-history-sec">
          <div class="sec">
            <div>
              <h2 class="h" style="font-size:26px">Point Activity History</h2>
              <div class="muted" style="font-size:14px;margin-top:4px">Recent Aura and XP activity (illustrative sample)</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap" role="group" aria-label="Filter point history">
              ${[['all', 'All'], ['aura', 'Aura'], ['xp', 'XP']].map(([k, lbl]) => `
                <button type="button" class="fil ${historyFilter === k ? 'on' : ''}" data-hist-filter="${k}">${lbl}</button>
              `).join('')}
            </div>
          </div>

          <div class="panel" style="padding:8px 22px">
            ${filteredHistory.map((h) => `
              <div class="hist-row">
                <span class="chip ${h.type === 'aura' ? 't-master' : 'mint-chip'}" style="width:62px;justify-content:center">${h.type === 'aura' ? 'Aura' : 'XP'}</span>
                <div style="flex:1;min-width:0">
                  <div style="font-weight:600;font-size:14px">${esc(h.desc)}</div>
                  <div class="muted" style="font-size:12px;margin-top:2px">${esc(h.date)} · ${esc(h.txType)}</div>
                </div>
                <div class="h" style="font-size:16px;font-weight:700;color:${h.type === 'aura' ? '#C9B8FF' : '#2EF2A8'}">${esc(h.amount)}</div>
              </div>
            `).join('')}
          </div>
        </section>
      </main>
    </div>
  `;
}

export function bindAwards(root, rerender) {
  root.querySelectorAll('[data-badge-cat]').forEach((b) => {
    b.addEventListener('click', () => { badgeCat = b.dataset.badgeCat; rerender(); });
  });
  root.querySelectorAll('[data-badge-status]').forEach((b) => {
    b.addEventListener('click', () => { badgeStatus = b.dataset.badgeStatus; rerender(); });
  });
  root.querySelectorAll('[data-ach-filter]').forEach((b) => {
    b.addEventListener('click', () => { achFilter = b.dataset.achFilter; rerender(); });
  });
  root.querySelectorAll('[data-hist-filter]').forEach((b) => {
    b.addEventListener('click', () => { historyFilter = b.dataset.histFilter; rerender(); });
  });
  root.querySelectorAll('[data-toggle-feat-badge]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.toggleFeatBadge;
      if (featuredBadgeIds.includes(id)) {
        featuredBadgeIds = featuredBadgeIds.filter((x) => x !== id);
        showToast('Removed badge from featured slots');
      } else if (featuredBadgeIds.length < 3) {
        featuredBadgeIds = [...featuredBadgeIds, id];
        showToast('Badge featured on your profile');
      } else {
        showToast('All 3 featured slots are full — unfeature one first');
        return;
      }
      rerender();
    });
  });

  root.querySelectorAll('[data-jump-history]').forEach((b) => {
    b.addEventListener('click', () => {
      historyFilter = b.dataset.jumpHistory;
      rerender();
      document.getElementById('point-history-sec')?.scrollIntoView({ behavior: 'smooth' });
    });
  });

  root.querySelector('#xp-details-btn')?.addEventListener('click', () => {
    const { xp } = PROGRESSION_CONFIG;
    const span = Math.max(1, xp.nextLevelTarget - xp.currentLevelFloor);
    const pct = Math.min(100, Math.round(((xp.total - xp.currentLevelFloor) / span) * 100));
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <span class="eyebrow">XP Progression</span>
        <button type="button" class="btn ghost sm" data-close-modal>Close</button>
      </div>
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:18px">
        <div class="xp-sigil">${xp.symbol}</div>
        <div>
          <h3 class="h" style="font-size:22px">Level ${xp.level} · ${esc(xp.levelTitle)}</h3>
          <div class="muted" style="font-size:13px">${xp.total.toLocaleString('en-US')} total XP (sample)</div>
        </div>
      </div>
      <div class="xp-bar" style="margin-bottom:10px"><i style="width:${pct}%"></i></div>
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:18px" class="muted">
        <span>Level ${xp.level} (${xp.currentLevelFloor.toLocaleString('en-US')})</span>
        <span>Level ${xp.nextLevel} (${xp.nextLevelTarget.toLocaleString('en-US')})</span>
      </div>
      <p class="muted" style="margin:0;font-size:14px;line-height:1.55">Level thresholds and XP earning rules are configurable and will be finalized in a future update. Aura Points remain separate from XP.</p>
    `);
  });

  root.querySelectorAll('[data-open-award]').forEach((b) => {
    b.addEventListener('click', () => {
      const a = AWARDS_DATA.find((x) => x.id === b.dataset.openAward);
      if (!a) return;
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <span class="chip ${a.earned ? 't-goated' : 't-none'}">${a.earned ? 'Earned · ' + esc(a.date) : 'Locked'}</span>
          <button type="button" class="btn ghost sm" data-close-modal>Close</button>
        </div>
        <div style="display:flex;align-items:center;gap:16px;margin-bottom:16px">
          <div class="award-emblem ${toneClass(a.tone, a.earned)}" style="width:68px;height:68px;font-size:28px">${esc(a.emblem)}</div>
          <div>
            <div class="muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.08em">${esc(a.rarity)} Award</div>
            <h3 class="h" style="font-size:24px;margin-top:4px">${esc(a.name)}</h3>
          </div>
        </div>
        <p style="margin:0;color:#DAD8E6;line-height:1.6;font-size:15px">${esc(a.fullDesc)}</p>
      `);
    });
  });

  root.querySelectorAll('[data-open-badge]').forEach((b) => {
    b.addEventListener('click', () => {
      const bg = BADGES_DATA.find((x) => x.id === b.dataset.openBadge);
      if (!bg) return;
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <span class="chip ${bg.earned ? 'mint-chip' : 't-none'}">${bg.earned ? 'Collected · ' + esc(bg.date) : 'Locked'}</span>
          <button type="button" class="btn ghost sm" data-close-modal>Close</button>
        </div>
        <div style="text-align:center;padding:8px 0 12px">
          <div class="badge-emblem ${toneClass(bg.tone, bg.earned)}" style="width:76px;height:76px;font-size:22px;margin:0 auto 14px">${esc(bg.emblem)}</div>
          <div class="muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.08em">${esc(bg.category)} Badge</div>
          <h3 class="h" style="font-size:24px;margin:6px 0 10px">${esc(bg.name)}</h3>
          <p class="muted" style="margin:0;font-size:15px;line-height:1.55">${esc(bg.desc)}</p>
        </div>
      `);
    });
  });

  root.querySelectorAll('[data-open-ach]').forEach((b) => {
    b.addEventListener('click', () => {
      const ach = ACHIEVEMENTS_DATA.find((x) => x.id === b.dataset.openAch);
      if (!ach) return;
      const pct = Math.min(100, Math.round((ach.current / ach.target) * 100));
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <span class="chip ${ach.completed ? 'mint-chip' : 't-none'}">${ach.completed ? 'Completed' : 'In progress'}</span>
          <button type="button" class="btn ghost sm" data-close-modal>Close</button>
        </div>
        <h3 class="h" style="font-size:22px;margin-bottom:8px">${esc(ach.title)}</h3>
        <p class="muted" style="margin:0 0 18px;font-size:15px;line-height:1.55">${esc(ach.desc)}</p>
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px">
          <span>Progress: <b>${ach.current} / ${ach.target}</b></span>
          <span class="muted">Preview: ${esc(ach.rewardPreview)}</span>
        </div>
        <div class="bar"><i style="width:${pct}%;background:${ach.completed ? '#2EF2A8' : '#8A63FF'}"></i></div>
      `);
    });
  });
}
