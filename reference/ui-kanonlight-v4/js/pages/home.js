import { TITLES, TIERS } from '../data.js';
import { store, showToast } from '../store.js';
import { headerHtml, posterCardHtml, verdictPickerHtml, chipHtml, esc } from '../components.js';

export function renderHome() {
  const berserk = store.getTitle('berserk');
  const berserkVerdict = store.state.verdicts['berserk'] || null;
  const inLib = !!store.state.library['berserk'];

  const trendingIds = ['frieren', 'vinland-saga', 'solo-leveling', 'monster', 'dungeon-meshi', 'chainsaw-man', 'fullmetal-alchemist'];
  const trending = trendingIds.map((id) => store.getTitle(id));

  const reviews = [
    { id: 'home-r1', titleId: 'vinland-saga', u: 'L', user: 'lin', tier: 'master', text: 'Season two changes what the story is about, and it earns every minute. Slow on purpose.' },
    { id: 'home-r2', titleId: 'solo-leveling', u: 'J', user: 'jail', tier: 'once', text: 'Great fights and a quick pace, but I would not read it twice.' }
  ];

  const matches = [
    { i: 'L', n: 'lin', p: '92%' },
    { i: 'J', n: 'jail', p: '84%' },
    { i: 'A', n: 'aoi', p: '77%' }
  ];

  const continueItems = Object.entries(store.state.library || {})
    .filter(([, info]) => info.status === 'Watching')
    .map(([id, info]) => ({ t: store.getTitle(id), info }))
    .filter((x) => x.t);
  const collections = store.getAllCollections().slice(0, 3);
  const currentUser = store.state.user?.username || 'lin';

  return `
    <div style="width:100%;background:#0B0A12">
      ${headerHtml('home')}
      <main>
        <section class="wrap" style="padding-top:32px;padding-bottom:8px">
          <div style="position:relative;border-radius:28px;overflow:hidden;border:1px solid #2D2842;background:radial-gradient(900px 400px at 85% 10%,rgba(150,110,255,.35),transparent 60%),radial-gradient(700px 400px at 0% 100%,rgba(46,242,168,.12),transparent 60%),linear-gradient(120deg,#1A1530,#0F0D1A)">
            <div style="display:flex;flex-wrap:wrap;gap:32px;align-items:center;padding:48px">
              <div style="flex:1 1 480px;min-width:0;display:flex;flex-direction:column;gap:18px">
                <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
                  <span class="chip" style="color:#2EF2A8;border-color:rgba(46,242,168,.4);background:rgba(46,242,168,.1)">Spotlight</span>
                  <span class="muted" style="font-size:14px">${esc(berserk.heroMeta)}</span>
                </div>
                <h1 class="h" style="font-size:64px;line-height:1.02;font-weight:800">${esc(berserk.title)}</h1>
                <p class="muted" style="margin:0;font-size:17px;line-height:1.55;max-width:520px">${esc(berserk.synopsis)}</p>
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                  <span class="muted" style="font-size:13px">Community verdict (sample)</span>
                  ${chipHtml(berserk.tier)}
                </div>
                <div>
                  <div style="font-size:13px;font-weight:600;margin-bottom:10px" class="muted">Your verdict</div>
                  ${verdictPickerHtml('berserk', berserkVerdict)}
                </div>
                <div style="display:flex;gap:12px;flex-wrap:wrap">
                  <a class="btn mint" href="#/title/berserk">View title</a>
                  <button type="button" class="btn ${inLib ? 'on' : 'ghost'}" data-toggle-library="berserk">${inLib ? 'In your library' : 'Add to library'}</button>
                </div>
              </div>
              <div style="flex:0 1 380px;min-width:260px;position:relative;height:430px;display:flex;justify-content:center">
                <a href="#/title/vinland-saga" class="poster g3" style="position:absolute;width:210px;left:6%;top:40px;transform:rotate(-8deg);opacity:.75"><div class="ini">VS</div><div class="scrim"></div></a>
                <a href="#/title/monster" class="poster g5" style="position:absolute;width:210px;right:6%;top:34px;transform:rotate(7deg);opacity:.75"><div class="ini">MO</div><div class="scrim"></div></a>
                <a href="#/title/berserk" class="poster g1" style="position:absolute;width:260px;top:0;box-shadow:0 30px 70px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.18)"><span class="type">Manga</span><div class="ini" style="font-size:64px">BE</div><div class="scrim"></div><span class="chip t-master v"><i></i>Masterpiece</span></a>
              </div>
            </div>
          </div>
        </section>

        ${continueItems.length ? `
        <section class="wrap" style="padding-top:36px">
          <div class="sec">
            <div>
              <h2 class="h" style="font-size:26px">Continue</h2>
              <div class="muted" style="font-size:14px;margin-top:4px">Pick up where you left off</div>
            </div>
            <a href="#/library" class="muted" style="font-size:14px;font-weight:600">Library</a>
          </div>
          <div class="cont-row">
            ${continueItems.map(({ t, info }) => {
              const pct = t.totalUnits ? Math.min(100, Math.round((info.progress / t.totalUnits) * 100)) : 0;
              return `<a href="#/title/${esc(t.id)}" class="cont-card">
                <div class="mini ${t.g}" style="width:64px;height:92px;font-size:20px;flex:none">${esc(t.ini)}</div>
                <div style="min-width:0;flex:1">
                  <div style="font-weight:700;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(t.title)}</div>
                  <div class="muted" style="font-size:13px;margin-top:4px">${info.progress} / ${t.totalUnits}</div>
                  <div class="prog" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
                </div>
              </a>`;
            }).join('')}
          </div>
        </section>` : ''}

        <section class="wrap" style="padding-top:40px">
          <div class="sec">
            <div>
              <h2 class="h" style="font-size:26px">Trending now</h2>
              <div class="muted" style="font-size:14px;margin-top:4px">What the community is rating this week (sample titles)</div>
            </div>
            <a href="#/explore" class="muted" style="font-size:14px;font-weight:600">See all</a>
          </div>
          <div class="row-scroll">
            ${trending.map((t) => posterCardHtml(t)).join('')}
          </div>
        </section>

        <section class="wrap" style="padding-top:32px;display:flex;flex-wrap:wrap;gap:28px;align-items:flex-start">
          <div style="flex:1 1 620px;min-width:0">
            <div class="sec">
              <h2 class="h" style="font-size:26px">Fresh verdicts</h2>
              <a href="#/kanongram/feed" class="muted" style="font-size:14px;font-weight:600">Open Kanongram</a>
            </div>
            <div style="display:flex;flex-direction:column;gap:16px">
              ${reviews.map((r) => {
                const title = store.getTitle(r.titleId);
                const liked = store.state.likedPosts.includes(r.id);
                return `
                  <article class="panel" style="padding:20px;display:flex;gap:18px">
                    <a href="#/title/${esc(title.id)}" style="width:72px;flex:none">
                      <div class="poster ${title.g}" style="border-radius:12px"><div class="ini" style="font-size:22px">${esc(title.ini)}</div></div>
                    </a>
                    <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:10px">
                      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                        <a href="#/profile/${esc(r.user)}" style="display:inline-flex;align-items:center;gap:8px">
                          <span style="width:28px;height:28px;border-radius:50%;background:#2D2842;display:grid;place-items:center;font-size:12px;font-weight:700">${esc(r.u)}</span>
                          <span style="font-weight:600;font-size:14px">${esc(r.user)}</span>
                        </a>
                        <span class="muted" style="font-size:13px">on <a href="#/title/${esc(title.id)}" style="color:#F2F2F3;font-weight:600">${esc(title.title)}</a></span>
                        ${chipHtml(r.tier)}
                      </div>
                      <p style="margin:0;font-size:15px;line-height:1.55;color:#DAD8E6">${esc(r.text)}</p>
                      <div class="act-bar">
                        <button type="button" class="act-btn ${liked ? 'liked' : ''}" data-like-post="${r.id}">${liked ? 'Liked' : 'Like'}</button>
                        <a class="act-btn" href="#/title/${esc(title.id)}">Comment</a>
                        <button type="button" class="act-btn" data-share-text="${esc(title.title)}">Share</button>
                      </div>
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          </div>

          <aside style="flex:1 1 340px;min-width:0;display:flex;flex-direction:column;gap:20px">
            <div class="panel" style="padding:22px">
              <h2 class="h" style="font-size:19px;margin-bottom:4px">Your Taste Circle</h2>
              <div class="muted" style="font-size:13px;margin-bottom:16px">People who rate like you (sample)</div>
              <div style="display:flex;flex-direction:column;gap:12px">
                ${matches.map((m) => `
                  <a href="#/taste/compare/${esc(m.n)}" style="display:flex;align-items:center;gap:12px">
                    <span style="width:40px;height:40px;border-radius:50%;background:#2D2842;display:grid;place-items:center;font-weight:700;font-size:14px">${esc(m.i)}</span>
                    <div style="flex:1;font-size:14px;font-weight:600">${esc(m.n)}</div>
                    <span style="font-family:'Sora',sans-serif;font-weight:700;color:#2EF2A8">${esc(m.p)}</span>
                  </a>
                `).join('')}
              </div>
              <a class="btn ghost" href="#/taste" style="width:100%;box-sizing:border-box;margin-top:18px">Open Taste Circle</a>
            </div>

            <div class="panel" style="padding:22px">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
                <h2 class="h" style="font-size:19px">Badges</h2>
                <a href="#/awards" class="muted" style="font-size:12px;font-weight:600">Your journey</a>
              </div>
              <div style="display:flex;gap:12px">
                <a href="#/profile/${esc(currentUser)}" style="flex:1;border-radius:14px;padding:14px 8px;text-align:center;background:rgba(255,209,102,.1);border:1px solid rgba(255,209,102,.35)">
                  <div style="font-size:22px;color:#FFD166;font-weight:800;font-family:'Sora',sans-serif">F</div>
                  <div style="font-size:12px;margin-top:6px;font-weight:600">Founding</div>
                </a>
                <a href="#/profile/${esc(currentUser)}" style="flex:1;border-radius:14px;padding:14px 8px;text-align:center;background:rgba(160,130,255,.12);border:1px solid rgba(190,170,255,.35)">
                  <div style="font-size:22px;color:#C9B8FF;font-weight:800;font-family:'Sora',sans-serif">10</div>
                  <div style="font-size:12px;margin-top:6px;font-weight:600">Critic</div>
                </a>
                <a href="#/academy" style="flex:1;border-radius:14px;padding:14px 8px;text-align:center;border:1px dashed #3A3456">
                  <div style="font-size:22px;color:#6F6A88;font-weight:800;font-family:'Sora',sans-serif">?</div>
                  <div style="font-size:12px;margin-top:6px;font-weight:600" class="muted">Locked</div>
                </a>
              </div>
            </div>
          </aside>
        </section>

        <section class="wrap" style="padding-top:44px">
          <div class="sec">
            <h2 class="h" style="font-size:26px">Collections</h2>
            <a href="#/collections" class="muted" style="font-size:14px;font-weight:600">Browse all</a>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px">
            ${collections.map((c) => `
              <a href="#/collection/${esc(c.id)}" class="panel col" style="padding:14px;display:block">
                <div class="mosaic">${c.mosaic.map((g) => `<div class="${g}"></div>`).join('')}</div>
                <div style="font-weight:600;font-size:16px;margin-top:14px">${esc(c.title)}</div>
                <div class="muted" style="font-size:13px;margin-top:2px">Curated by ${esc(c.by)}</div>
              </a>
            `).join('')}
          </div>
        </section>

        <section class="wrap" style="padding-top:44px;padding-bottom:64px">
          <div style="border-radius:24px;padding:32px;display:flex;flex-wrap:wrap;gap:20px;align-items:center;justify-content:space-between;border:1px solid #3A3456;background:linear-gradient(110deg,rgba(46,242,168,.12),rgba(150,110,255,.14))">
            <div style="max-width:560px">
              <h2 class="h" style="font-size:26px">Kanon Academy</h2>
              <p class="muted" style="margin:8px 0 0;font-size:16px;line-height:1.5">Take an exam, pass it, and keep a printable certificate on your profile. Not an academic or professional qualification.</p>
            </div>
            <a class="btn mint" href="#/academy">Browse exams</a>
          </div>
          <p class="muted" style="font-size:12px;margin:24px 0 0">Design mockup. Titles, names and numbers are sample data; poster art is a generated placeholder until real images are provided. <a href="#/tiers" style="color:#2EF2A8">View six verdict tiers</a></p>
        </section>
      </main>
    </div>
  `;
}

export function bindHome(root) {
  root.querySelector('[data-toggle-library]')?.addEventListener('click', (e) => {
    const id = e.currentTarget.dataset.toggleLibrary;
    store.update((s) => {
      if (s.library[id]) {
        delete s.library[id];
        showToast('Removed from your library');
      } else {
        s.library[id] = { status: 'Plan to watch', progress: 0 };
        showToast('Added Berserk to your library');
      }
    });
  });
}
