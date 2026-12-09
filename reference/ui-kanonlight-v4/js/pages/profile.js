import { store, showToast, openModal } from '../store.js';
import { headerHtml, chipHtml, posterCardHtml, esc } from '../components.js';

let profileTab = 'overview';

export function renderProfile(username) {
  const user = store.getUser(username || 'lin');
  const isMe = store.state.user?.username === user.username;
  const following = store.state.followedUsers.includes(user.username);
  const cols = store.getAllCollections().filter((c) => c.by === user.username);
  const certs = isMe ? store.state.certificates : [{ title: 'Historical & Seinen Storytelling', badgeName: 'Seinen Scholar', score: 5, total: 5, date: 'Nov 2026' }];

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile', { showSearch: false })}
      <main>
        <section style="height:200px;background:radial-gradient(700px 260px at 80% 0%,rgba(46,242,168,.25),transparent 60%),radial-gradient(700px 300px at 15% 100%,rgba(150,110,255,.45),transparent 60%),linear-gradient(120deg,#2A1F5C,#0F0D1A)"></section>
        <div class="wrap" style="margin-top:-64px">
          <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start">
            <div class="${user.g}" style="width:140px;height:140px;border-radius:50%;display:grid;place-items:center;font-family:'Sora',sans-serif;font-weight:800;font-size:52px;color:rgba(255,255,255,.92);box-shadow:0 0 0 6px #0B0A12,0 0 40px rgba(150,110,255,.5)">${esc(user.initial)}</div>
            <div style="flex:1 1 360px;min-width:0;padding-top:76px">
              <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
                <h1 class="h" style="font-size:36px;font-weight:800">${esc(user.username)}</h1>
                <span class="chip t-goated"><i></i>${esc(user.badge)}</span>
                <span class="chip t-none">Public profile</span>
              </div>
              <div class="muted" style="font-size:15px;margin-top:4px">@${esc(user.username)} · Joined ${esc(user.joined)}</div>
              <p style="margin:12px 0 0;font-size:16px;line-height:1.55;max-width:560px;color:#DAD8E6">${esc(user.bio)}</p>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;padding-top:80px">
              ${!isMe ? `
                <button type="button" class="btn ${following ? 'on' : 'mint'}" data-follow-user="${esc(user.username)}">${following ? 'Following' : 'Follow'}</button>
                <a class="btn ghost" href="#/kanongram/chats/chat-${esc(user.username)}">Message</a>
                <a class="btn ghost" href="#/taste/compare/${esc(user.username)}" style="border-color:rgba(46,242,168,.5);color:#2EF2A8">${user.tastePct}% taste match</a>
              ` : `
                <a class="btn mint" href="#/library">My library</a>
                <a class="btn ghost" href="#/taste">Taste Circle</a>
              `}
            </div>
          </div>

          <div style="display:flex;gap:36px;flex-wrap:wrap;margin-top:28px;padding:20px 0;border-top:1px solid #221E33;border-bottom:1px solid #221E33">
            <div class="stat"><div class="n">${user.verdictsCount}</div><div class="l">Verdicts</div></div>
            <div class="stat"><div class="n">${user.reviewsCount}</div><div class="l">Reviews</div></div>
            <div class="stat"><div class="n">${user.collectionsCount}</div><div class="l">Collections</div></div>
            <div class="stat"><div class="n">${esc(user.followers)}</div><div class="l">Followers</div></div>
            <div class="stat"><div class="n">${user.followingCount}</div><div class="l">Following</div></div>
          </div>

          <nav class="tabs" aria-label="Profile sections" style="margin-top:16px">
            ${[['overview', 'Overview'], ['library', 'Library'], ['reviews', 'Reviews'], ['collections', 'Collections'], ['taste', 'Taste'], ['badges', 'Badges'], ['academy', 'Academy']].map(([k, lbl]) => `
              <button type="button" class="${profileTab === k ? 'on' : ''}" data-prof-tab="${k}">${lbl}</button>
            `).join('')}
          </nav>

          <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start;padding-top:24px;padding-bottom:56px">
            <section style="flex:2 1 600px;min-width:0;display:flex;flex-direction:column;gap:24px">
              ${profileTab === 'overview' ? `
                <div class="panel">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
                    <h2 class="h" style="font-size:20px">Top picks</h2>
                    <button type="button" data-prof-tab="library" class="muted" style="background:none;border:0;font:inherit;font-size:13px;font-weight:600;cursor:pointer">See library</button>
                  </div>
                  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:14px">
                    ${user.topPicks.map((p) => {
                      const t = store.getTitle(p.titleId);
                      return `
                        <a href="#/title/${esc(t.id)}" class="pc">
                          <div class="poster ${t.g}"><div class="ini">${esc(t.ini)}</div><div class="scrim"></div>${chipHtml(p.tier, 'position:absolute;left:8px;bottom:8px')}</div>
                          <div style="font-size:13px;font-weight:600;margin-top:8px">${esc(t.title)}</div>
                        </a>
                      `;
                    }).join('')}
                  </div>
                </div>

                <div class="panel">
                  <h2 class="h" style="font-size:20px;margin-bottom:6px">Verdict breakdown</h2>
                  <div class="muted" style="font-size:13px;margin-bottom:16px">${user.verdictsCount} verdicts (sample)</div>
                  <div style="display:flex;height:16px;border-radius:8px;overflow:hidden;gap:2px">
                    ${user.breakdown.map((b) => `<i style="width:${b.pct}%;background:${b.color}"></i>`).join('')}
                  </div>
                  <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:14px;font-size:13px" class="muted">
                    ${user.breakdown.map((b) => `<span>${esc(b.label)} ${b.count}</span>`).join('')}
                  </div>
                </div>

                <div class="panel" style="padding:8px 22px">
                  <h2 class="h" style="font-size:20px;padding:14px 0 6px">Recent activity</h2>
                  <div class="act-item"><span class="chip t-master"><i></i>Masterpiece</span><span>Gave a verdict on <a href="#/title/vinland-saga" style="font-weight:700">Vinland Saga</a> <span class="muted">· 2h</span></span></div>
                  <div class="act-item"><span class="chip t-none">Review</span><span>Wrote a review of <a href="#/title/monster" style="font-weight:700">Monster</a> <span class="muted">· 1d</span></span></div>
                  <div class="act-item"><span class="chip t-none">Collection</span><span>Updated <a href="#/collection/slow-burns" style="font-weight:700">Slow burns worth the wait</a> <span class="muted">· 3d</span></span></div>
                  <div class="act-item"><span class="chip mint-chip">Badge</span><span>Earned the <b>Critic</b> badge <span class="muted">· 1w</span></span></div>
                </div>
              ` : profileTab === 'library' ? `
                <div class="panel">
                  <h2 class="h" style="font-size:20px;margin-bottom:16px">${esc(user.username)}'s top rated library</h2>
                  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:18px">
                    ${user.topPicks.map((p) => posterCardHtml(store.getTitle(p.titleId), { sizeClass: 'item' })).join('')}
                  </div>
                </div>
              ` : profileTab === 'collections' ? `
                <div class="panel">
                  <h2 class="h" style="font-size:20px;margin-bottom:16px">Collections by ${esc(user.username)}</h2>
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px">
                    ${cols.map((c) => `
                      <a href="#/collection/${esc(c.id)}" class="panel col" style="padding:14px">
                        <div class="mosaic">${c.mosaic.map((g) => `<div class="${g}"></div>`).join('')}</div>
                        <div style="font-weight:600;margin-top:12px">${esc(c.title)}</div>
                        <div class="muted" style="font-size:12px;margin-top:2px">${c.items.length} titles · ${c.likes} likes</div>
                      </a>
                    `).join('')}
                  </div>
                </div>
              ` : profileTab === 'academy' ? `
                <div class="panel">
                  <h2 class="h" style="font-size:20px;margin-bottom:12px">Kanon Academy Certificates</h2>
                  ${certs.map((c) => `
                    <div class="cc" style="padding:16px;margin-bottom:10px;border:1px solid rgba(46,242,168,.35)">
                      <span class="chip mint-chip">Passed</span>
                      <div style="flex:1"><div style="font-weight:700">${esc(c.title)}</div><div class="muted" style="font-size:13px">${esc(c.badgeName)} · ${c.score}/${c.total} · ${esc(c.date)}</div></div>
                      <a class="btn ghost sm" href="#/academy">View</a>
                    </div>
                  `).join('')}
                </div>
              ` : profileTab === 'badges' ? `
                <div class="panel">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px">
                    <h2 class="h" style="font-size:20px">Badges &amp; Progression</h2>
                    <a class="btn mint sm" href="#/awards">Open Awards, Badges &amp; Points</a>
                  </div>
                  <div style="display:flex;gap:12px;flex-wrap:wrap">
                    <div class="badge-box" style="background:rgba(255,209,102,.1);border:1px solid rgba(255,209,102,.35)"><div class="h" style="font-size:22px;color:#FFD166">F</div><div style="font-size:12px;font-weight:600;margin-top:6px">Founding</div></div>
                    <div class="badge-box" style="background:rgba(160,130,255,.12);border:1px solid rgba(190,170,255,.35)"><div class="h" style="font-size:22px;color:#C9B8FF">10</div><div style="font-size:12px;font-weight:600;margin-top:6px">Critic</div></div>
                    <div class="badge-box" style="background:rgba(46,242,168,.1);border:1px solid rgba(46,242,168,.35)"><div class="h" style="font-size:22px;color:#2EF2A8">CC</div><div style="font-size:12px;font-weight:600;margin-top:6px">Curator</div></div>
                  </div>
                </div>
              ` : `
                <div class="panel">
                  <h2 class="h" style="font-size:20px;margin-bottom:8px">${esc(profileTab.charAt(0).toUpperCase() + profileTab.slice(1))}</h2>
                  <p class="muted" style="margin:0">Showing ${esc(user.username)}'s ${esc(profileTab)} highlights.</p>
                </div>
              `}
            </section>

            <aside style="flex:1 1 320px;max-width:400px;min-width:260px;display:flex;flex-direction:column;gap:20px">
              <div class="panel" style="padding:0;overflow:hidden">
                <div style="padding:22px;background:radial-gradient(400px 220px at 80% 0%,rgba(46,242,168,.25),transparent 60%),radial-gradient(400px 260px at 0% 100%,rgba(150,110,255,.45),transparent 60%),#15112A">
                  <div class="eyebrow" style="color:#2EF2A8">Taste Card</div>
                  <div class="h" style="font-size:26px;margin:10px 0 4px">${esc(user.tasteTitle)}</div>
                  <div style="font-size:13px;color:#DAD8E6">${user.dna.slice(0, 3).map((d) => `${d.g} ${d.p}%`).join(' · ')}</div>
                  <div style="display:flex;gap:6px;margin-top:16px"><span class="chip t-goated"><i></i>Founding</span><span class="chip t-master"><i></i>Critic</span></div>
                </div>
                <div style="padding:14px 22px;display:flex;gap:10px">
                  <button type="button" class="btn ghost sm" id="view-taste-card-btn" style="flex:1">View card</button>
                  <button type="button" class="btn ghost sm" data-share-text="${esc(user.username)}'s Taste Card" style="flex:1">Share</button>
                </div>
              </div>

              <div class="panel">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
                  <h2 class="h" style="font-size:18px">Featured badges</h2>
                  <a href="#/awards" class="muted" style="font-size:12px;font-weight:600">View all</a>
                </div>
                <div style="display:flex;gap:10px">
                  <div class="badge-box" style="background:rgba(255,209,102,.1);border:1px solid rgba(255,209,102,.35)"><div class="h" style="font-size:22px;color:#FFD166">F</div><div style="font-size:12px;font-weight:600;margin-top:6px">Founding</div></div>
                  <div class="badge-box" style="background:rgba(160,130,255,.12);border:1px solid rgba(190,170,255,.35)"><div class="h" style="font-size:22px;color:#C9B8FF">10</div><div style="font-size:12px;font-weight:600;margin-top:6px">Critic</div></div>
                  <div class="badge-box" style="border:1px dashed #3A3456"><div class="h" style="font-size:22px;color:#6F6A88">?</div><div style="font-size:12px;font-weight:600;margin-top:6px" class="muted">Empty</div></div>
                </div>
              </div>

              <div class="panel">
                <h2 class="h" style="font-size:18px;margin-bottom:12px">Right now</h2>
                <a href="#/kanongram/vibe" style="display:flex;gap:12px;align-items:center;padding:12px;border-radius:14px;background:linear-gradient(110deg,rgba(46,242,168,.1),rgba(150,110,255,.12))">
                  <div class="g2" style="width:40px;height:58px;border-radius:8px;display:grid;place-items:center;font-family:'Sora',sans-serif;font-weight:800;font-size:13px">${esc(user.vibe.title.slice(0, 2).toUpperCase())}</div>
                  <div><div style="font-weight:600;font-size:15px">${esc(user.vibe.act)} ${esc(user.vibe.title)}</div><div class="muted" style="font-size:12px;margin-top:2px">${esc(user.vibe.area)} · ${esc(user.vibe.mood)} mood</div></div>
                </a>
              </div>

              <div class="panel">
                <h2 class="h" style="font-size:18px;margin-bottom:12px">Collections</h2>
                <div style="display:flex;flex-direction:column;gap:10px">
                  ${cols.slice(0, 2).map((c) => `
                    <a href="#/collection/${esc(c.id)}" style="display:flex;gap:12px;align-items:center;padding:10px;border-radius:14px;background:#191626">
                      <span class="${c.mosaic[0]}" style="width:44px;height:44px;border-radius:10px"></span>
                      <span style="flex:1;font-size:14px;font-weight:600">${esc(c.title)}<br><span class="muted" style="font-weight:400;font-size:12px">${c.items.length} titles</span></span>
                    </a>
                  `).join('')}
                </div>
              </div>

              <div class="panel">
                <h2 class="h" style="font-size:18px;margin-bottom:8px">Academy</h2>
                <div class="muted" style="font-size:14px;line-height:1.5">${certs.length} certificate${certs.length === 1 ? '' : 's'} earned. Certificates are shown only to you.</div>
              </div>

              <div class="panel">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                  <h2 class="h" style="font-size:18px">Cardverse Showcase</h2>
                  <a href="#/cardverse/showcase" class="muted" style="font-size:12px;font-weight:600">Open</a>
                </div>
                <div class="muted" style="font-size:14px;line-height:1.5">${store.state.cardverseVault.filter((v) => v.showcased).length} collectible cards showcased · ${store.state.cardverseVault.length} in Vault.</div>
              </div>
            </aside>
          </div>
          <p class="muted" style="font-size:12px;margin:0 0 40px">Design mockup. Names, counts and activity are sample data. Phone numbers are never shown on any profile.</p>
        </div>
      </main>
    </div>
  `;
}

export function bindProfile(root, username, rerender) {
  const user = store.getUser(username || 'lin');
  root.querySelectorAll('[data-prof-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      profileTab = b.dataset.profTab;
      rerender();
    });
  });

  root.querySelector('#view-taste-card-btn')?.addEventListener('click', () => {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <span class="eyebrow">Taste Card</span>
        <button type="button" class="btn ghost sm" data-close-modal>Close</button>
      </div>
      <div style="border-radius:20px;padding:28px;background:radial-gradient(400px 220px at 80% 0%,rgba(46,242,168,.25),transparent 60%),radial-gradient(400px 260px at 0% 100%,rgba(150,110,255,.45),transparent 60%),#15112A;border:1px solid #3A3456">
        <div style="font-weight:700;font-size:15px">@${esc(user.username)}</div>
        <div class="h" style="font-size:32px;margin:8px 0">${esc(user.tasteTitle)}</div>
        <div class="muted" style="font-size:14px;margin-bottom:18px">${user.dna.map((d) => `${d.g} ${d.p}%`).join(' · ')}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${chipHtml('goated', '', 'Top: ')}<span class="chip mint-chip">${user.verdictsCount} verdicts</span></div>
      </div>
    `);
  });
}
