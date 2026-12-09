import { TITLES, CLUBS, ARENA_VERSUS, ARENA_POLLS, WORLD_VIBES, TIERS } from '../data.js';
import { ICONS } from '../icons.js';
import { store, showToast, openModal } from '../store.js';
import { headerHtml, chipHtml, esc } from '../components.js';

let feedTab = 'foryou';
let composerKind = 'Verdict';
let activeVersusId = 'vs-naruto-bleach';
let clubInnerTab = 'discussions';
let clubTag = 'Spoiler-free';
let activeChatId = 'chat-lin';
let chatSearch = '';

function subNavHtml(activeSub) {
  const subs = [
    ['feed', 'Feed', '#/kanongram/feed'],
    ['vibe', 'Vibe', '#/kanongram/vibe'],
    ['arena', 'Arena', '#/kanongram/arena'],
    ['clubs', 'Clubs', '#/kanongram/clubs'],
    ['chats', 'Chats', '#/kanongram/chats']
  ];
  return `<nav class="sub" aria-label="Kanongram" style="margin-bottom:24px">${subs.map(([k, lbl, href]) => `<a class="${activeSub === k ? 'on' : ''}" href="${href}">${lbl}</a>`).join('')}</nav>`;
}

export function renderKanongram(sub = 'feed', param = null) {
  if (sub === 'vibe') return renderVibe();
  if (sub === 'arena') return renderArena();
  if (sub === 'clubs') return renderClubs(param);
  if (sub === 'chats') return renderChats(param);
  return renderFeed();
}

function renderFeed() {
  const v = store.state.vibe;
  const vibeActs = ['Watching', 'Reading', 'Rewatching', 'Hyped for'];
  const vibeTitles = ['Naruto', 'Frieren', 'Berserk', 'Solo Leveling'];
  const vibeMoods = ['hyped', 'cozy', 'emotional', 'chilling'];
  const vibeLocs = ['', 'India', 'Maharashtra', 'Mumbai area'];
  const myTitleName = v.customTitle || vibeTitles[v.title] || 'Naruto';
  const myLoc = vibeLocs[v.loc] || 'Location hidden';

  const posts = store.getAllPosts().filter((p) => {
    if (feedTab === 'following') return p.tab === 'following' || store.state.followedUsers.includes(p.user);
    if (feedTab === 'clubs') return p.kind === 'Club';
    return true;
  });

  const myClubs = CLUBS.filter((c) => store.state.joinedClubs.includes(c.id));
  const discoverClubs = CLUBS.filter((c) => !store.state.joinedClubs.includes(c.id)).slice(0, 2);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('kanongram', { showSearch: false })}
      <main class="wrap" style="padding-top:28px;padding-bottom:56px">
        ${subNavHtml('feed')}
        <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start">
          <aside style="flex:1 1 250px;max-width:280px;min-width:230px;display:flex;flex-direction:column;gap:16px">
            <div class="panel">
              <div class="muted" style="font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase">Your vibe</div>
              ${v.active ? `
                <div style="display:flex;gap:12px;align-items:center;margin-top:12px">
                  <div class="mini g1">${esc(myTitleName.slice(0, 2).toUpperCase())}</div>
                  <div>
                    <div style="font-weight:600;font-size:15px">${esc(vibeActs[v.act])} ${esc(myTitleName)}</div>
                    <div class="muted" style="font-size:13px;margin-top:2px">${esc(myLoc)} · ${esc(vibeMoods[v.mood])}</div>
                  </div>
                </div>
              ` : `<div class="muted" style="font-size:14px;margin-top:10px">No active vibe right now.</div>`}
              <a class="btn ghost sm" href="#/kanongram/vibe" style="margin-top:14px;width:100%;box-sizing:border-box">Update vibe</a>
            </div>

            <div class="panel">
              <h2 class="h" style="font-size:16px;margin-bottom:12px">Your clubs</h2>
              <div style="display:flex;flex-direction:column;gap:8px">
                ${myClubs.map((c) => `
                  <a class="cc" href="#/kanongram/clubs/${esc(c.id)}">
                    <span class="mini ${c.g}" style="width:36px;height:36px;border-radius:10px">${esc(c.ini)}</span>
                    <span style="flex:1;font-size:14px;font-weight:600">${esc(c.name)}</span>
                    ${c.badgeNew ? `<span class="chip mint-chip">${esc(c.badgeNew)}</span>` : ''}
                  </a>
                `).join('')}
              </div>
            </div>
          </aside>

          <section style="flex:2 1 560px;min-width:0;display:flex;flex-direction:column;gap:16px">
            <div class="panel" style="display:flex;flex-direction:column;gap:14px">
              <div style="display:flex;gap:12px;align-items:center">
                <span class="av">${esc(store.state.user?.initial || 'J')}</span>
                <label style="flex:1;display:block">
                  <span style="position:absolute;left:-9999px">Share something</span>
                  <input id="feed-compose-in" placeholder="Share a thought, review, verdict or poll" style="width:100%;box-sizing:border-box;height:44px;border-radius:999px;border:1px solid #2D2842;background:#191626;color:#F2F2F3;padding:0 18px;font-size:15px;font-family:inherit">
                </label>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                ${['Verdict', 'Review', 'Poll', 'Versus', 'Vibe'].map((k) => `<button class="tabf ${composerKind === k ? 'on' : ''}" type="button" data-comp-kind="${k}">${k}</button>`).join('')}
                <span style="flex:1"></span>
                <button class="btn mint sm" type="button" id="feed-post-btn">Post</button>
              </div>
            </div>

            <div style="display:flex;gap:8px">
              ${[['foryou', 'For you'], ['following', 'Following'], ['clubs', 'Clubs']].map(([k, lbl]) => `
                <button class="tabf ${feedTab === k ? 'on' : ''}" type="button" data-feed-tab="${k}">${lbl}</button>
              `).join('')}
            </div>

            ${posts.map((p) => renderFeedPost(p)).join('')}
          </section>

          <aside style="flex:1 1 300px;max-width:340px;min-width:260px;display:flex;flex-direction:column;gap:16px">
            <div class="panel">
              <h2 class="h" style="font-size:16px;margin-bottom:12px">Watching right now</h2>
              <div style="display:flex;flex-direction:column;gap:10px">
                <a href="#/title/naruto" class="cc"><div class="mini g1">NA</div><div style="flex:1"><div style="font-size:14px;font-weight:600">Naruto</div><div class="muted" style="font-size:12px">214 people (sample)</div></div></a>
                <a href="#/title/frieren" class="cc"><div class="mini g2">FR</div><div style="flex:1"><div style="font-size:14px;font-weight:600">Frieren</div><div class="muted" style="font-size:12px">188 people</div></div></a>
                <a href="#/title/dungeon-meshi" class="cc"><div class="mini g4">DM</div><div style="flex:1"><div style="font-size:14px;font-weight:600">Dungeon Meshi</div><div class="muted" style="font-size:12px">121 people</div></div></a>
              </div>
              <a class="btn ghost sm" href="#/kanongram/vibe" style="margin-top:14px;width:100%;box-sizing:border-box">Open Vibe</a>
            </div>

            <a href="#/kanongram/arena" class="panel" style="display:block">
              <h2 class="h" style="font-size:16px;margin-bottom:12px">Hot in the Arena</h2>
              <div style="font-size:14px;font-weight:600;line-height:1.4">Naruto vs Bleach</div>
              <div style="display:flex;height:10px;border-radius:5px;overflow:hidden;gap:2px;margin:10px 0 6px"><i style="width:56%;background:#B7A2FF"></i><i style="width:44%;background:#6DB9FF"></i></div>
              <div class="muted" style="font-size:12px">4.1k votes (sample)</div>
            </a>

            <div class="panel">
              <h2 class="h" style="font-size:16px;margin-bottom:12px">Clubs to join</h2>
              <div style="display:flex;flex-direction:column;gap:8px">
                ${(discoverClubs.length ? discoverClubs : CLUBS.slice(1, 3)).map((c) => {
                  const joined = store.state.joinedClubs.includes(c.id);
                  return `
                    <div class="cc">
                      <a href="#/kanongram/clubs/${esc(c.id)}" style="flex:1;font-size:14px;font-weight:600">${esc(c.name)}</a>
                      <button class="btn ${joined ? 'on' : 'ghost'} sm" type="button" data-join-club="${esc(c.id)}">${joined ? 'Joined' : 'Join'}</button>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </aside>
        </div>
        <p class="muted" style="font-size:12px;margin:32px 0 0">Design mockup. Names, counts and posts are sample data. Posts are text and title cards only, with no image or video uploads.</p>
      </main>
    </div>
  `;
}

function renderFeedPost(p) {
  const liked = store.state.likedPosts.includes(p.id);
  const extraComments = store.state.postComments[p.id] || [];
  const totalComments = (p.comments?.length || 0) + extraComments.length;
  const userHeader = (subText, badge = '') => `
    <div style="display:flex;gap:10px;align-items:center">
      <a href="#/profile/${esc(p.user)}" class="av">${esc(p.user.charAt(0).toUpperCase())}</a>
      <div style="flex:1"><a href="#/profile/${esc(p.user)}" style="font-weight:700;font-size:14px">${esc(p.user)}</a> <span class="muted" style="font-size:13px">${subText} · ${esc(p.when)}</span></div>
      ${badge}
    </div>
  `;

  if (p.kind === 'Vibe') {
    const title = store.getTitle(p.titleId || 'dungeon-meshi');
    return `
      <article class="panel" style="display:flex;flex-direction:column;gap:12px">
        ${userHeader('is watching', '<span class="chip mint-chip">Vibe</span>')}
        <div class="cc" style="padding:14px;background:linear-gradient(110deg,rgba(46,242,168,.1),rgba(150,110,255,.12))">
          <a href="#/title/${esc(title.id)}" class="mini ${title.g}">${esc(title.ini)}</a>
          <div style="flex:1"><div style="font-weight:600">${esc(p.vibeText)}</div><div class="muted" style="font-size:13px;margin-top:2px">${esc(p.vibeSub)}</div></div>
          <a class="btn ghost sm" href="#/kanongram/vibe">See vibes</a>
        </div>
        <div class="act-bar">
          <button type="button" class="act-btn ${liked ? 'liked' : ''}" data-like-post="${esc(p.id)}">${liked ? 'Liked' : 'Like'} ${p.likes + (liked ? 1 : 0)}</button>
          <button type="button" class="act-btn" data-comment-post="${esc(p.id)}">Comment ${totalComments}</button>
        </div>
      </article>
    `;
  }

  if (p.kind === 'Poll') {
    const poll = ARENA_POLLS.find((x) => x.id === p.pollId) || ARENA_POLLS[0];
    const votedIdx = store.state.pollVotes[poll.id];
    return `
      <article class="panel" style="display:flex;flex-direction:column;gap:12px">
        ${userHeader('started a poll', '<span class="chip t-none">Poll</span>')}
        <div style="font-weight:600;font-size:16px">${esc(poll.question)}</div>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${poll.options.map((o, idx) => `
            <button type="button" class="opt ${votedIdx === idx ? 'mine' : ''}" data-vote-poll="${esc(poll.id)}" data-poll-opt="${idx}">
              <i style="width:${votedIdx !== undefined ? o.pct : 0}%"></i>
              <span>${esc(o.label)}</span>
              ${votedIdx !== undefined ? `<span style="margin-left:auto">${o.pct}%</span>` : ''}
            </button>
          `).join('')}
        </div>
        <div class="muted" style="font-size:13px">${poll.totalVotes + (votedIdx !== undefined ? 1 : 0)} votes (sample) · ${esc(poll.ends)}</div>
      </article>
    `;
  }

  if (p.kind === 'Versus') {
    const vs = ARENA_VERSUS.find((x) => x.id === p.versusId) || ARENA_VERSUS[1];
    const a = store.getTitle(vs.aId);
    const b = store.getTitle(vs.bId);
    return `
      <article class="panel" style="display:flex;flex-direction:column;gap:14px">
        ${userHeader('started a versus', '<span class="chip t-none">Versus</span>')}
        <div style="display:flex;align-items:center;gap:14px">
          <a href="#/title/${esc(a.id)}" class="${a.g}" style="flex:1;border-radius:14px;padding:16px;min-height:92px;display:flex;align-items:flex-end;font-weight:700">${esc(a.title)}</a>
          <span class="h" style="font-size:20px;color:#2EF2A8">VS</span>
          <a href="#/title/${esc(b.id)}" class="${b.g}" style="flex:1;border-radius:14px;padding:16px;min-height:92px;display:flex;align-items:flex-end;font-weight:700">${esc(b.title)}</a>
        </div>
        <a class="btn ghost sm" href="#/kanongram/arena" style="align-self:flex-start">Vote in the Arena</a>
      </article>
    `;
  }

  const title = p.titleId ? store.getTitle(p.titleId) : null;
  return `
    <article class="panel" style="display:flex;flex-direction:column;gap:12px">
      ${userHeader(p.kind === 'Club' ? `in <a href="#/kanongram/clubs/${esc(p.clubId)}" style="color:#F2F2F3;font-weight:600">${esc(p.clubName)}</a>` : 'gave a verdict', p.kind === 'Club' ? '<span class="chip t-none">Club</span>' : '')}
      ${title ? `
        <a href="#/title/${esc(title.id)}" class="cc" style="background:#191626;padding:14px">
          <div class="mini ${title.g}">${esc(title.ini)}</div>
          <div style="flex:1"><div style="font-weight:600">${esc(title.title)}</div><div class="muted" style="font-size:13px;margin:2px 0 8px">${esc(title.type)} · ${esc(title.year)}</div></div>
          ${chipHtml(p.tier || title.tier)}
        </a>
      ` : ''}
      <p style="margin:0;line-height:1.6;color:#DAD8E6">${esc(p.text)}</p>
      <div class="act-bar">
        <button type="button" class="act-btn ${liked ? 'liked' : ''}" data-like-post="${esc(p.id)}">${liked ? 'Liked' : 'Like'} ${p.likes + (liked ? 1 : 0)}</button>
        <button type="button" class="act-btn" data-comment-post="${esc(p.id)}">Comment ${totalComments}</button>
        <button type="button" class="act-btn" data-share-text="${esc(p.text || 'Kanon Light post')}">Share</button>
      </div>
    </article>
  `;
}

function renderVibe() {
  const s = store.state.vibe;
  const A = ['Watching', 'Reading', 'Rewatching', 'Hyped for'];
  const T = ['Naruto', 'Frieren', 'Berserk', 'Solo Leveling'];
  const M = ['hyped', 'cozy', 'emotional', 'chilling'];
  const L = [['Off', ''], ['Country', 'India'], ['Region', 'Maharashtra'], ['City', 'Mumbai area']];
  const chosenTitle = s.customTitle || T[s.title];
  const place = L[s.loc][1];

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('kanongram', { showSearch: false })}
      <main class="wrap" style="padding-top:28px;padding-bottom:56px">
        ${subNavHtml('vibe')}
        <div style="margin-bottom:28px">
          <h1 class="h" style="font-size:44px;font-weight:800">What's your vibe right now?</h1>
          <p class="muted" style="margin:10px 0 0;font-size:17px;max-width:640px;line-height:1.5">Share what you're into this moment, and see what others around the world are watching. Location is optional and always approximate.</p>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start">
          <section class="panel" style="flex:2 1 620px;min-width:0;display:flex;flex-direction:column;gap:24px">
            <div>
              <span class="lbl muted">I am</span>
              <div style="display:flex;gap:8px;flex-wrap:wrap" role="group" aria-label="Activity">
                ${A.map((lbl, i) => `<button type="button" class="pill ${s.act === i ? 'on' : ''}" data-vibe-set="act:${i}">${lbl}</button>`).join('')}
              </div>
            </div>
            <div>
              <span class="lbl muted">Title</span>
              <div style="display:flex;gap:8px;flex-wrap:wrap" role="group" aria-label="Title">
                ${T.map((lbl, i) => `<button type="button" class="pill ${!s.customTitle && s.title === i ? 'on' : ''}" data-vibe-set="title:${i}">${lbl}</button>`).join('')}
                <label style="display:flex;align-items:center;gap:8px;padding:0 16px;border-radius:999px;background:#191626;border:1px solid #2D2842;min-height:44px">
                  <input id="vibe-custom-title" placeholder="Search another title" value="${esc(s.customTitle || '')}" style="background:none;border:0;color:#F2F2F3;font-size:14px;font-family:inherit">
                </label>
              </div>
            </div>
            <div>
              <span class="lbl muted">Mood</span>
              <div style="display:flex;gap:8px;flex-wrap:wrap" role="group" aria-label="Mood">
                ${M.map((lbl, i) => `<button type="button" class="pill ${s.mood === i ? 'on' : ''}" data-vibe-set="mood:${i}">${lbl}</button>`).join('')}
              </div>
            </div>
            <div>
              <span class="lbl muted">Show my location as</span>
              <div style="display:flex;gap:8px;flex-wrap:wrap" role="group" aria-label="Location level">
                ${L.map(([lbl], i) => `<button type="button" class="pill ${s.loc === i ? 'on' : ''}" data-vibe-set="loc:${i}">${lbl}</button>`).join('')}
              </div>
              <div class="muted" style="font-size:13px;margin-top:10px">Default is Off. You choose how much to share, and can change it any time.</div>
            </div>

            <div style="border-top:1px solid #2D2842;padding-top:20px">
              <span class="lbl muted">This is what others will see</span>
              <div class="cc" style="padding:16px;background:linear-gradient(110deg,rgba(46,242,168,.1),rgba(150,110,255,.12))">
                <span class="av">${esc(store.state.user?.initial || 'J')}</span>
                <div style="flex:1;min-width:0">
                  <div style="font-weight:600;font-size:16px">${esc(A[s.act])} ${esc(chosenTitle)}</div>
                  <div class="muted" style="font-size:13px;margin-top:2px">${place ? esc(place) + ' · ' : 'Location hidden · '}${esc(M[s.mood])} mood</div>
                </div>
                <span class="chip mint-chip">${s.active ? 'Active · 6h left' : 'Expires in 6 hours'}</span>
              </div>
              <div style="display:flex;gap:12px;margin-top:16px;flex-wrap:wrap">
                <button class="btn mint" type="button" id="share-vibe-btn">Share my vibe</button>
                <button class="btn ghost" type="button" id="clear-vibe-btn">Clear vibe</button>
              </div>
            </div>
          </section>

          <aside style="flex:1 1 320px;max-width:400px;min-width:260px;display:flex;flex-direction:column;gap:20px">
            <div class="panel" style="border-color:#4B4272">
              <h2 class="h" style="font-size:18px;margin-bottom:14px">How your location is handled</h2>
              <ul style="margin:0;padding:0 0 0 18px;display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:1.5;color:#DAD8E6">
                <li>Off by default. Nothing is shown unless you turn it on.</li>
                <li>We never show or store an exact position, only the area you choose.</li>
                <li>A city only appears when enough people there share, otherwise it rolls up to the region.</li>
                <li>Vibes expire on their own and you can clear yours any time.</li>
              </ul>
            </div>
            <div class="panel">
              <h2 class="h" style="font-size:18px;margin-bottom:6px">Vibes near you</h2>
              ${s.loc >= 2
                ? `<div class="muted" style="font-size:14px;line-height:1.5">38 people in <b>${esc(place)}</b> are sharing right now — Naruto and Frieren are leading.</div>`
                : `<div class="muted" style="font-size:14px;line-height:1.5">Turn on at least region sharing to see what people near you are into.</div>`}
            </div>
            <div class="panel">
              <h2 class="h" style="font-size:18px;margin-bottom:12px">Watching right now</h2>
              <div style="display:flex;flex-direction:column;gap:10px">
                <a href="#/title/naruto" class="cc"><div class="mini g1">NA</div><div style="flex:1;font-size:14px;font-weight:600">Naruto<div class="muted" style="font-weight:400;font-size:12px">214 people (sample)</div></div></a>
                <a href="#/title/frieren" class="cc"><div class="mini g2">FR</div><div style="flex:1;font-size:14px;font-weight:600">Frieren<div class="muted" style="font-weight:400;font-size:12px">188 people</div></div></a>
              </div>
            </div>
          </aside>
        </div>

        <section style="padding-top:44px">
          <h2 class="h" style="font-size:26px;margin-bottom:6px">Around the world</h2>
          <div class="muted" style="font-size:14px;margin-bottom:18px">Approximate areas only. Sample data.</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px">
            ${WORLD_VIBES.map((p) => `
              <div class="panel" style="padding:18px">
                <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px">
                  <div class="h" style="font-size:18px">${esc(p.city)}</div>
                  <span class="muted" style="font-size:13px">${p.n} sharing</span>
                </div>
                ${p.rows.map(([av, txt, mood]) => `
                  <div class="vibe-row"><span class="av">${esc(av)}</span><span style="flex:1">${esc(txt)}</span><span class="chip t-none">${esc(mood)}</span></div>
                `).join('')}
              </div>
            `).join('')}
          </div>
          <p class="muted" style="font-size:12px;margin:28px 0 0">Design mockup. Places, counts and names are sample data. Vibes show an area, never a map pin.</p>
        </section>
      </main>
    </div>
  `;
}

function renderArena() {
  const vs = ARENA_VERSUS.find((x) => x.id === activeVersusId) || ARENA_VERSUS[0];
  const titleA = store.getTitle(vs.aId);
  const titleB = store.getTitle(vs.bId);
  const vote = store.state.arenaVotes[vs.id] || null;
  const aCount = vs.aVotes + (vote === 'a' ? 1 : 0);
  const bCount = vs.bVotes + (vote === 'b' ? 1 : 0);
  const total = aCount + bCount;
  const pa = Math.round((aCount / total) * 100);
  const pb = 100 - pa;
  const others = ARENA_VERSUS.filter((x) => x.id !== vs.id);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('kanongram', { showSearch: false })}
      <main class="wrap" style="padding-top:28px;padding-bottom:56px">
        ${subNavHtml('arena')}
        <div style="display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between;align-items:flex-end;margin-bottom:28px">
          <div>
            <h1 class="h" style="font-size:44px;font-weight:800">Arena</h1>
            <p class="muted" style="margin:10px 0 0;font-size:17px;max-width:560px;line-height:1.5">Pick a side in a versus, or vote in a community poll.</p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button type="button" class="btn ghost" id="start-poll-btn">Start a poll</button>
            <button type="button" class="btn mint" id="start-versus-btn">Start a versus</button>
          </div>
        </div>

        <section class="panel" style="padding:32px;background:radial-gradient(900px 360px at 50% 0%,rgba(150,110,255,.28),transparent 65%),#12101C">
          <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:24px">
            <span class="chip mint-chip">Featured versus</span>
            <span class="muted" style="font-size:14px">Ends ${esc(vs.end)} · ${vs.comments} comments (sample)</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:24px;justify-content:center;align-items:center">
            <div class="side">
              <a href="#/title/${esc(titleA.id)}" class="poster ${titleA.g}"><div class="ini" style="font-size:64px">${esc(titleA.ini)}</div><div class="scrim"></div>${chipHtml(titleA.tier, 'position:absolute;left:12px;bottom:12px')}</a>
              <div><div class="h" style="font-size:22px">${esc(titleA.title)}</div><div class="muted" style="font-size:13px;margin-top:2px">${esc(titleA.type)} · ${esc(titleA.year)}</div></div>
              <button type="button" class="btn ${vote === 'a' ? 'on' : 'mint'}" data-arena-vote="${esc(vs.id)}:a">${vote === 'a' ? 'Voted for ' + esc(titleA.title) : 'Vote ' + esc(titleA.title)}</button>
            </div>
            <div class="h" style="font-size:44px;color:#2EF2A8;font-weight:800">VS</div>
            <div class="side">
              <a href="#/title/${esc(titleB.id)}" class="poster ${titleB.g}"><div class="ini" style="font-size:64px">${esc(titleB.ini)}</div><div class="scrim"></div>${chipHtml(titleB.tier, 'position:absolute;left:12px;bottom:12px')}</a>
              <div><div class="h" style="font-size:22px">${esc(titleB.title)}</div><div class="muted" style="font-size:13px;margin-top:2px">${esc(titleB.type)} · ${esc(titleB.year)}</div></div>
              <button type="button" class="btn ${vote === 'b' ? 'on' : 'mint'}" data-arena-vote="${esc(vs.id)}:b">${vote === 'b' ? 'Voted for ' + esc(titleB.title) : 'Vote ' + esc(titleB.title)}</button>
            </div>
          </div>

          <div style="max-width:700px;margin:28px auto 0">
            ${vote ? `
              <div style="display:flex;height:16px;border-radius:8px;overflow:hidden;gap:3px"><i style="width:${pa}%;background:#B7A2FF"></i><i style="width:${pb}%;background:#6DB9FF"></i></div>
              <div style="display:flex;justify-content:space-between;margin-top:10px;font-size:15px;font-weight:600"><span>${esc(titleA.title)} ${pa}%</span><span>${esc(titleB.title)} ${pb}%</span></div>
              <div class="muted" style="text-align:center;font-size:13px;margin-top:8px">${total.toLocaleString('en-US')} votes (sample) · You voted ${esc(vote === 'a' ? titleA.title : titleB.title)}</div>
            ` : `<div class="muted" style="text-align:center;font-size:14px">Vote to see the split. Results stay hidden until you pick, so they don't sway you.</div>`}
          </div>
        </section>

        <section style="padding-top:40px">
          <h2 class="h" style="font-size:24px;margin-bottom:16px">More versus</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:18px">
            ${others.map((v) => {
              const a = store.getTitle(v.aId), b = store.getTitle(v.bId);
              const t = v.aVotes + v.bVotes;
              const p1 = Math.round((v.aVotes / t) * 100);
              return `
                <button type="button" class="panel" data-select-vs="${esc(v.id)}" style="display:block;padding:18px;text-align:left;cursor:pointer;color:inherit;font:inherit">
                  <div style="display:flex;align-items:center;gap:12px">
                    <div class="mp ${a.g}">${esc(a.ini)}</div>
                    <span class="h" style="font-size:14px;color:#2EF2A8">VS</span>
                    <div class="mp ${b.g}">${esc(b.ini)}</div>
                    <div style="flex:1;min-width:0;font-weight:600;font-size:15px;line-height:1.4">${esc(a.title)} vs ${esc(b.title)}</div>
                  </div>
                  <div style="display:flex;height:8px;border-radius:4px;overflow:hidden;gap:2px;margin:14px 0 6px"><i style="width:${p1}%;background:#B7A2FF"></i><i style="width:${100 - p1}%;background:#6DB9FF"></i></div>
                  <div class="muted" style="font-size:12px">${(t / 1000).toFixed(1)}k votes · ends ${esc(v.end)}</div>
                </button>
              `;
            }).join('')}
          </div>
        </section>

        <section style="padding-top:44px;display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start">
          <div style="flex:2 1 560px;min-width:0">
            <h2 class="h" style="font-size:24px;margin-bottom:16px">Polls</h2>
            <div style="display:flex;flex-direction:column;gap:18px">
              ${ARENA_POLLS.map((poll) => {
                const picked = store.state.pollVotes[poll.id];
                const showResults = poll.closed || picked !== undefined;
                return `
                  <div class="panel">
                    <div style="display:flex;gap:10px;align-items:center;margin-bottom:12px">
                      <span class="av">${esc(poll.user.charAt(0).toUpperCase())}</span>
                      <span class="muted" style="font-size:13px">${esc(poll.user)} · ${esc(poll.ends)}</span>
                    </div>
                    <div style="font-weight:600;font-size:17px;margin-bottom:14px">${esc(poll.question)}</div>
                    <div style="display:flex;flex-direction:column;gap:8px">
                      ${poll.options.map((o, idx) => `
                        <button type="button" class="opt ${picked === idx ? 'mine' : ''}" ${poll.closed ? 'disabled' : `data-vote-poll="${esc(poll.id)}" data-poll-opt="${idx}"`}>
                          <i style="width:${showResults ? o.pct : 0}%"></i>
                          <span>${esc(o.label)}</span>
                          ${showResults ? `<span style="margin-left:auto">${o.pct}%</span>` : ''}
                        </button>
                      `).join('')}
                    </div>
                    <div class="muted" style="font-size:13px;margin-top:12px">${poll.totalVotes + (picked !== undefined ? 1 : 0)} votes (sample)</div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <aside style="flex:1 1 300px;max-width:380px;min-width:260px">
            <div class="panel">
              <h2 class="h" style="font-size:18px;margin-bottom:12px">Arena rules</h2>
              <ul style="margin:0;padding:0 0 0 18px;display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:1.5;color:#DAD8E6">
                <li>Pick two titles from our catalog, or write a text poll.</li>
                <li>One vote per person. You can change your vote until it ends.</li>
                <li>Results show after you vote.</li>
                <li>Text only. No image or video uploads.</li>
                <li>Reports and moderation apply like everywhere else.</li>
              </ul>
            </div>
          </aside>
        </section>
        <p class="muted" style="font-size:12px;margin:32px 0 0">Design mockup. Votes, names and percentages are sample data; poster art is a generated placeholder.</p>
      </main>
    </div>
  `;
}

function renderClubs(clubId) {
  const club = store.getClub(clubId || 'naruto-fan-club');
  const joined = store.state.joinedClubs.includes(club.id);
  const threads = [...(store.state.customThreads[club.id] || []), ...club.threads];

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('kanongram', { showSearch: false })}
      <main class="wrap" style="padding-top:28px;padding-bottom:56px">
        ${subNavHtml('clubs')}
        <section style="border-radius:28px;overflow:hidden;border:1px solid #2D2842">
          <div style="height:170px;background:radial-gradient(700px 260px at 80% 0%,rgba(255,190,90,.35),transparent 60%),radial-gradient(600px 260px at 10% 100%,rgba(150,110,255,.4),transparent 60%),linear-gradient(120deg,#2A1F5C,#0F0D1A)"></div>
          <div style="background:#12101C;padding:0 32px 24px;display:flex;flex-wrap:wrap;gap:20px;align-items:flex-end">
            <div class="${club.g}" style="width:112px;height:112px;border-radius:24px;margin-top:-56px;display:grid;place-items:center;font-family:'Sora',sans-serif;font-weight:800;font-size:36px;box-shadow:0 0 0 5px #12101C;color:rgba(255,255,255,.9)">${esc(club.ini)}</div>
            <div style="flex:1 1 380px;min-width:0;padding-top:16px">
              <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
                <span class="chip t-none">Public club</span>
                <span class="chip mint-chip">${club.online} online (sample)</span>
              </div>
              <h1 class="h" style="font-size:36px;margin-top:8px">${esc(club.name)}</h1>
              <div class="muted" style="font-size:14px;margin-top:4px">${esc(club.members)} members · ${esc(club.category)} · Started by ${esc(club.owner)} (sample)</div>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap">
              <button type="button" class="btn ${joined ? 'on' : 'mint'}" data-join-club="${esc(club.id)}">${joined ? 'Joined' : 'Join club'}</button>
              <a class="btn ghost" href="#/kanongram/chats/chat-club-naruto">Club chat</a>
              <button type="button" class="btn ghost" data-share-text="${esc(club.name)}">Share</button>
            </div>
          </div>
          <div style="background:#12101C;padding:0 24px 12px;display:flex;gap:4px;flex-wrap:wrap;border-top:1px solid #221E33">
            ${[['discussions', 'Discussions'], ['chat', 'Chat'], ['members', 'Members'], ['about', 'About']].map(([k, lbl]) => `
              <button class="tabb ${clubInnerTab === k ? 'on' : ''}" type="button" data-club-tab="${k}">${lbl}</button>
            `).join('')}
          </div>
        </section>

        <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start;padding-top:24px">
          <section style="flex:2 1 600px;min-width:0;display:flex;flex-direction:column;gap:16px">
            ${clubInnerTab === 'discussions' ? `
              <div class="panel" style="border-color:#4B4272">
                <div style="display:flex;gap:10px;align-items:center;margin-bottom:8px"><span class="chip mint-chip">Pinned</span><span class="muted" style="font-size:13px">by moderators</span></div>
                <div style="font-weight:600;font-size:18px;margin-bottom:6px">${esc(club.pinned.title)}</div>
                <p style="margin:0;color:#DAD8E6;line-height:1.6;font-size:15px">${esc(club.pinned.text)}</p>
              </div>
              <div class="panel" style="display:flex;flex-direction:column;gap:12px">
                <label style="display:block"><span style="position:absolute;left:-9999px">Start a discussion</span>
                  <input id="club-thread-in" placeholder="Start a discussion with the club" style="width:100%;box-sizing:border-box;height:44px;border-radius:999px;border:1px solid #2D2842;background:#191626;color:#F2F2F3;padding:0 18px;font-size:15px;font-family:inherit">
                </label>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  ${['Spoiler-free', 'Spoilers', 'Theories', 'Recs', 'Question'].map((tg) => `<button class="tag ${clubTag === tg ? 'on' : ''}" type="button" data-club-tag="${tg}">${tg}</button>`).join('')}
                  <span style="flex:1"></span>
                  <button class="btn mint sm" type="button" id="club-post-btn" data-club-id="${esc(club.id)}">Post</button>
                </div>
              </div>
              <div class="panel" style="padding:6px 22px">
                ${threads.length ? threads.map((t) => `
                  <div class="disc" data-open-thread="${esc(t.id)}" data-club-id="${esc(club.id)}">
                    <span class="av" style="border:0">${esc(t.user.charAt(0).toUpperCase())}</span>
                    <div style="flex:1;min-width:0">
                      <div style="font-weight:600;font-size:16px;line-height:1.4">${esc(t.title)}</div>
                      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px">
                        <span class="chip ${t.cls}">${esc(t.tag)}</span>
                        <span class="muted" style="font-size:13px">${esc(t.user)} · ${esc(t.when)}</span>
                      </div>
                    </div>
                    <div class="muted" style="font-size:13px;text-align:right;white-space:nowrap">${t.replies + (store.state.threadReplies[t.id]?.length || 0)} replies</div>
                  </div>
                `).join('') : `<div class="muted" style="padding:20px 0">No discussions yet. Start the first thread above!</div>`}
              </div>
            ` : clubInnerTab === 'chat' ? `
              <div class="panel">
                <h2 class="h" style="font-size:20px;margin-bottom:8px">${esc(club.name)} Chat Room</h2>
                <p class="muted" style="margin:0 0 16px">Live club messages live in Kanongram Chats.</p>
                <a class="btn mint" href="#/kanongram/chats/chat-club-naruto">Open in Chats</a>
              </div>
            ` : clubInnerTab === 'members' ? `
              <div class="panel">
                <h2 class="h" style="font-size:20px;margin-bottom:14px">Active members</h2>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
                  ${['lin', 'jail', 'aoi', 'mei', 'kai', 'sora'].map((u) => `
                    <a href="#/profile/${u}" class="cc"><span class="av">${u.charAt(0).toUpperCase()}</span><span style="font-weight:600">${u}</span></a>
                  `).join('')}
                </div>
              </div>
            ` : `
              <div class="panel">
                <h2 class="h" style="font-size:20px;margin-bottom:10px">About ${esc(club.name)}</h2>
                <p style="margin:0;color:#DAD8E6;line-height:1.6">${esc(club.about)}</p>
              </div>
            `}
          </section>

          <aside style="flex:1 1 300px;max-width:380px;min-width:260px;display:flex;flex-direction:column;gap:16px">
            <div class="panel">
              <h2 class="h" style="font-size:17px;margin-bottom:10px">About</h2>
              <p class="muted" style="margin:0;font-size:14px;line-height:1.55">${esc(club.about)}</p>
              <div style="display:flex;gap:8px;margin-top:14px">
                ${club.relatedTitles.map((tid) => {
                  const t = store.getTitle(tid);
                  return `<a href="#/title/${esc(t.id)}" class="mini ${t.g}">${esc(t.ini)}</a>`;
                }).join('')}
              </div>
            </div>
            <div class="panel">
              <h2 class="h" style="font-size:17px;margin-bottom:10px">Club rules</h2>
              <ol style="margin:0;padding:0 0 0 18px;display:flex;flex-direction:column;gap:8px;font-size:14px;line-height:1.5;color:#DAD8E6">
                ${club.rules.map((r) => `<li>${esc(r)}</li>`).join('')}
              </ol>
            </div>
            <div class="panel">
              <h2 class="h" style="font-size:17px;margin-bottom:12px">Moderators</h2>
              <div style="display:flex;flex-direction:column;gap:8px">
                ${club.mods.map((m, idx) => `
                  <a href="#/profile/${esc(m)}" class="cc">
                    <span class="av" style="border:0">${esc(m.charAt(0).toUpperCase())}</span>
                    <span style="flex:1;font-size:14px;font-weight:600">${esc(m)}</span>
                    <span class="muted" style="font-size:12px">${idx === 0 ? 'Owner' : 'Mod'}</span>
                  </a>
                `).join('')}
              </div>
              <button class="btn ghost sm" type="button" onclick="alert('Report submitted for moderation review.')" style="margin-top:14px;width:100%;box-sizing:border-box">Report club</button>
            </div>
          </aside>
        </div>

        <section style="padding-top:48px">
          <div style="display:flex;justify-content:space-between;align-items:end;gap:16px;flex-wrap:wrap;margin-bottom:16px">
            <div>
              <h2 class="h" style="font-size:26px">Community</h2>
              <div class="muted" style="font-size:14px;margin-top:4px">Discover clubs and open discussions</div>
            </div>
            <button class="btn ghost" type="button" id="create-club-btn">Create a club</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px">
            ${CLUBS.slice(1).map((c) => {
              const isJoined = store.state.joinedClubs.includes(c.id);
              return `
                <div class="panel" style="padding:18px">
                  <a href="#/kanongram/clubs/${esc(c.id)}" style="display:flex;gap:14px;align-items:center">
                    <div class="${c.g}" style="width:56px;height:56px;border-radius:16px;display:grid;place-items:center;font-family:'Sora',sans-serif;font-weight:800;color:rgba(255,255,255,.9)">${esc(c.ini)}</div>
                    <div style="flex:1;min-width:0">
                      <div style="font-weight:600;font-size:16px">${esc(c.name)}</div>
                      <div class="muted" style="font-size:13px;margin-top:2px">${esc(c.members)} members</div>
                    </div>
                  </a>
                  <button class="btn ${isJoined ? 'on' : 'ghost'} sm" type="button" data-join-club="${esc(c.id)}" style="margin-top:14px;width:100%;box-sizing:border-box">${isJoined ? 'Joined' : 'Join club'}</button>
                </div>
              `;
            }).join('')}
          </div>
          <p class="muted" style="font-size:12px;margin:28px 0 0">Design mockup. Names, counts and posts are sample data. Clubs are text-only; moderators can remove posts and members.</p>
        </section>
      </main>
    </div>
  `;
}

function renderChats(chatParam) {
  if (chatParam) activeChatId = chatParam;
  const chats = store.getChats();
  const filtered = chats.filter((c) => {
    const label = c.kind === 'dm' ? c.user : c.name;
    return !chatSearch || label.toLowerCase().includes(chatSearch.toLowerCase());
  });
  const dms = filtered.filter((c) => c.kind === 'dm');
  const rooms = filtered.filter((c) => c.kind === 'club');
  const active = chats.find((c) => c.id === activeChatId) || chats[0];
  const isMuted = store.state.mutedChats.includes(active.id);
  const isBlocked = active.kind === 'dm' && store.state.blockedUsers.includes(active.user);
  const peer = active.kind === 'dm' ? store.getUser(active.user) : null;

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('kanongram', { showSearch: false })}
      <main class="wrap" style="padding-top:28px;padding-bottom:40px">
        ${subNavHtml('chats')}
        <div class="panel" style="padding:0;display:flex;flex-wrap:wrap;min-height:680px;overflow:hidden">
          <aside style="flex:1 1 300px;max-width:340px;min-width:260px;border-right:1px solid #2D2842;padding:16px;display:flex;flex-direction:column;gap:6px">
            <div style="display:flex;gap:8px;margin-bottom:8px">
              <label style="flex:1;display:flex;align-items:center;gap:8px;padding:0 14px;border-radius:999px;background:#191626;border:1px solid #2D2842;min-height:44px">
                ${ICONS.searchSm}
                <input id="chat-search-in" aria-label="Search chats" placeholder="Search chats" value="${esc(chatSearch)}" style="flex:1;min-width:0;background:none;border:0;color:#F2F2F3;font-size:14px;font-family:inherit">
              </label>
            </div>
            <div class="chat-sec">Direct messages</div>
            ${dms.map((c) => `
              <button type="button" class="conv ${c.id === active.id ? 'on' : ''}" data-select-chat="${esc(c.id)}">
                <span class="av">${esc(c.user.charAt(0).toUpperCase())}${c.online ? '<span class="dot"></span>' : ''}</span>
                <span style="flex:1;min-width:0">
                  <div style="font-weight:600;font-size:15px">${esc(c.user)}</div>
                  <div class="muted" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.messages[c.messages.length - 1]?.text || c.preview)}</div>
                </span>
                ${c.unread ? `<span class="chip mint-chip">${c.unread}</span>` : ''}
              </button>
            `).join('')}
            <div class="chat-sec">Club rooms</div>
            ${rooms.map((c) => `
              <button type="button" class="conv ${c.id === active.id ? 'on' : ''}" data-select-chat="${esc(c.id)}">
                <span class="av ${c.g}" style="border-radius:12px">${esc(c.ini)}</span>
                <span style="flex:1;min-width:0">
                  <div style="font-weight:600;font-size:15px">${esc(c.name)}</div>
                  <div class="muted" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.messages[c.messages.length - 1]?.text || c.preview)}</div>
                </span>
              </button>
            `).join('')}
          </aside>

          <section style="flex:2 1 520px;min-width:0;display:flex;flex-direction:column">
            <div style="display:flex;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid #2D2842">
              <span class="av ${active.g || ''}" style="${active.kind === 'club' ? 'border-radius:12px' : ''}">${active.kind === 'dm' ? esc(active.user.charAt(0).toUpperCase()) : esc(active.ini)}${active.online ? '<span class="dot"></span>' : ''}</span>
              <div style="flex:1">
                <div style="font-weight:600;font-size:16px">${esc(active.kind === 'dm' ? active.user : active.name)}</div>
                <div class="muted" style="font-size:13px">${active.kind === 'dm' ? `${active.online ? 'Online' : 'Offline'} · Taste match ${peer.tastePct}% (sample)` : 'Club room · text & title cards only'}</div>
              </div>
              ${active.kind === 'dm' ? `<a class="btn ghost sm" href="#/profile/${esc(active.user)}">Profile</a>` : `<a class="btn ghost sm" href="#/kanongram/clubs/${esc(active.clubId)}">Club</a>`}
            </div>

            <div style="flex:1;padding:24px 20px;display:flex;flex-direction:column;gap:12px;overflow-y:auto;max-height:520px">
              <div class="muted" style="text-align:center;font-size:12px;margin-bottom:4px">Today</div>
              ${active.messages.map((m) => {
                if (m.titleId) {
                  const t = store.getTitle(m.titleId);
                  return `
                    <a href="#/title/${esc(t.id)}" class="${m.from === 'me' ? 'me' : 'them'}" style="padding:12px;max-width:340px">
                      <div style="display:flex;gap:12px;align-items:center">
                        <div class="${t.g}" style="width:48px;height:72px;border-radius:8px;display:grid;place-items:center;font-family:'Sora',sans-serif;font-weight:800;font-size:14px;color:rgba(255,255,255,.85)">${esc(t.ini)}</div>
                        <div style="flex:1"><div style="font-weight:600;font-size:15px">${esc(t.title)}</div><div class="muted" style="font-size:12px;margin:2px 0 8px">${esc(t.type)} · ${esc(t.year)}</div>${chipHtml(m.tier || t.tier)}</div>
                      </div>
                    </a>
                  `;
                }
                return `<div class="${m.from === 'me' ? 'me' : 'them'}">${m.sender ? `<div class="muted" style="font-size:11px;margin-bottom:2px">${esc(m.sender)}</div>` : ''}${esc(m.text)}</div>`;
              }).join('')}
              ${active.typing ? `<div class="muted" style="font-size:12px;align-self:flex-start;margin-left:6px">${esc(active.user)} is typing...</div>` : ''}
            </div>

            <div style="display:flex;gap:10px;padding:16px 20px;border-top:1px solid #2D2842;align-items:center">
              <button class="btn ghost sm" type="button" id="share-title-chat-btn" data-chat-id="${esc(active.id)}" style="min-height:44px">Share a title</button>
              <label style="flex:1;display:block">
                <span style="position:absolute;left:-9999px">Message</span>
                <input id="chat-msg-in" placeholder="Write a message" style="width:100%;box-sizing:border-box;height:44px;border-radius:999px;border:1px solid #2D2842;background:#191626;color:#F2F2F3;padding:0 18px;font-size:15px;font-family:inherit">
              </label>
              <button class="btn mint" type="button" id="chat-send-btn" data-chat-id="${esc(active.id)}">Send</button>
            </div>
          </section>

          <aside style="flex:1 1 260px;max-width:300px;min-width:240px;border-left:1px solid #2D2842;padding:20px;display:flex;flex-direction:column;gap:18px">
            <div style="text-align:center">
              <span class="av ${active.g || ''}" style="width:72px;height:72px;font-size:24px;margin:0 auto">${active.kind === 'dm' ? esc(active.user.charAt(0).toUpperCase()) : esc(active.ini)}</span>
              <div style="font-weight:600;font-size:17px;margin-top:10px">${esc(active.kind === 'dm' ? active.user : active.name)}</div>
              <div class="muted" style="font-size:13px">${active.kind === 'dm' ? `${peer.badge} · ${peer.verdictsCount} verdicts (sample)` : 'Public club room'}</div>
            </div>
            <div>
              <div class="chat-sec" style="padding:0 0 8px">Shared in this chat</div>
              <div style="display:flex;gap:8px">
                ${active.sharedTitles.map((tid) => {
                  const t = store.getTitle(tid);
                  return `<a href="#/title/${esc(t.id)}" class="mini ${t.g}" style="width:48px;height:72px">${esc(t.ini)}</a>`;
                }).join('')}
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px">
              <button class="btn ${isMuted ? 'on' : 'ghost'} sm" type="button" id="mute-chat-btn" data-chat-id="${esc(active.id)}">${isMuted ? 'Muted' : 'Mute chat'}</button>
              ${active.kind === 'dm' ? `<button class="btn ${isBlocked ? 'on' : 'ghost'} sm" type="button" id="block-user-btn" data-user="${esc(active.user)}">${isBlocked ? 'Blocked' : 'Block ' + esc(active.user)}</button>` : ''}
              <button class="btn ghost sm" type="button" onclick="alert('Conversation reported for review.')">Report</button>
            </div>
            <div class="muted" style="font-size:12px;line-height:1.5">Messages are text and title cards only. No image or video uploads.</div>
          </aside>
        </div>
        <p class="muted" style="font-size:12px;margin:24px 0 0">Design mockup. Names and messages are sample data.</p>
      </main>
    </div>
  `;
}

export function bindKanongram(root, sub, rerender) {
  root.querySelectorAll('[data-comp-kind]').forEach((b) => b.addEventListener('click', () => { composerKind = b.dataset.compKind; rerender(); }));
  root.querySelectorAll('[data-feed-tab]').forEach((b) => b.addEventListener('click', () => { feedTab = b.dataset.feedTab; rerender(); }));

  root.querySelector('#feed-post-btn')?.addEventListener('click', () => {
    const text = root.querySelector('#feed-compose-in')?.value.trim();
    if (!text) { showToast('Write something to post'); return; }
    store.update((s) => {
      s.customPosts.unshift({
        id: 'cp-' + Date.now(),
        kind: composerKind,
        tab: 'foryou',
        user: s.user?.username || 'jail',
        when: 'Just now',
        titleId: composerKind === 'Verdict' || composerKind === 'Review' ? 'vinland-saga' : null,
        tier: 'master',
        text,
        likes: 0,
        comments: []
      });
    });
    showToast('Posted to Kanongram');
  });

  root.querySelectorAll('[data-join-club]').forEach((b) => {
    b.addEventListener('click', () => {
      const cid = b.dataset.joinClub;
      store.update((s) => {
        const idx = s.joinedClubs.indexOf(cid);
        if (idx >= 0) { s.joinedClubs.splice(idx, 1); showToast('Left club'); }
        else { s.joinedClubs.push(cid); showToast('Joined club'); }
      });
    });
  });

  root.querySelectorAll('[data-comment-post]').forEach((b) => {
    b.addEventListener('click', () => {
      const pid = b.dataset.commentPost;
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <h3 class="h" style="font-size:20px">Add comment</h3>
          <button type="button" class="btn ghost sm" data-close-modal>Close</button>
        </div>
        <textarea id="post-reply-in" class="field" rows="3" placeholder="Write a reply..."></textarea>
        <button type="button" class="btn mint" id="submit-post-reply" style="margin-top:12px;width:100%">Reply</button>
      `, (m, close) => {
        m.querySelector('#submit-post-reply')?.addEventListener('click', () => {
          const txt = m.querySelector('#post-reply-in')?.value.trim();
          if (!txt) return;
          store.update((s) => {
            s.postComments[pid] = s.postComments[pid] || [];
            s.postComments[pid].push({ user: s.user?.username || 'jail', text: txt });
          });
          close();
          showToast('Reply added');
        });
      });
    });
  });

  // Vibe bindings
  root.querySelectorAll('[data-vibe-set]').forEach((b) => {
    b.addEventListener('click', () => {
      const [key, val] = b.dataset.vibeSet.split(':');
      store.update((s) => {
        s.vibe[key] = Number(val);
        if (key === 'title') s.vibe.customTitle = '';
      });
    });
  });
  root.querySelector('#vibe-custom-title')?.addEventListener('input', (e) => {
    store.update((s) => { s.vibe.customTitle = e.target.value; });
  });
  root.querySelector('#share-vibe-btn')?.addEventListener('click', () => {
    store.update((s) => { s.vibe.active = true; });
    showToast('Vibe shared for 6 hours');
  });
  root.querySelector('#clear-vibe-btn')?.addEventListener('click', () => {
    store.update((s) => { s.vibe.active = false; });
    showToast('Vibe cleared');
  });

  // Arena bindings
  root.querySelectorAll('[data-arena-vote]').forEach((b) => {
    b.addEventListener('click', () => {
      const [vsId, side] = b.dataset.arenaVote.split(':');
      store.update((s) => {
        s.arenaVotes[vsId] = s.arenaVotes[vsId] === side ? null : side;
      });
    });
  });
  root.querySelectorAll('[data-select-vs]').forEach((b) => {
    b.addEventListener('click', () => { activeVersusId = b.dataset.selectVs; rerender(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  });
  root.querySelectorAll('[data-vote-poll]').forEach((b) => {
    b.addEventListener('click', () => {
      const pid = b.dataset.votePoll;
      const idx = Number(b.dataset.pollOpt);
      store.update((s) => { s.pollVotes[pid] = idx; });
      showToast('Vote recorded');
    });
  });

  root.querySelector('#start-poll-btn')?.addEventListener('click', () => {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <h3 class="h" style="font-size:20px">Start a poll</h3>
        <button type="button" class="btn ghost sm" data-close-modal>Close</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:12px">
        <input id="new-poll-q" class="in" placeholder="Ask a question...">
        <input id="new-poll-o1" class="in" placeholder="Option 1">
        <input id="new-poll-o2" class="in" placeholder="Option 2">
        <button type="button" class="btn mint" id="submit-new-poll">Publish poll</button>
      </div>
    `, (m, close) => {
      m.querySelector('#submit-new-poll')?.addEventListener('click', () => {
        const q = m.querySelector('#new-poll-q')?.value.trim();
        const o1 = m.querySelector('#new-poll-o1')?.value.trim() || 'Yes';
        const o2 = m.querySelector('#new-poll-o2')?.value.trim() || 'No';
        if (!q) { showToast('Enter a poll question'); return; }
        ARENA_POLLS.unshift({
          id: 'poll-' + Date.now(),
          user: store.state.user?.username || 'jail',
          ends: 'ends in 3 days',
          question: q,
          totalVotes: 1,
          closed: false,
          options: [{ label: o1, pct: 50 }, { label: o2, pct: 50 }]
        });
        close();
        rerender();
        showToast('Poll published');
      });
    });
  });

  root.querySelector('#start-versus-btn')?.addEventListener('click', () => {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <h3 class="h" style="font-size:20px">Start a versus</h3>
        <button type="button" class="btn ghost sm" data-close-modal>Close</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:12px">
        <label class="lbl">Title A</label>
        <select id="vs-a-sel" class="field">${TITLES.map((t) => `<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('')}</select>
        <label class="lbl">Title B</label>
        <select id="vs-b-sel" class="field">${TITLES.slice().reverse().map((t) => `<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('')}</select>
        <button type="button" class="btn mint" id="submit-new-vs">Launch versus</button>
      </div>
    `, (m, close) => {
      m.querySelector('#submit-new-vs')?.addEventListener('click', () => {
        const aId = m.querySelector('#vs-a-sel').value;
        const bId = m.querySelector('#vs-b-sel').value;
        if (aId === bId) { showToast('Pick two different titles'); return; }
        const id = 'vs-' + Date.now();
        ARENA_VERSUS.unshift({ id, aId, bId, aVotes: 1, bVotes: 1, end: 'in 3 days', comments: 0 });
        activeVersusId = id;
        close();
        rerender();
        showToast('Versus launched');
      });
    });
  });

  root.querySelectorAll('[data-open-thread]').forEach((el) => {
    el.addEventListener('click', () => {
      const tid = el.dataset.openThread;
      const cid = el.dataset.clubId;
      const club = store.getClub(cid);
      const th = [...(store.state.customThreads[cid] || []), ...club.threads].find((x) => x.id === tid);
      if (!th) return;
      const replies = store.state.threadReplies[tid] || [];
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
          <span class="chip ${th.cls}">${esc(th.tag)}</span>
          <button type="button" class="btn ghost sm" data-close-modal>Close</button>
        </div>
        <h3 class="h" style="font-size:20px;margin-bottom:8px">${esc(th.title)}</h3>
        <div class="muted" style="font-size:13px;margin-bottom:14px">by ${esc(th.user)} · ${esc(th.when)}</div>
        <p style="margin:0 0 18px;color:#DAD8E6;line-height:1.6">${esc(th.body || th.title)}</p>
        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px">
          ${replies.map((r) => `<div class="cc"><b>${esc(r.user)}</b><span style="flex:1">${esc(r.text)}</span></div>`).join('')}
        </div>
        <div style="display:flex;gap:8px">
          <input id="th-reply-in" class="in" placeholder="Write a reply...">
          <button type="button" class="btn mint" id="th-reply-send">Reply</button>
        </div>
      `, (m, close) => {
        m.querySelector('#th-reply-send')?.addEventListener('click', () => {
          const txt = m.querySelector('#th-reply-in')?.value.trim();
          if (!txt) return;
          store.update((s) => {
            s.threadReplies[tid] = s.threadReplies[tid] || [];
            s.threadReplies[tid].push({ user: s.user?.username || 'jail', text: txt });
          });
          close();
          showToast('Reply posted');
        });
      });
    });
  });

  root.querySelector('#create-club-btn')?.addEventListener('click', () => {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <h3 class="h" style="font-size:20px">Create a club</h3>
        <button type="button" class="btn ghost sm" data-close-modal>Close</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:12px">
        <input id="new-club-name" class="in" placeholder="Club name">
        <textarea id="new-club-about" class="field" rows="3" placeholder="What is this club about?"></textarea>
        <button type="button" class="btn mint" id="submit-new-club">Create club</button>
      </div>
    `, (m, close) => {
      m.querySelector('#submit-new-club')?.addEventListener('click', () => {
        const name = m.querySelector('#new-club-name')?.value.trim();
        const about = m.querySelector('#new-club-about')?.value.trim() || 'Community club on Kanon Light.';
        if (!name) { showToast('Enter a club name'); return; }
        const id = 'club-' + Date.now();
        CLUBS.push({
          id, name, ini: name.slice(0, 2).toUpperCase(), g: 'g2', members: '1', online: 1,
          category: 'Anime', owner: store.state.user?.username || 'jail', mods: [store.state.user?.username || 'jail'],
          about, rules: ['Tag spoilers.', 'Be kind.'], relatedTitles: ['vinland-saga'],
          pinned: { title: 'Welcome!', text: 'Introduce yourself below.' }, threads: []
        });
        store.update((s) => { s.joinedClubs.push(id); });
        close();
        location.hash = `#/kanongram/clubs/${id}`;
        showToast('Club created');
      });
    });
  });

  // Clubs bindings
  root.querySelectorAll('[data-club-tab]').forEach((b) => b.addEventListener('click', () => { clubInnerTab = b.dataset.clubTab; rerender(); }));
  root.querySelectorAll('[data-club-tag]').forEach((b) => b.addEventListener('click', () => { clubTag = b.dataset.clubTag; rerender(); }));
  root.querySelector('#club-post-btn')?.addEventListener('click', (e) => {
    const cid = e.currentTarget.dataset.clubId;
    const title = root.querySelector('#club-thread-in')?.value.trim();
    if (!title) { showToast('Write a discussion title'); return; }
    store.update((s) => {
      s.customThreads[cid] = s.customThreads[cid] || [];
      s.customThreads[cid].unshift({
        id: 'th-' + Date.now(),
        user: s.user?.username || 'jail',
        title,
        tag: clubTag,
        cls: clubTag === 'Spoilers' ? 't-warn' : clubTag === 'Theories' ? 't-th' : 't-ok',
        when: 'Just now',
        replies: 0,
        body: title
      });
    });
    showToast('Discussion posted');
  });

  // Chats bindings
  root.querySelector('#chat-search-in')?.addEventListener('input', (e) => { chatSearch = e.target.value; rerender(); });
  root.querySelectorAll('[data-select-chat]').forEach((b) => b.addEventListener('click', () => { activeChatId = b.dataset.selectChat; rerender(); }));

  const sendMsg = (cid) => {
    const inp = root.querySelector('#chat-msg-in');
    const txt = inp?.value.trim();
    if (!txt) return;
    store.update((s) => {
      s.chatMessages[cid] = s.chatMessages[cid] || [];
      s.chatMessages[cid].push({ from: 'me', text: txt });
    });
  };
  root.querySelector('#chat-send-btn')?.addEventListener('click', (e) => sendMsg(e.currentTarget.dataset.chatId));
  root.querySelector('#chat-msg-in')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendMsg(root.querySelector('#chat-send-btn')?.dataset.chatId);
  });

  root.querySelector('#share-title-chat-btn')?.addEventListener('click', (e) => {
    const cid = e.currentTarget.dataset.chatId;
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <h3 class="h" style="font-size:20px">Share a title</h3>
        <button type="button" class="btn ghost sm" data-close-modal>Close</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${TITLES.slice(0, 6).map((t) => `
          <button type="button" class="cc" data-pick-chat-title="${esc(t.id)}" style="width:100%;border:1px solid #2D2842;cursor:pointer;color:inherit;font:inherit">
            <span class="mini ${t.g}" style="width:34px;height:48px">${esc(t.ini)}</span>
            <span style="flex:1;text-align:left;font-weight:600">${esc(t.title)}</span>
            ${chipHtml(t.tier)}
          </button>
        `).join('')}
      </div>
    `, (m, close) => {
      m.querySelectorAll('[data-pick-chat-title]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tid = btn.dataset.pickChatTitle;
          store.update((s) => {
            s.chatMessages[cid] = s.chatMessages[cid] || [];
            s.chatMessages[cid].push({ from: 'me', titleId: tid, tier: store.getTitle(tid).tier });
          });
          close();
        });
      });
    });
  });

  root.querySelector('#mute-chat-btn')?.addEventListener('click', (e) => {
    const cid = e.currentTarget.dataset.chatId;
    store.update((s) => {
      const idx = s.mutedChats.indexOf(cid);
      if (idx >= 0) s.mutedChats.splice(idx, 1);
      else s.mutedChats.push(cid);
    });
  });
  root.querySelector('#block-user-btn')?.addEventListener('click', (e) => {
    const u = e.currentTarget.dataset.user;
    store.update((s) => {
      const idx = s.blockedUsers.indexOf(u);
      if (idx >= 0) s.blockedUsers.splice(idx, 1);
      else s.blockedUsers.push(u);
    });
  });
}
