import {
  MEDIA_TRAILERS,
  MEDIA_NEWS,
  MEDIA_PODCAST_SHOWS,
  MEDIA_PODCAST_EPISODES,
  MEDIA_RELEASES
} from '../data.js';
import { store, showToast } from '../store.js';
import { headerHtml, esc } from '../components.js';

let mnSearch = '';
let mnSource = 'all';
let mnFeedState = 'ready'; // 'ready' | 'loading' | 'error'
let newsCat = 'All';
let relType = 'All';
let relWindow = 'All';
let relCalMode = 'week'; // 'day' | 'week' | 'month'
let relSelectedDate = '2026-12-06';

let podPlaying = false;
let podSpeed = '1x';
let podVolume = 80;
let trailerPlaying = false;

function sourceBadgeHtml(sourceType) {
  const cls = sourceType === 'Kanon Light Editorial'
    ? 'mint-chip'
    : sourceType === 'Community Submitted'
      ? 't-solid'
      : 't-none';
  return `<span class="chip ${cls}" style="height:22px;font-size:11px">${esc(sourceType)}</span>`;
}

function subNavHtml(active) {
  const tabs = [
    ['overview', 'Overview', '#/media'],
    ['trailers', 'Trailers', '#/media/trailers'],
    ['news', 'Industry News', '#/media/news'],
    ['podcasts', 'Podcasts', '#/media/podcasts'],
    ['releases', 'Releases', '#/media/releases']
  ];
  return `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:24px">
      <nav class="sub" aria-label="Media & News">
        ${tabs.map(([k, lbl, href]) => `<a class="${active === k ? 'on' : ''}" href="${href}">${lbl}</a>`).join('')}
      </nav>
      <a class="btn ghost sm" href="#/contribute/media">+ Submit to Media &amp; News</a>
    </div>
  `;
}

export function renderMedia(sub = 'overview', param = null) {
  if (sub === 'trailers') return renderTrailersPage();
  if (sub === 'trailer' && param) return renderTrailerDetail(param);
  if (sub === 'news' && param) return renderNewsDetail(param);
  if (sub === 'news') return renderNewsPage();
  if (sub === 'podcasts') return renderPodcastsPage();
  if (sub === 'episode' && param) return renderEpisodeDetail(param);
  if (sub === 'releases') return renderReleasesPage();
  if (sub === 'release' && param) return renderReleaseDetail(param);
  return renderMediaLanding();
}

function renderMediaLanding() {
  const combined = [
    ...MEDIA_TRAILERS.map((t) => ({ kind: 'Trailer', id: t.id, href: `#/media/trailer/${t.id}`, title: t.title, desc: t.desc, date: t.date, ts: t.timestamp, sourceType: t.sourceType, meta: `${t.type} · ${t.duration}`, g: t.g, ini: t.ini })),
    ...MEDIA_NEWS.map((n) => ({ kind: 'Industry News', id: n.id, href: `#/media/news/${n.id}`, title: n.headline, desc: n.summary, date: n.date, ts: n.timestamp, sourceType: n.sourceType, meta: `${n.category} · ${n.readTime}`, g: n.g, ini: n.ini })),
    ...MEDIA_PODCAST_EPISODES.map((p) => ({ kind: 'Podcast', id: p.id, href: `#/media/episode/${p.id}`, title: p.title, desc: p.desc, date: p.date, ts: p.timestamp, sourceType: p.sourceType, meta: `${p.epNum} · ${p.duration}`, g: p.g, ini: p.ini })),
    ...MEDIA_RELEASES.map((r) => ({ kind: 'Release', id: r.id, href: `#/media/release/${r.id}`, title: r.title, desc: r.synopsis, date: r.dateLabel, ts: 1733480000000, sourceType: r.sourceType, meta: `${r.format} · ${r.unit}`, g: r.g, ini: r.ini }))
  ].sort((a, b) => b.ts - a.ts);

  const filtered = combined.filter((it) => {
    if (mnSource !== 'all' && it.sourceType !== mnSource) return false;
    if (mnSearch.trim() && !it.title.toLowerCase().includes(mnSearch.toLowerCase()) && !it.desc.toLowerCase().includes(mnSearch.toLowerCase())) return false;
    return true;
  });

  const featured = MEDIA_NEWS[0];

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;display:flex;flex-direction:column;gap:32px">
        ${subNavHtml('overview')}

        <section class="mn-hero">
          <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:center;justify-content:space-between">
            <div style="flex:1 1 460px;min-width:0">
              <div class="eyebrow">KANON LIGHT · PUBLICATION</div>
              <h1 class="h" style="font-size:44px;font-weight:800;margin-top:6px">MEDIA &amp; NEWS</h1>
              <p class="muted" style="margin:8px 0 0;font-size:16px;line-height:1.55;max-width:560px">Trailers, industry announcements, creator podcasts, and upcoming anime &amp; manga releases in one editorial hub.</p>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap">
              <a class="btn mint" href="#/contribute/media">Submit Media or Tip</a>
            </div>
          </div>
        </section>

        <!-- Featured Story -->
        <section class="panel" style="display:flex;flex-wrap:wrap;gap:24px;align-items:center">
          <div class="mn-thumb ${featured.g}" style="flex:1 1 280px;max-width:360px">
            <div class="h" style="font-size:34px;color:rgba(255,255,255,.88)">${esc(featured.ini)}</div>
          </div>
          <div style="flex:2 1 380px;min-width:0;display:flex;flex-direction:column;gap:12px">
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <span class="chip mint-chip">Featured Story</span>
              ${sourceBadgeHtml(featured.sourceType)}
              <span class="muted" style="font-size:12px">${esc(featured.date)} · ${esc(featured.readTime)}</span>
            </div>
            <h2 class="h" style="font-size:26px;line-height:1.2">${esc(featured.headline)}</h2>
            <p class="muted" style="margin:0;line-height:1.55">${esc(featured.summary)}</p>
            <div><a class="btn mint sm" href="#/media/news/${esc(featured.id)}">Read story →</a></div>
          </div>
        </section>

        <!-- 4 Category Navigation Cards -->
        <section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px">
          <a href="#/media/trailers" class="mn-cat-card"><span class="chip t-solid" style="align-self:flex-start">Trailers</span><div class="h" style="font-size:18px">Official PVs &amp; Teasers</div><div class="muted" style="font-size:13px">${MEDIA_TRAILERS.length} sample trailers</div></a>
          <a href="#/media/news" class="mn-cat-card"><span class="chip mint-chip" style="align-self:flex-start">Industry News</span><div class="h" style="font-size:18px">Announcements &amp; Press</div><div class="muted" style="font-size:13px">${MEDIA_NEWS.length} sample stories</div></a>
          <a href="#/media/podcasts" class="mn-cat-card"><span class="chip t-master" style="align-self:flex-start">Podcasts</span><div class="h" style="font-size:18px">Shows &amp; Originals</div><div class="muted" style="font-size:13px">${MEDIA_PODCAST_EPISODES.length} sample episodes</div></a>
          <a href="#/media/releases" class="mn-cat-card"><span class="chip t-goated" style="align-self:flex-start">Releases</span><div class="h" style="font-size:18px">Schedule &amp; Calendar</div><div class="muted" style="font-size:13px">${MEDIA_RELEASES.length} sample releases</div></a>
        </section>

        <!-- Latest Updates Feed + Search/Source/States -->
        <section>
          <div class="sec">
            <div><h2 class="h" style="font-size:24px">Latest Updates</h2><div class="muted" style="font-size:13px">Chronological feed across all four categories</div></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <input id="mn-search-in" class="in" placeholder="Filter updates..." value="${esc(mnSearch)}" style="width:200px;height:38px;font-size:13px">
              <select id="mn-source-sel" class="field" style="width:auto;min-height:38px;padding:6px 12px" aria-label="Filter by source">
                <option value="all" ${mnSource === 'all' ? 'selected' : ''}>All Sources</option>
                <option value="Kanon Light Editorial" ${mnSource === 'Kanon Light Editorial' ? 'selected' : ''}>Kanon Light Editorial</option>
                <option value="External Source" ${mnSource === 'External Source' ? 'selected' : ''}>External Source</option>
                <option value="Community Submitted" ${mnSource === 'Community Submitted' ? 'selected' : ''}>Community Submitted</option>
              </select>
              <button type="button" class="fil ${mnFeedState === 'loading' ? 'on' : ''}" data-mn-state="loading">Test Loading</button>
              <button type="button" class="fil ${mnFeedState === 'error' ? 'on' : ''}" data-mn-state="error">Test Error</button>
            </div>
          </div>

          ${mnFeedState === 'loading' ? `
            <div class="panel" style="text-align:center;padding:40px">
              <div class="h" style="font-size:18px">Loading latest Media &amp; News...</div>
              <div class="muted" style="font-size:13px;margin-top:6px">Simulated loading state.</div>
              <button type="button" class="btn ghost sm" data-mn-state="ready" style="margin-top:14px">Restore feed</button>
            </div>
          ` : mnFeedState === 'error' ? `
            <div class="panel" style="text-align:center;padding:40px;border-color:rgba(240,116,120,.45)">
              <div class="h" style="font-size:18px;color:#F07478">Unable to refresh feed (Simulated Error)</div>
              <div class="muted" style="font-size:13px;margin-top:6px">External feed source temporarily unavailable.</div>
              <button type="button" class="btn mint sm" data-mn-state="ready" style="margin-top:14px">Retry</button>
            </div>
          ` : filtered.length ? `
            <div style="display:flex;flex-direction:column;gap:12px">
              ${filtered.map((it) => `
                <a href="${esc(it.href)}" class="panel" style="padding:18px;display:flex;flex-wrap:wrap;gap:16px;align-items:center">
                  <div class="mini ${it.g}" style="width:68px;height:48px;font-size:16px">${esc(it.ini)}</div>
                  <div style="flex:1 1 280px;min-width:0">
                    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:4px">
                      <span class="chip t-none" style="height:22px;font-size:11px">${esc(it.kind)}</span>
                      ${sourceBadgeHtml(it.sourceType)}
                      <span class="muted" style="font-size:12px">${esc(it.date)}</span>
                    </div>
                    <div style="font-weight:700;font-size:16px">${esc(it.title)}</div>
                    <div class="muted" style="font-size:13px;margin-top:4px">${esc(it.desc)}</div>
                  </div>
                  <span class="btn ghost sm">Open →</span>
                </a>
              `).join('')}
            </div>
          ` : `
            <div class="panel" style="text-align:center;padding:36px">
              <div class="h" style="font-size:18px">No updates match your search</div>
              <div class="muted" style="font-size:13px;margin-top:6px">Try clearing your filter or submit a new tip in Contribution Center.</div>
            </div>
          `}
        </section>
      </main>
    </div>
  `;
}

function renderTrailersPage() {
  const featured = MEDIA_TRAILERS[0];
  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('trailers')}
        <div style="margin-bottom:24px">
          <div class="eyebrow">ANIME TRAILERS &amp; PVs</div>
          <h1 class="h" style="font-size:36px;font-weight:800;margin-top:6px">Trailers</h1>
        </div>

        <section class="panel" style="margin-bottom:28px;display:flex;flex-wrap:wrap;gap:24px;align-items:center">
          <a href="#/media/trailer/${esc(featured.id)}" class="mn-thumb ${featured.g}" style="flex:1 1 300px;max-width:420px">
            <div class="mn-play-pill"><svg width="20" height="20" viewBox="0 0 24 24" fill="#2EF2A8"><path d="M8 5l11 7-11 7z"></path></svg></div>
            <span class="mn-dur">${esc(featured.duration)}</span>
          </a>
          <div style="flex:1 1 360px;display:flex;flex-direction:column;gap:12px">
            <div style="display:flex;gap:8px;flex-wrap:wrap"><span class="chip mint-chip">Featured Trailer</span>${sourceBadgeHtml(featured.sourceType)}</div>
            <h2 class="h" style="font-size:24px">${esc(featured.title)}</h2>
            <p class="muted" style="margin:0;line-height:1.55">${esc(featured.desc)}</p>
            <div style="display:flex;gap:10px;flex-wrap:wrap">
              <a class="btn mint sm" href="#/media/trailer/${esc(featured.id)}">Watch Trailer</a>
              <a class="btn ghost sm" href="#/title/${esc(featured.relatedTitleId)}">View Related Anime</a>
            </div>
          </div>
        </section>

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:18px">
          ${MEDIA_TRAILERS.map((t) => `
            <div class="panel" style="padding:16px;display:flex;flex-direction:column;gap:10px">
              <a href="#/media/trailer/${esc(t.id)}" class="mn-thumb ${t.g}">
                <div class="mn-play-pill"><svg width="18" height="18" viewBox="0 0 24 24" fill="#2EF2A8"><path d="M8 5l11 7-11 7z"></path></svg></div>
                <span class="mn-dur">${esc(t.duration)}</span>
              </a>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <span class="chip t-none" style="height:22px;font-size:11px">${esc(t.type)}</span>
                ${t.official ? `<span class="chip mint-chip" style="height:22px;font-size:11px">Official</span>` : ''}
                ${sourceBadgeHtml(t.sourceType)}
              </div>
              <a href="#/media/trailer/${esc(t.id)}" style="font-weight:700;font-size:16px;line-height:1.3">${esc(t.title)}</a>
              <div class="muted" style="font-size:12px">${esc(t.studio)} · ${esc(t.platform)} · ${esc(t.date)}</div>
              <div style="display:flex;gap:8px;margin-top:auto">
                <a class="btn ghost sm" href="#/media/trailer/${esc(t.id)}" style="flex:1">Watch</a>
                <button type="button" class="btn ghost sm" data-mn-bookmark="${esc(t.id)}">${store.state.mediaBookmarks.includes(t.id) ? 'Saved' : 'Save'}</button>
              </div>
            </div>
          `).join('')}
        </div>
      </main>
    </div>
  `;
}

function renderTrailerDetail(id) {
  const t = MEDIA_TRAILERS.find((x) => x.id === id) || MEDIA_TRAILERS[0];
  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:980px">
        ${subNavHtml('trailers')}
        <div style="margin-bottom:14px"><a href="#/media/trailers" class="muted" style="font-size:14px;font-weight:600">← Back to Trailers</a></div>

        <div class="video-player-mock" style="margin-bottom:20px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="chip mint-chip">${esc(t.platform)} · ${t.embeddable ? 'Embed Placeholder' : 'External Source Only'}</span>
            <span class="muted" style="font-size:12px">${esc(t.duration)}</span>
          </div>
          <div style="text-align:center">
            ${t.embeddable
              ? `<button type="button" class="btn mint lg" id="mn-tr-play">${trailerPlaying ? 'Pause Trailer' : 'Play Trailer (Mock)'}</button>`
              : `<div class="muted" style="font-size:14px;margin-bottom:10px">This external platform does not permit direct embedding.</div><button type="button" class="btn ghost" onclick="alert('Opens external official trailer link.')">Open on ${esc(t.platform)} ↗</button>`}
          </div>
          <div class="bar"><i style="width:${trailerPlaying ? '48%' : '0%'};background:#2EF2A8"></i></div>
        </div>

        <div class="panel">
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <span class="chip t-none">${esc(t.type)}</span>
            ${sourceBadgeHtml(t.sourceType)}
          </div>
          <h1 class="h" style="font-size:28px">${esc(t.title)}</h1>
          <p class="muted" style="margin:8px 0 16px;line-height:1.6">${esc(t.desc)}</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <a class="btn mint sm" href="#/title/${esc(t.relatedTitleId)}">View ${esc(t.relatedName)}</a>
            <button type="button" class="btn ghost sm" data-mn-bookmark="${esc(t.id)}">${store.state.mediaBookmarks.includes(t.id) ? 'Saved' : 'Save to Collection'}</button>
            <button type="button" class="btn ghost sm" onclick="alert('Reported for review.')">Report</button>
          </div>
        </div>
      </main>
    </div>
  `;
}

function renderNewsPage() {
  const cats = ['All', 'Anime Industry', 'Manga Industry', 'Studios & Creators', 'Events & Announcements'];
  const list = newsCat === 'All' ? MEDIA_NEWS : MEDIA_NEWS.filter((n) => n.category === newsCat);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('news')}
        <div style="margin-bottom:20px">
          <div class="eyebrow">EDITORIAL &amp; EXTERNAL PRESS</div>
          <h1 class="h" style="font-size:36px;font-weight:800;margin-top:6px">Industry News</h1>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:22px">
          ${cats.map((c) => `<button type="button" class="fil ${newsCat === c ? 'on' : ''}" data-news-cat="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>

        <div style="display:flex;flex-direction:column;gap:14px">
          ${list.map((n) => `
            <a href="#/media/news/${esc(n.id)}" class="panel" style="padding:20px;display:flex;flex-wrap:wrap;gap:18px;align-items:center">
              <div class="mini ${n.g}" style="width:84px;height:64px;font-size:18px">${esc(n.ini)}</div>
              <div style="flex:1 1 320px;min-width:0">
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px">
                  <span class="chip t-none" style="height:22px;font-size:11px">${esc(n.category)}</span>
                  ${sourceBadgeHtml(n.sourceType)}
                  ${n.isExternal ? `<span class="chip t-warn" style="height:22px;font-size:11px">External Link</span>` : ''}
                </div>
                <div style="font-weight:700;font-size:18px;line-height:1.3">${esc(n.headline)}</div>
                <div class="muted" style="font-size:13px;margin-top:4px">${esc(n.summary)}</div>
                <div class="muted" style="font-size:12px;margin-top:6px">Source: ${esc(n.sourceName)} · ${esc(n.date)} · ${esc(n.readTime)}</div>
              </div>
            </a>
          `).join('')}
        </div>
      </main>
    </div>
  `;
}

function renderNewsDetail(id) {
  const n = MEDIA_NEWS.find((x) => x.id === id) || MEDIA_NEWS[0];
  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:860px">
        ${subNavHtml('news')}
        <div style="margin-bottom:16px"><a href="#/media/news" class="muted" style="font-size:14px;font-weight:600">← Back to Industry News</a></div>
        <article class="panel" style="padding:28px">
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
            <span class="chip t-none">${esc(n.category)}</span>
            ${sourceBadgeHtml(n.sourceType)}
          </div>
          <h1 class="h" style="font-size:32px;line-height:1.18">${esc(n.headline)}</h1>
          <div class="muted" style="font-size:13px;margin:10px 0 20px">Source: <b>${esc(n.sourceName)}</b> · By ${esc(n.author)} · ${esc(n.date)}</div>
          <p style="white-space:pre-line;font-size:16px;line-height:1.75;color:#DAD8E6;margin:0 0 22px">${esc(n.body)}</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            ${n.isExternal ? `<button type="button" class="btn mint sm" onclick="alert('Opens external article: ${esc(n.externalUrl)}')">Read Full External Article ↗</button>` : ''}
            <a class="btn ghost sm" href="#/title/${esc(n.relatedTitleId)}">Related Title</a>
            <button type="button" class="btn ghost sm" data-mn-bookmark="${esc(n.id)}">${store.state.mediaBookmarks.includes(n.id) ? 'Bookmarked' : 'Bookmark'}</button>
            <button type="button" class="btn ghost sm" data-share-text="${esc(n.headline)}">Share</button>
          </div>
        </article>
      </main>
    </div>
  `;
}

function renderPodcastsPage() {
  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('podcasts')}
        <div style="margin-bottom:24px">
          <div class="eyebrow">AUDIO &amp; VIDEO DISCUSSIONS</div>
          <h1 class="h" style="font-size:36px;font-weight:800;margin-top:6px">Podcasts</h1>
        </div>

        <section style="margin-bottom:32px">
          <h2 class="h" style="font-size:20px;margin-bottom:14px">Shows &amp; Kanon Light Originals (Sample)</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px">
            ${MEDIA_PODCAST_SHOWS.map((sh) => {
              const followed = store.state.mediaFollowedShows.includes(sh.id);
              return `
                <div class="panel" style="display:flex;flex-direction:column;gap:10px;${sh.isOriginal ? 'border-color:rgba(46,242,168,.45)' : ''}">
                  <div style="display:flex;gap:12px;align-items:center">
                    <div class="mini ${sh.g}" style="width:52px;height:52px;border-radius:12px">${esc(sh.ini)}</div>
                    <div style="flex:1;min-width:0">
                      <div style="font-weight:700;font-size:15px">${esc(sh.title)}</div>
                      <div class="muted" style="font-size:12px">Host: ${esc(sh.host)} · ${sh.episodeCount} eps</div>
                    </div>
                  </div>
                  <p class="muted" style="margin:0;font-size:13px;line-height:1.45">${esc(sh.desc)}</p>
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto">
                    <span class="chip ${sh.isOriginal ? 'mint-chip' : 't-none'}" style="height:22px;font-size:11px">${esc(sh.platform)}</span>
                    <button type="button" class="btn ${followed ? 'on' : 'ghost'} sm" data-follow-show="${esc(sh.id)}">${followed ? 'Following' : 'Follow'}</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </section>

        <section>
          <h2 class="h" style="font-size:20px;margin-bottom:14px">Latest Episodes</h2>
          <div style="display:flex;flex-direction:column;gap:12px">
            ${MEDIA_PODCAST_EPISODES.map((ep) => `
              <a href="#/media/episode/${esc(ep.id)}" class="panel" style="padding:18px;display:flex;flex-wrap:wrap;gap:16px;align-items:center">
                <div class="mini ${ep.g}" style="width:56px;height:56px;border-radius:12px">${esc(ep.ini)}</div>
                <div style="flex:1 1 280px;min-width:0">
                  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:4px">
                    <span class="chip t-master" style="height:22px;font-size:11px">${esc(ep.mediaFormat)}</span>
                    ${sourceBadgeHtml(ep.sourceType)}
                    <span class="muted" style="font-size:12px">${esc(ep.epNum)} · ${esc(ep.duration)}</span>
                  </div>
                  <div style="font-weight:700;font-size:16px">${esc(ep.title)}</div>
                  <div class="muted" style="font-size:13px;margin-top:2px">${esc(ep.showName)} · ${esc(ep.date)}</div>
                </div>
                <span class="btn mint sm">Listen</span>
              </a>
            `).join('')}
          </div>
        </section>
      </main>
    </div>
  `;
}

function renderEpisodeDetail(id) {
  const ep = MEDIA_PODCAST_EPISODES.find((x) => x.id === id) || MEDIA_PODCAST_EPISODES[0];
  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:860px">
        ${subNavHtml('podcasts')}
        <div style="margin-bottom:14px"><a href="#/media/podcasts" class="muted" style="font-size:14px;font-weight:600">← Back to Podcasts</a></div>

        <div class="mn-podcast-player" style="margin-bottom:20px">
          <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
            <div class="mini ${ep.g}" style="width:68px;height:68px;border-radius:14px;font-size:20px">${esc(ep.ini)}</div>
            <div style="flex:1;min-width:220px">
              <div class="eyebrow">${esc(ep.showName)} · ${esc(ep.epNum)}</div>
              <h1 class="h" style="font-size:24px;margin-top:4px">${esc(ep.title)}</h1>
            </div>
          </div>
          <div class="bar"><i style="width:${podPlaying ? '35%' : '12%'};background:#2EF2A8"></i></div>
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
            <button type="button" class="btn mint sm" id="mn-pod-play">${podPlaying ? 'Pause' : 'Play (Prototype)'}</button>
            <span class="muted" style="font-size:13px">${podPlaying ? '08:14' : '00:00'} / ${esc(ep.duration)}</span>
            <button type="button" class="btn ghost sm" id="mn-pod-speed">Speed: ${podSpeed}</button>
            <label style="display:flex;align-items:center;gap:6px;font-size:12px" class="muted">Vol <input id="mn-pod-vol" type="range" min="0" max="100" value="${podVolume}" style="width:80px;accent-color:#2EF2A8"></label>
            <button type="button" class="btn ghost sm" data-mn-bookmark="${esc(ep.id)}">${store.state.mediaBookmarks.includes(ep.id) ? 'Saved' : 'Save'}</button>
          </div>
        </div>

        <div class="panel">
          <h2 class="h" style="font-size:18px;margin-bottom:8px">About this episode</h2>
          <p class="muted" style="margin:0;line-height:1.6">${esc(ep.desc)}</p>
        </div>
      </main>
    </div>
  `;
}

function renderReleasesPage() {
  const dates = ['All', '2026-12-06', '2026-12-07', '2026-12-09', '2026-12-18', '2026-12-02'];
  const filtered = MEDIA_RELEASES.filter((r) => {
    if (relType !== 'All' && r.format !== relType) return false;
    if (relWindow !== 'All' && r.window !== relWindow) return false;
    if (relCalMode === 'day' && relSelectedDate !== 'All' && r.date !== relSelectedDate) return false;
    return true;
  });

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('releases')}
        <div style="margin-bottom:20px">
          <div class="eyebrow">SAMPLE SCHEDULE</div>
          <h1 class="h" style="font-size:36px;font-weight:800;margin-top:6px">Releases &amp; Calendar</h1>
        </div>

        <div class="panel" style="margin-bottom:22px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px">
            <div style="display:flex;gap:6px">
              ${[['day', 'By Date'], ['week', 'This Week'], ['month', 'Month View']].map(([k, lbl]) => `
                <button type="button" class="fil ${relCalMode === k ? 'on' : ''}" data-cal-mode="${k}">${lbl}</button>
              `).join('')}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <select id="mn-rel-type" class="field" style="width:auto;min-height:36px;padding:6px 12px" aria-label="Filter by format">
                ${['All', 'Anime', 'Manga', 'Manhwa', 'Light Novel'].map((t) => `<option ${relType === t ? 'selected' : ''}>${t}</option>`).join('')}
              </select>
              <select id="mn-rel-win" class="field" style="width:auto;min-height:36px;padding:6px 12px" aria-label="Filter by window">
                ${['All', 'Today', 'This Week', 'Upcoming', 'Recently Released'].map((w) => `<option ${relWindow === w ? 'selected' : ''}>${w}</option>`).join('')}
              </select>
            </div>
          </div>

          <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px">
            ${dates.map((d) => `
              <button type="button" class="mn-cal-day ${relSelectedDate === d ? 'on' : ''}" data-cal-date="${d}">
                <div style="font-weight:700;font-size:13px">${d === 'All' ? 'All Dates' : d.slice(5)}</div>
              </button>
            `).join('')}
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:12px">
          ${filtered.length ? filtered.map((r) => `
            <a href="#/media/release/${esc(r.id)}" class="panel" style="padding:18px;display:flex;flex-wrap:wrap;gap:16px;align-items:center">
              <div class="mini ${r.g}" style="width:48px;height:66px">${esc(r.ini)}</div>
              <div style="flex:1 1 260px;min-width:0">
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:4px">
                  <span class="chip t-none" style="height:22px;font-size:11px">${esc(r.format)}</span>
                  <span class="chip mint-chip" style="height:22px;font-size:11px">${esc(r.status)}</span>
                  ${sourceBadgeHtml(r.sourceType)}
                </div>
                <div style="font-weight:700;font-size:16px">${esc(r.title)}</div>
                <div class="muted" style="font-size:13px;margin-top:2px">${esc(r.dateLabel)} · ${esc(r.unit)} · ${esc(r.publisher)}</div>
              </div>
              <span class="btn ghost sm">Details</span>
            </a>
          `).join('') : `<div class="panel muted" style="text-align:center;padding:36px">No sample releases scheduled for that filter.</div>`}
        </div>
      </main>
    </div>
  `;
}

function renderReleaseDetail(id) {
  const r = MEDIA_RELEASES.find((x) => x.id === id) || MEDIA_RELEASES[0];
  const alerted = store.state.mediaReleaseAlerts.includes(r.id);
  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:860px">
        ${subNavHtml('releases')}
        <div style="margin-bottom:14px"><a href="#/media/releases" class="muted" style="font-size:14px;font-weight:600">← Back to Releases</a></div>
        <div class="panel" style="padding:28px">
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <span class="chip t-none">${esc(r.format)}</span>
            <span class="chip mint-chip">${esc(r.status)}</span>
            ${sourceBadgeHtml(r.sourceType)}
          </div>
          <h1 class="h" style="font-size:30px">${esc(r.title)}</h1>
          <p class="muted" style="margin:10px 0 18px;line-height:1.6">${esc(r.synopsis)}</p>
          <div class="fact"><span class="muted">Release date</span><span>${esc(r.dateLabel)}</span></div>
          <div class="fact"><span class="muted">Unit</span><span>${esc(r.unit)}</span></div>
          <div class="fact"><span class="muted">Publisher / Studio</span><span>${esc(r.publisher)}</span></div>
          <div class="fact"><span class="muted">Region / Language</span><span>${esc(r.region)}</span></div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">
            <a class="btn mint sm" href="#/title/${esc(r.relatedTitleId)}">Open Related Title</a>
            <button type="button" class="btn ${alerted ? 'on' : 'ghost'} sm" id="mn-rel-alert" data-rel-id="${esc(r.id)}">${alerted ? 'Reminder Set' : 'Notify Me (Mock)'}</button>
          </div>
        </div>
      </main>
    </div>
  `;
}

export function bindMedia(root, rerender) {
  root.querySelector('#mn-search-in')?.addEventListener('input', (e) => { mnSearch = e.target.value; rerender(); });
  root.querySelector('#mn-source-sel')?.addEventListener('change', (e) => { mnSource = e.target.value; rerender(); });
  root.querySelectorAll('[data-mn-state]').forEach((b) => b.addEventListener('click', () => { mnFeedState = b.dataset.mnState; rerender(); }));
  root.querySelectorAll('[data-news-cat]').forEach((b) => b.addEventListener('click', () => { newsCat = b.dataset.newsCat; rerender(); }));

  root.querySelectorAll('[data-mn-bookmark]').forEach((b) => {
    b.addEventListener('click', (e) => {
      e.preventDefault();
      const id = b.dataset.mnBookmark;
      store.update((s) => {
        const idx = s.mediaBookmarks.indexOf(id);
        if (idx >= 0) { s.mediaBookmarks.splice(idx, 1); showToast('Removed bookmark'); }
        else { s.mediaBookmarks.push(id); showToast('Saved'); }
      });
    });
  });

  root.querySelectorAll('[data-follow-show]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.followShow;
      store.update((s) => {
        const idx = s.mediaFollowedShows.indexOf(id);
        if (idx >= 0) { s.mediaFollowedShows.splice(idx, 1); showToast('Unfollowed show'); }
        else { s.mediaFollowedShows.push(id); showToast('Following show'); }
      });
    });
  });

  root.querySelector('#mn-tr-play')?.addEventListener('click', () => { trailerPlaying = !trailerPlaying; rerender(); });
  root.querySelector('#mn-pod-play')?.addEventListener('click', () => { podPlaying = !podPlaying; rerender(); });
  root.querySelector('#mn-pod-speed')?.addEventListener('click', () => {
    const speeds = ['1x', '1.25x', '1.5x', '2x'];
    podSpeed = speeds[(speeds.indexOf(podSpeed) + 1) % speeds.length];
    rerender();
  });
  root.querySelector('#mn-pod-vol')?.addEventListener('input', (e) => { podVolume = Number(e.target.value); });

  root.querySelectorAll('[data-cal-mode]').forEach((b) => b.addEventListener('click', () => { relCalMode = b.dataset.calMode; rerender(); }));
  root.querySelectorAll('[data-cal-date]').forEach((b) => b.addEventListener('click', () => {
    relSelectedDate = b.dataset.calDate;
    relCalMode = relSelectedDate === 'All' ? 'week' : 'day';
    rerender();
  }));
  root.querySelector('#mn-rel-type')?.addEventListener('change', (e) => { relType = e.target.value; rerender(); });
  root.querySelector('#mn-rel-win')?.addEventListener('change', (e) => { relWindow = e.target.value; rerender(); });

  root.querySelector('#mn-rel-alert')?.addEventListener('click', (e) => {
    const id = e.currentTarget.dataset.relId;
    store.update((s) => {
      const idx = s.mediaReleaseAlerts.indexOf(id);
      if (idx >= 0) { s.mediaReleaseAlerts.splice(idx, 1); showToast('Reminder removed'); }
      else { s.mediaReleaseAlerts.push(id); showToast('Release reminder set (Mock)'); }
    });
  });
}
