import { USERS } from '../data.js';
import { store, showToast, openModal } from '../store.js';
import { headerHtml, chipHtml, esc } from '../components.js';

let selectedOrbitIdx = 0;

export function renderTasteCircle() {
  const { vis, notif } = store.state.tasteSettings;
  const nodes = USERS.map((m, i) => {
    const r = Math.min(44, 14 + (100 - m.tastePct) * 1.1);
    const a = (m.ang * Math.PI) / 180;
    return {
      ...m,
      idx: i,
      x: +(50 + r * Math.cos(a)).toFixed(1),
      y: +(50 + r * Math.sin(a)).toFixed(1)
    };
  });

  const sel = nodes[selectedOrbitIdx] || nodes[0];
  const me = store.getUser(store.state.user?.username || 'jail');

  const takes = [
    { titleId: 'chainsaw-man', you: 'goated', circle: 'once' },
    { titleId: 'solo-leveling', you: 'notme', circle: 'solid' },
    { titleId: 'naruto', you: 'master', circle: 'solid' }
  ];

  return `
    <div style="width:100%;min-height:100vh;background:#07060D">
      ${headerHtml('taste', { showSearch: false, hud: true })}
      <main>
        <section class="hud">
          <div class="wrap" style="padding-top:44px;padding-bottom:56px;display:flex;flex-wrap:wrap;gap:40px;align-items:center">
            <div style="flex:1 1 440px;min-width:0;display:flex;flex-direction:column;gap:20px">
              <div class="eyebrow">Taste Circle</div>
              <h1 class="h" style="font-size:56px;line-height:1.04;font-weight:800">Find your people<br>by taste.</h1>
              <p class="muted" style="margin:0;font-size:17px;line-height:1.6;max-width:480px">Your circle is built from how you rate. The closer someone orbits, the more your verdicts agree.</p>
              <div style="display:flex;gap:28px;flex-wrap:wrap">
                <div><div class="h" style="font-size:30px;color:#2EF2A8">24</div><div class="muted" style="font-size:12px;letter-spacing:.08em;text-transform:uppercase">Matches</div></div>
                <div><div class="h" style="font-size:30px">118</div><div class="muted" style="font-size:12px;letter-spacing:.08em;text-transform:uppercase">Ratings used</div></div>
                <div><div class="h" style="font-size:30px">2h</div><div class="muted" style="font-size:12px;letter-spacing:.08em;text-transform:uppercase">Last updated</div></div>
              </div>
              <div class="glass" style="padding:8px 20px;max-width:460px">
                <div class="sw">
                  <span>Appear in other people's circles</span>
                  <button type="button" class="tg ${vis ? 'on' : ''}" role="switch" aria-checked="${vis}" aria-label="Appear in other people's circles" id="taste-vis-tg"></button>
                </div>
                <div class="sw">
                  <span>Notify me about strong new matches</span>
                  <button type="button" class="tg ${notif ? 'on' : ''}" role="switch" aria-checked="${notif}" aria-label="Match notifications" id="taste-notif-tg"></button>
                </div>
              </div>
            </div>

            <div style="flex:1 1 520px;min-width:300px;max-width:620px;margin:0 auto;width:100%">
              <div style="position:relative;width:100%;aspect-ratio:1">
                <svg viewBox="0 0 100 100" style="position:absolute;inset:0;width:100%;height:100%" aria-hidden="true">
                  <defs><radialGradient id="core" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#2EF2A8" stop-opacity=".5"></stop><stop offset="1" stop-color="#2EF2A8" stop-opacity="0"></stop></radialGradient></defs>
                  <circle cx="50" cy="50" r="46" fill="url(#core)" opacity=".35"></circle>
                  <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(150,130,255,.4)" stroke-width=".3" stroke-dasharray="1 1.4"></circle>
                  <circle cx="50" cy="50" r="33" fill="none" stroke="rgba(150,130,255,.5)" stroke-width=".3" stroke-dasharray="1 1.4"></circle>
                  <circle cx="50" cy="50" r="22" fill="none" stroke="rgba(46,242,168,.55)" stroke-width=".35" stroke-dasharray="1 1.4"></circle>
                  <line x1="50" y1="4" x2="50" y2="96" stroke="rgba(150,130,255,.18)" stroke-width=".25"></line>
                  <line x1="4" y1="50" x2="96" y2="50" stroke="rgba(150,130,255,.18)" stroke-width=".25"></line>
                  <line x1="17" y1="17" x2="83" y2="83" stroke="rgba(150,130,255,.12)" stroke-width=".25"></line>
                  <line x1="83" y1="17" x2="17" y2="83" stroke="rgba(150,130,255,.12)" stroke-width=".25"></line>
                </svg>
                <span class="ring-l" style="top:calc(28% - 7px)">90%+</span>
                <span class="ring-l" style="top:calc(17% - 7px)">80%</span>
                <span class="ring-l" style="top:calc(6% - 7px)">70%</span>
                <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:76px;height:76px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#7CFFD0,#1BB57F);display:grid;place-items:center;color:#06231A;font-family:'Sora',sans-serif;font-weight:800;font-size:15px;box-shadow:0 0 50px rgba(46,242,168,.65)">YOU</div>
                ${nodes.map((n) => `
                  <button type="button" class="node ${selectedOrbitIdx === n.idx ? 'on' : ''}" style="left:${n.x}%;top:${n.y}%" aria-label="${esc(n.username)}, ${n.tastePct} percent match" aria-pressed="${selectedOrbitIdx === n.idx}" data-orbit-idx="${n.idx}">
                    ${esc(n.initial)}<span>${n.tastePct}%</span>
                  </button>
                `).join('')}
              </div>

              <div class="glass" style="margin-top:20px;display:flex;flex-wrap:wrap;gap:16px;align-items:center">
                <a href="#/profile/${esc(sel.username)}" class="av" style="width:52px;height:52px;font-size:17px;box-shadow:0 0 0 2px #2EF2A8">${esc(sel.initial)}</a>
                <div style="flex:1 1 180px;min-width:0">
                  <a href="#/profile/${esc(sel.username)}" style="font-weight:600;font-size:17px">${esc(sel.username)}</a>
                  <div class="muted" style="font-size:13px;margin-top:2px">${sel.shared} shared titles · agrees on ${esc(sel.agreeTitles)}</div>
                </div>
                <div class="h" style="font-size:34px;color:#2EF2A8">${sel.tastePct}%</div>
                <div style="display:flex;gap:8px;width:100%">
                  <a class="btn mint sm" href="#/taste/compare/${esc(sel.username)}" style="flex:1">Compare</a>
                  <a class="btn ghost sm" href="#/kanongram/chats/chat-${esc(sel.username)}" style="flex:1">Message</a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="wrap" style="padding-top:44px;display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start">
          <div class="glass" style="flex:2 1 560px;min-width:0;padding:8px 24px">
            <div style="display:flex;justify-content:space-between;align-items:center;padding:16px 0 4px">
              <h2 class="h" style="font-size:22px">Closest matches</h2>
              <span class="muted" style="font-size:13px">Sample data</span>
            </div>
            ${USERS.slice(0, 6).map((r) => `
              <div class="mrow">
                <a href="#/profile/${esc(r.username)}" class="av">${esc(r.initial)}</a>
                <div style="flex:1;min-width:0">
                  <a href="#/profile/${esc(r.username)}" style="font-weight:600;font-size:15px">${esc(r.username)}</a>
                  <div class="muted" style="font-size:12px;margin-top:2px">${r.shared} shared titles</div>
                </div>
                <div class="bar" style="max-width:200px"><i style="width:${r.tastePct}%;background:linear-gradient(90deg,#8A63FF,#2EF2A8)"></i></div>
                <div class="h" style="font-size:18px;width:56px;text-align:right">${r.tastePct}%</div>
                <a class="btn ghost sm" href="#/taste/compare/${esc(r.username)}">Compare</a>
              </div>
            `).join('')}
          </div>

          <aside style="flex:1 1 320px;max-width:420px;min-width:260px;display:flex;flex-direction:column;gap:20px">
            <div class="glass">
              <div class="eyebrow" style="margin-bottom:12px">Your taste DNA</div>
              <div style="display:flex;flex-direction:column;gap:14px">
                ${me.dna.map((d) => `
                  <div>
                    <div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:6px"><span>${esc(d.g)}</span><span class="muted">${d.p}%</span></div>
                    <div class="bar"><i style="width:${d.p}%;background:linear-gradient(90deg,#8A63FF,#2EF2A8)"></i></div>
                  </div>
                `).join('')}
              </div>
            </div>
            <div class="glass">
              <div class="eyebrow" style="margin-bottom:10px">Group compare</div>
              <p class="muted" style="margin:0 0 14px;font-size:14px;line-height:1.55">See what you and up to four friends all love, and where you split.</p>
              <div style="display:flex;margin-bottom:16px">
                <span class="av" style="border:2px solid #0A0814">L</span>
                <span class="av" style="margin-left:-10px;border:2px solid #0A0814">J</span>
                <span class="av" style="margin-left:-10px;border:2px solid #0A0814">A</span>
                <span class="av" style="margin-left:-10px;border:2px dashed #3A3456;background:none">+</span>
              </div>
              <button type="button" class="btn ghost sm" id="start-group-compare" style="width:100%;box-sizing:border-box">Start a group</button>
            </div>
          </aside>
        </section>

        <section class="wrap" style="padding-top:44px;padding-bottom:56px">
          <div style="display:flex;justify-content:space-between;align-items:end;margin-bottom:16px;gap:12px;flex-wrap:wrap">
            <div><div class="eyebrow">Hot takes</div><h2 class="h" style="font-size:26px;margin-top:6px">Where you split from your circle</h2></div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px">
            ${takes.map((tk) => {
              const t = store.getTitle(tk.titleId);
              return `
                <a href="#/title/${esc(t.id)}" class="glass" style="padding:18px;display:block">
                  <div style="display:flex;gap:14px;align-items:center">
                    <div class="mini ${t.g}">${esc(t.ini)}</div>
                    <div style="flex:1;min-width:0"><div style="font-weight:600;font-size:16px">${esc(t.title)}</div><div class="muted" style="font-size:12px;margin-top:2px">${esc(t.type)} · ${t.year}</div></div>
                  </div>
                  <div style="display:flex;gap:10px;margin-top:16px;align-items:center;flex-wrap:wrap"><span class="muted" style="font-size:12px;width:44px">You</span>${chipHtml(tk.you)}</div>
                  <div style="display:flex;gap:10px;margin-top:8px;align-items:center;flex-wrap:wrap"><span class="muted" style="font-size:12px;width:44px">Circle</span>${chipHtml(tk.circle)}</div>
                </a>
              `;
            }).join('')}
          </div>
          <p class="muted" style="font-size:12px;margin:28px 0 0">Design mockup. Names, matches and ratings are sample data. Only people who opted in appear.</p>
        </section>
      </main>
    </div>
  `;
}

export function renderTasteCompare(username) {
  const peer = store.getUser(username || 'lin');
  const dash = ((peer.tastePct / 100) * 282.7).toFixed(1);
  const myDna = store.getUser('jail').dna;

  return `
    <div style="width:100%;min-height:100vh;background:#07060D">
      ${headerHtml('taste', { showSearch: false, hud: true })}
      <main>
        <section class="hud">
          <div class="wrap" style="padding-top:36px;padding-bottom:52px">
            <a href="#/taste" class="muted" style="font-size:14px">Back to Taste Circle</a>
            <div style="display:flex;flex-wrap:wrap;gap:32px;align-items:center;justify-content:center;margin-top:20px">
              <div style="text-align:center">
                <span class="av" style="width:88px;height:88px;font-size:28px;margin:0 auto;box-shadow:0 0 0 3px #2EF2A8,0 0 30px rgba(46,242,168,.5)">${esc(store.state.user?.initial || 'J')}</span>
                <div style="font-weight:600;margin-top:12px">You</div>
              </div>
              <div style="position:relative;width:260px;height:260px">
                <svg viewBox="0 0 100 100" style="position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)" aria-hidden="true">
                  <defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8A63FF"></stop><stop offset="1" stop-color="#2EF2A8"></stop></linearGradient></defs>
                  <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(150,130,255,.2)" stroke-width="3"></circle>
                  <circle cx="50" cy="50" r="45" fill="none" stroke="url(#rg)" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${dash} 282.7"></circle>
                  <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(150,130,255,.3)" stroke-width=".3" stroke-dasharray="1 1.4"></circle>
                </svg>
                <div style="position:absolute;inset:0;display:grid;place-items:center;text-align:center">
                  <div><div class="h" style="font-size:64px;font-weight:800">${peer.tastePct}%</div><div class="eyebrow">Taste match</div></div>
                </div>
              </div>
              <a href="#/profile/${esc(peer.username)}" style="text-align:center">
                <span class="av" style="width:88px;height:88px;font-size:28px;margin:0 auto;box-shadow:0 0 0 3px #8A63FF,0 0 30px rgba(138,99,255,.5)">${esc(peer.initial)}</span>
                <div style="font-weight:600;margin-top:12px">${esc(peer.username)}</div>
              </a>
            </div>
            <p style="text-align:center;margin:28px auto 0;font-size:18px;max-width:520px;line-height:1.5">You agree on <b>${peer.agreeCount} of ${peer.shared}</b> shared titles. Strongest overlap: slow, character-driven stories.</p>
            <div style="display:flex;gap:12px;justify-content:center;margin-top:20px;flex-wrap:wrap">
              <a class="btn mint" href="#/kanongram/chats/chat-${esc(peer.username)}">Message ${esc(peer.username)}</a>
              <button type="button" class="btn ghost" id="add-group-compare-btn">Add to a group compare</button>
            </div>
          </div>
        </section>

        <section class="wrap" style="padding-top:40px;display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:22px;align-items:start">
          <div class="glass">
            <div class="eyebrow" style="margin-bottom:4px">You agree</div>
            <div class="muted" style="font-size:13px;margin-bottom:6px">Same verdict from both of you</div>
            ${peer.compareAgree.map((x) => {
              const t = store.getTitle(x.titleId);
              return `<a href="#/title/${esc(t.id)}" class="vibe-row"><div class="mini ${t.g}" style="width:40px;height:58px">${esc(t.ini)}</div><div style="flex:1;min-width:0;font-weight:600;font-size:15px">${esc(t.title)}</div>${chipHtml(x.tier)}</a>`;
            }).join('')}
          </div>

          <div class="glass">
            <div class="eyebrow" style="margin-bottom:4px;color:#F5AA74">You split</div>
            <div class="muted" style="font-size:13px;margin-bottom:6px">Where your verdicts differ</div>
            ${peer.compareSplit.length ? peer.compareSplit.map((x) => {
              const t = store.getTitle(x.titleId);
              return `
                <a href="#/title/${esc(t.id)}" class="vibe-row" style="flex-wrap:wrap">
                  <div class="mini ${t.g}" style="width:40px;height:58px">${esc(t.ini)}</div>
                  <div style="flex:1;min-width:140px;font-weight:600;font-size:15px">${esc(t.title)}</div>
                  <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">${chipHtml(x.you, '', 'You: ')}${chipHtml(x.them, '', peer.username + ': ')}</div>
                </a>
              `;
            }).join('') : `<div class="muted" style="padding:14px 0;font-size:14px">No major splits yet!</div>`}
          </div>

          <div class="glass">
            <div class="eyebrow" style="margin-bottom:4px">Try next</div>
            <div class="muted" style="font-size:13px;margin-bottom:6px">${esc(peer.username)} rated these highly and you haven't yet</div>
            ${peer.compareTryNext.map((x) => {
              const t = store.getTitle(x.titleId);
              return `
                <a href="#/title/${esc(t.id)}" class="vibe-row">
                  <div class="mini ${t.g}" style="width:40px;height:58px">${esc(t.ini)}</div>
                  <div style="flex:1;min-width:0"><div style="font-weight:600;font-size:15px">${esc(t.title)}</div><div class="muted" style="font-size:12px;margin-top:2px">${esc(t.type)} · ${t.year}</div></div>
                  ${chipHtml(x.tier, '', peer.username + ': ')}
                </a>
              `;
            }).join('')}
          </div>
        </section>

        <section class="wrap" style="padding-top:28px;padding-bottom:56px">
          <div class="glass">
            <div class="eyebrow" style="margin-bottom:16px">Genre overlap</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px 40px">
              ${peer.dna.map((g, idx) => {
                const aPct = myDna[idx]?.p ?? 70;
                return `
                  <div>
                    <div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:8px"><span>${esc(g.g)}</span><span class="muted">You ${aPct}% · ${esc(peer.username)} ${g.p}%</span></div>
                    <div class="bar" style="margin-bottom:5px"><i style="width:${aPct}%;background:#2EF2A8"></i></div>
                    <div class="bar"><i style="width:${g.p}%;background:#8A63FF"></i></div>
                  </div>
                `;
              }).join('')}
            </div>
            <div style="display:flex;gap:18px;margin-top:20px;font-size:12px" class="muted">
              <span><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#2EF2A8;margin-right:6px"></i>You</span>
              <span><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#8A63FF;margin-right:6px"></i>${esc(peer.username)}</span>
            </div>
          </div>
          <p class="muted" style="font-size:12px;margin:24px 0 0">Design mockup. Names, matches and ratings are sample data. Only titles you both rated appear, and only if ${esc(peer.username)} has Taste Circle turned on.</p>
        </section>
      </main>
    </div>
  `;
}

export function bindTaste(root, rerender) {
  root.querySelectorAll('[data-orbit-idx]').forEach((b) => {
    b.addEventListener('click', () => {
      selectedOrbitIdx = Number(b.dataset.orbitIdx);
      rerender();
    });
  });

  root.querySelector('#taste-vis-tg')?.addEventListener('click', () => {
    store.update((s) => { s.tasteSettings.vis = !s.tasteSettings.vis; });
  });
  root.querySelector('#taste-notif-tg')?.addEventListener('click', () => {
    store.update((s) => { s.tasteSettings.notif = !s.tasteSettings.notif; });
  });

  const openGroupModal = () => {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <h3 class="h" style="font-size:20px">Group compare (4 people)</h3>
        <button type="button" class="btn ghost sm" data-close-modal>Close</button>
      </div>
      <p class="muted" style="margin:0 0 16px;font-size:14px">Titles you, lin, jail, and aoi all agree on:</p>
      <div style="display:flex;flex-direction:column;gap:10px">
        <a href="#/title/frieren" class="cc" data-close-modal><span class="mini g2">FR</span><span style="flex:1;font-weight:600">Frieren: Beyond Journey's End</span>${chipHtml('goated')}</a>
        <a href="#/title/vinland-saga" class="cc" data-close-modal><span class="mini g5">VS</span><span style="flex:1;font-weight:600">Vinland Saga</span>${chipHtml('master')}</a>
        <a href="#/title/monster" class="cc" data-close-modal><span class="mini g3">MO</span><span style="flex:1;font-weight:600">Monster</span>${chipHtml('master')}</a>
      </div>
    `);
  };
  root.querySelector('#start-group-compare')?.addEventListener('click', openGroupModal);
  root.querySelector('#add-group-compare-btn')?.addEventListener('click', openGroupModal);
}
