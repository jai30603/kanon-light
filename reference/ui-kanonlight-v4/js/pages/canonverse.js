import { ICONS } from '../icons.js';
import { store, showToast, openModal } from '../store.js';
import { headerHtml, esc } from '../components.js';

let cnvFormat = 'All';
let cnvOrigin = 'All'; // 'All' | 'Original Creation' | 'Fan Creation'
let comicMode = 'page'; // 'page' | 'scroll'
let comicPageIdx = 0;
let novelSize = 'm'; // 's' | 'm' | 'l'
let novelWidth = 'narrow'; // 'narrow' | 'wide'
let novelTheme = 'dark'; // 'dark' | 'sepia'
let videoPlaying = false;
let creatorTab = 'all';

function workCardHtml(w, { compact = false } = {}) {
  const isAnim = w.category === 'animated';
  const count = isAnim
    ? (w.seasons?.reduce((acc, s) => acc + s.episodes.length, 0) || 0)
    : (w.chapters?.filter((c) => c.status === 'Published').length || 0);
  const unitCount = isAnim
    ? `${count} ${count === 1 ? 'episode' : 'episodes'}`
    : `${count} ${count === 1 ? 'chapter' : 'chapters'}`;

  return `
    <a href="#/canonverse/work/${esc(w.id)}" class="${compact ? 'card' : 'item'}" style="${compact ? 'width:184px' : ''}">
      <div class="poster ${w.g}" style="${isAnim ? 'aspect-ratio:16/10' : ''}">
        <span class="type">${esc(w.format)}</span>
        <div class="ini" style="${isAnim ? 'top:28%;font-size:34px' : ''}">${esc(w.ini)}</div>
        <div class="scrim"></div>
        <span class="chip v ${w.creationType === 'Original Creation' ? 'mint-chip' : 't-master'}" style="font-size:11px;height:22px">${w.creationType === 'Original Creation' ? 'Original' : 'Fan'}</span>
      </div>
      <div style="margin-top:10px;font-weight:700;font-size:15px;line-height:1.3">${esc(w.title)}</div>
      <div class="muted" style="font-size:12px;margin-top:3px">by ${esc(w.creator)} · ${unitCount}</div>
    </a>
  `;
}

export function renderCanonverse(sub = 'discover', param = null, extra = null) {
  if (sub === 'work' && param) return renderWorkDetail(param);
  if (sub === 'read' && param) return renderComicReader(param, extra);
  if (sub === 'novel' && param) return renderNovelReader(param, extra);
  if (sub === 'watch' && param) return renderEpisodeViewer(param, extra);
  if (sub === 'creator' && param) return renderCreatorProfile(param);
  return renderDiscover();
}

function renderDiscover() {
  const published = store.getPublishedWorks();
  const formats = ['All', 'Manga & Comics', 'Manhwa', 'Manhua', 'Novels', 'Light Novels', 'Web Novels', 'Animated Series'];

  const matchesFormat = (w) => {
    if (cnvFormat === 'All') return true;
    if (cnvFormat === 'Manga & Comics') return ['Manga', 'Comic', 'Graphic Novel'].includes(w.format);
    if (cnvFormat === 'Novels') return w.format === 'Novel';
    if (cnvFormat === 'Light Novels') return w.format === 'Light Novel';
    if (cnvFormat === 'Web Novels') return w.format === 'Web Novel';
    return w.format === cnvFormat;
  };

  const filtered = published.filter((w) => {
    if (!matchesFormat(w)) return false;
    if (cnvOrigin !== 'All' && w.creationType !== cnvOrigin) return false;
    return true;
  });

  const featured = published.filter((w) => w.featured);
  const trending = [...published].sort((a, b) => (b.reads || 0) - (a.reads || 0));
  const editorsPicks = published.filter((w) => w.editorsPick);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;display:flex;flex-direction:column;gap:36px">
        <!-- Hero -->
        <section class="cnv-hero">
          <div style="display:flex;flex-wrap:wrap;gap:28px;align-items:center;justify-content:space-between">
            <div style="flex:1 1 460px;min-width:0;display:flex;flex-direction:column;gap:14px">
              <div class="eyebrow">KANON LIGHT · CREATOR PUBLISHING</div>
              <h1 class="h" style="font-size:clamp(32px,5vw,52px);font-weight:800;line-height:1.04">CANONVERSE</h1>
              <div style="font-size:18px;font-weight:600;color:#DAD8E6">Every imagination deserves a universe.</div>
              <p class="muted" style="margin:0;font-size:16px;line-height:1.55;max-width:540px">Discover original stories, explore new worlds, and experience creations brought to life by the Kanon Light community.</p>
              <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px">
                <a class="btn mint" href="#cnv-browse">Explore Stories</a>
                <a class="btn ghost" href="#/studio">Become a Creator</a>
              </div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:14px;flex:1 1 320px;max-width:100%;justify-content:center">
              ${featured.slice(0, 2).map((w) => workCardHtml(w, { compact: true })).join('')}
            </div>
          </div>
        </section>

        <!-- Format & Creation Type Navigation -->
        <section id="cnv-browse" style="display:flex;flex-direction:column;gap:14px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
            <div style="display:flex;gap:6px;flex-wrap:wrap" role="tablist" aria-label="Content formats">
              ${formats.map((f) => `<button type="button" class="tabf ${cnvFormat === f ? 'on' : ''}" data-cnv-fmt="${esc(f)}">${esc(f)}</button>`).join('')}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap" role="group" aria-label="Creation type">
              ${['All', 'Original Creation', 'Fan Creation'].map((o) => `<button type="button" class="fil ${cnvOrigin === o ? 'on' : ''}" data-cnv-orig="${esc(o)}">${o === 'All' ? 'All Creations' : o + 's'}</button>`).join('')}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:22px">
            ${filtered.length ? filtered.map((w) => workCardHtml(w)).join('') : `<div class="panel muted" style="grid-column:1/-1;text-align:center">No published works match this filter yet.</div>`}
          </div>
        </section>

        <!-- Trending Carousel -->
        <section>
          <div class="sec">
            <div><h2 class="h" style="font-size:24px">Trending This Week</h2><div class="muted" style="font-size:13px">Most read and watched community works</div></div>
          </div>
          <div class="row-scroll">
            ${trending.map((w) => workCardHtml(w, { compact: true })).join('')}
          </div>
        </section>

        <!-- Editor's Picks -->
        <section>
          <div class="sec">
            <div><h2 class="h" style="font-size:24px">Editor's Picks &amp; Hidden Gems</h2><div class="muted" style="font-size:13px">Curated spotlights from Canonverse</div></div>
            <a href="#/studio" class="muted" style="font-size:13px;font-weight:600">Publish in Kanon Studio →</a>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:18px">
            ${editorsPicks.map((w) => `
              <a href="#/canonverse/work/${esc(w.id)}" class="panel col" style="display:flex;gap:16px;align-items:center">
                <div class="mini ${w.g}" style="width:64px;height:90px;font-size:20px">${esc(w.ini)}</div>
                <div style="flex:1;min-width:0">
                  <div style="display:flex;gap:6px;margin-bottom:6px"><span class="chip t-none" style="height:22px;font-size:11px">${esc(w.format)}</span><span class="chip mint-chip" style="height:22px;font-size:11px">${esc(w.creationType)}</span></div>
                  <div style="font-weight:700;font-size:16px">${esc(w.title)}</div>
                  <div class="muted" style="font-size:12px;margin-top:4px">by @${esc(w.creator)} · ${(w.reads || 0).toLocaleString('en-US')} reads</div>
                </div>
              </a>
            `).join('')}
          </div>
        </section>
      </main>
    </div>
  `;
}

function renderWorkDetail(workId) {
  const w = store.getWork(workId);
  if (!w) {
    return `<div style="min-height:100vh;background:#0B0A12">${headerHtml('explore')}<main class="wrap" style="padding-top:48px"><a class="btn mint" href="#/canonverse">Back to Canonverse</a></main></div>`;
  }

  const bookmarked = store.state.canonverseBookmarks.includes(w.id);
  const followingCreator = store.state.canonverseFollowedCreators.includes(w.creator);
  const pubChapters = (w.chapters || []).filter((c) => c.status === 'Published');
  const firstActionHref = w.category === 'animated'
    ? `#/canonverse/watch/${esc(w.id)}/${esc(w.seasons?.[0]?.episodes?.[0]?.id || 'ep-1')}`
    : w.category === 'novel'
      ? `#/canonverse/novel/${esc(w.id)}/${esc(pubChapters[0]?.id || 'nch-1')}`
      : `#/canonverse/read/${esc(w.id)}/${esc(pubChapters[0]?.id || 'ch-1')}`;
  const firstActionLabel = w.category === 'animated' ? 'Watch Episode 1' : w.category === 'novel' ? 'Read Now' : 'Start Reading';

  const related = store.getPublishedWorks().filter((x) => x.id !== w.id).slice(0, 4);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        <div style="margin-bottom:18px"><a href="#/canonverse" class="muted" style="font-size:14px;font-weight:600">← Back to Canonverse</a></div>

        <section class="cnv-hero" style="margin-bottom:28px">
          <div style="display:flex;flex-wrap:wrap;gap:32px;align-items:flex-end">
            <div class="poster ${w.g}" style="width:210px;flex:none">
              <span class="type">${esc(w.format)}</span>
              <div class="ini" style="font-size:52px">${esc(w.ini)}</div>
              <div class="scrim"></div>
            </div>
            <div style="flex:1 1 460px;min-width:0;display:flex;flex-direction:column;gap:14px">
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
                <span class="chip ${w.creationType === 'Original Creation' ? 'mint-chip' : 't-master'}">${esc(w.creationType)}</span>
                ${w.sourceUniverse ? `<span class="chip t-none">Universe: ${esc(w.sourceUniverse)}</span>` : ''}
                <span class="chip t-none">${esc(w.pubStatus)} · ${esc(w.language)}</span>
              </div>
              <h1 class="h" style="font-size:42px;font-weight:800;line-height:1.08">${esc(w.title)}</h1>
              <div class="muted" style="font-size:15px">${esc(w.tagline)}</div>
              <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
                <a href="#/canonverse/creator/${esc(w.creator)}" style="display:inline-flex;align-items:center;gap:8px;font-weight:600">
                  <span class="av" style="width:32px;height:32px;font-size:12px">${esc(w.creator.charAt(0).toUpperCase())}</span>
                  <span>@${esc(w.creator)}</span>
                </a>
                <button type="button" class="btn ${followingCreator ? 'on' : 'ghost'} sm" data-follow-creator="${esc(w.creator)}">${followingCreator ? 'Following Creator' : 'Follow Creator'}</button>
              </div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px">
                <a class="btn mint" href="${firstActionHref}">${firstActionLabel}</a>
                <button type="button" class="btn ${bookmarked ? 'on' : 'ghost'}" data-cnv-bookmark="${esc(w.id)}">${bookmarked ? 'Bookmarked' : 'Bookmark'}</button>
                <button type="button" class="btn ghost" data-share-text="${esc(w.title)}">Share</button>
              </div>
            </div>
          </div>
        </section>

        <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start">
          <section style="flex:2 1 560px;min-width:0;display:flex;flex-direction:column;gap:22px">
            <div class="panel">
              <h2 class="h" style="font-size:20px;margin-bottom:10px">Synopsis</h2>
              <p style="margin:0;color:#DAD8E6;line-height:1.65">${esc(w.synopsis)}</p>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
                ${(w.genres || []).map((g) => `<span class="chip t-none">${esc(g)}</span>`).join('')}
              </div>
            </div>

            <!-- Format-specific content list -->
            ${w.category === 'animated' ? `
              <div class="panel">
                <h2 class="h" style="font-size:20px;margin-bottom:14px">Seasons &amp; Episodes</h2>
                ${(w.seasons || []).map((s) => `
                  <div style="margin-bottom:16px">
                    <div class="muted" style="font-size:13px;font-weight:700;margin-bottom:8px">${esc(s.title)}</div>
                    <div style="display:flex;flex-direction:column;gap:8px">
                      ${s.episodes.filter((ep) => ep.status === 'Published').map((ep) => `
                        <a href="#/canonverse/watch/${esc(w.id)}/${esc(ep.id)}" class="cc">
                          <span class="chip mint-chip">Ep ${ep.num}</span>
                          <div style="flex:1"><div style="font-weight:600">${esc(ep.title)}</div><div class="muted" style="font-size:12px">${esc(ep.duration)} · ${esc(ep.date)}</div></div>
                          <span class="btn ghost sm">Watch</span>
                        </a>
                      `).join('')}
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : `
              <div class="panel">
                <h2 class="h" style="font-size:20px;margin-bottom:14px">Chapters (${pubChapters.length})</h2>
                <div style="display:flex;flex-direction:column;gap:8px">
                  ${pubChapters.map((ch) => `
                    <a href="#/canonverse/${w.category === 'novel' ? 'novel' : 'read'}/${esc(w.id)}/${esc(ch.id)}" class="cc">
                      <span class="chip t-none">Ch. ${ch.num}</span>
                      <div style="flex:1"><div style="font-weight:600">${esc(ch.title)}</div><div class="muted" style="font-size:12px">${esc(ch.date)}</div></div>
                      <span class="btn ghost sm">Read</span>
                    </a>
                  `).join('')}
                </div>
              </div>
            `}

            <!-- Comments -->
            <div class="panel">
              <h2 class="h" style="font-size:20px;margin-bottom:12px">Reader Discussion (${w.comments.length})</h2>
              <div style="display:flex;gap:10px;margin-bottom:14px">
                <input id="cnv-comment-in" class="in" placeholder="Leave a comment for @${esc(w.creator)}..." style="flex:1;height:44px">
                <button type="button" class="btn mint" id="cnv-comment-send" data-work-id="${esc(w.id)}">Post</button>
              </div>
              ${w.comments.map((c) => `
                <div class="pg-comment">
                  <span class="av" style="width:30px;height:30px;font-size:12px">${esc(c.user.charAt(0).toUpperCase())}</span>
                  <div><div style="font-size:13px"><b>${esc(c.user)}</b> <span class="muted">· ${esc(c.when)}</span></div><p style="margin:4px 0 0;font-size:14px;color:#DAD8E6">${esc(c.text)}</p></div>
                </div>
              `).join('')}
            </div>
          </section>

          <aside style="flex:1 1 280px;max-width:340px;min-width:250px;display:flex;flex-direction:column;gap:16px">
            <div class="panel">
              <h2 class="h" style="font-size:17px;margin-bottom:10px">Credits &amp; Info</h2>
              ${(w.credits || []).map((cr) => `<div class="fact"><span class="muted">${esc(cr.role)}</span><span>${esc(cr.name)}</span></div>`).join('')}
              <div class="fact"><span class="muted">Format</span><span>${esc(w.format)}</span></div>
              <div class="fact"><span class="muted">Reads / Views</span><span>${(w.reads || 0).toLocaleString('en-US')}</span></div>
              <div class="fact"><span class="muted">Followers</span><span>${w.followers}</span></div>
            </div>
            <div class="panel">
              <h2 class="h" style="font-size:17px;margin-bottom:12px">More in Canonverse</h2>
              <div style="display:flex;flex-direction:column;gap:8px">
                ${related.map((r) => `
                  <a href="#/canonverse/work/${esc(r.id)}" class="cc">
                    <div class="mini ${r.g}" style="width:36px;height:52px">${esc(r.ini)}</div>
                    <div style="flex:1;min-width:0"><div style="font-weight:600;font-size:14px">${esc(r.title)}</div><div class="muted" style="font-size:12px">${esc(r.format)}</div></div>
                  </a>
                `).join('')}
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  `;
}

function renderComicReader(workId, chId) {
  const w = store.getWork(workId);
  const chapters = (w?.chapters || []).filter((c) => c.status === 'Published');
  const ch = chapters.find((c) => c.id === chId) || chapters[0];
  const pages = ch?.pages || ['Page 1'];
  if (comicPageIdx >= pages.length) comicPageIdx = 0;

  return `
    <div style="width:100%;min-height:100vh;background:#07060D">
      <header class="site-header">
        <div class="wrap" style="display:flex;align-items:center;gap:14px;min-height:64px;flex-wrap:wrap">
          <a href="#/canonverse/work/${esc(w.id)}" class="btn ghost sm">← ${esc(w.title)}</a>
          <select id="cnv-ch-sel" class="field" style="width:auto;min-height:38px;padding:6px 12px" data-work-id="${esc(w.id)}" data-reader="read">
            ${chapters.map((c) => `<option value="${esc(c.id)}" ${c.id === ch.id ? 'selected' : ''}>Ch. ${c.num}: ${esc(c.title)}</option>`).join('')}
          </select>
          <div style="flex:1"></div>
          <button type="button" class="btn ghost sm" id="cnv-comic-mode">${comicMode === 'page' ? 'Mode: Page-by-page' : 'Mode: Vertical Scroll'}</button>
          <button type="button" class="btn ghost sm" id="cnv-fullscreen-btn">Fullscreen</button>
        </div>
      </header>

      <main class="wrap" style="padding-top:24px;padding-bottom:64px">
        ${comicMode === 'page' ? `
          <div class="comic-page-frame">
            <div>
              <div class="eyebrow" style="margin-bottom:10px">${esc(ch.title)} · Page ${comicPageIdx + 1} of ${pages.length}</div>
              <div class="h" style="font-size:26px">${esc(pages[comicPageIdx])}</div>
              <p class="muted" style="margin:12px auto 0;max-width:420px;font-size:14px">Placeholder comic page panel for ${esc(w.title)}.</p>
            </div>
          </div>
          <div style="display:flex;justify-content:center;gap:12px;margin-top:18px">
            <button type="button" class="btn ghost" id="cnv-prev-page" ${comicPageIdx === 0 ? 'disabled' : ''}>← Prev page</button>
            <button type="button" class="btn mint" id="cnv-next-page" ${comicPageIdx >= pages.length - 1 ? 'disabled' : ''}>Next page →</button>
          </div>
        ` : `
          <div style="display:flex;flex-direction:column;gap:16px">
            ${pages.map((pg, idx) => `
              <div class="comic-page-frame">
                <div><div class="eyebrow" style="margin-bottom:8px">Page ${idx + 1}</div><div class="h" style="font-size:24px">${esc(pg)}</div></div>
              </div>
            `).join('')}
          </div>
        `}
      </main>
    </div>
  `;
}

function renderNovelReader(workId, chId) {
  const w = store.getWork(workId);
  const chapters = (w?.chapters || []).filter((c) => c.status === 'Published');
  const ch = chapters.find((c) => c.id === chId) || chapters[0];

  return `
    <div style="width:100%;min-height:100vh;background:#07060D">
      <header class="site-header">
        <div class="wrap" style="display:flex;align-items:center;gap:12px;min-height:64px;flex-wrap:wrap">
          <a href="#/canonverse/work/${esc(w.id)}" class="btn ghost sm">← ${esc(w.title)}</a>
          <select id="cnv-ch-sel" class="field" style="width:auto;min-height:38px;padding:6px 12px" data-work-id="${esc(w.id)}" data-reader="novel">
            ${chapters.map((c) => `<option value="${esc(c.id)}" ${c.id === ch.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}
          </select>
          <div style="flex:1"></div>
          <button type="button" class="fil ${novelSize === 's' ? 'on' : ''}" data-nv-size="s">A-</button>
          <button type="button" class="fil ${novelSize === 'm' ? 'on' : ''}" data-nv-size="m">A</button>
          <button type="button" class="fil ${novelSize === 'l' ? 'on' : ''}" data-nv-size="l">A+</button>
          <button type="button" class="btn ghost sm" id="cnv-nv-width">${novelWidth === 'narrow' ? 'Narrow' : 'Wide'}</button>
          <button type="button" class="btn ghost sm" id="cnv-nv-theme">${novelTheme === 'dark' ? 'Dark' : 'Sepia'}</button>
        </div>
      </header>

      <main class="wrap" style="padding-top:32px;padding-bottom:64px">
        <article class="novel-paper sz-${novelSize} ${novelWidth} ${novelTheme === 'sepia' ? 'sepia' : ''}">
          <h1 class="h" style="font-size:28px;margin-bottom:20px">${esc(ch.title)}</h1>
          ${esc(ch.body || 'Chapter text coming soon.')}
        </article>
      </main>
    </div>
  `;
}

function renderEpisodeViewer(workId, epId) {
  const w = store.getWork(workId);
  const allEps = (w?.seasons || []).flatMap((s) => s.episodes.map((e) => ({ ...e, season: s.num })));
  const ep = allEps.find((e) => e.id === epId) || allEps[0];

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:24px;padding-bottom:64px;max-width:1020px">
        <div style="margin-bottom:14px"><a href="#/canonverse/work/${esc(w.id)}" class="muted" style="font-size:14px;font-weight:600">← Back to ${esc(w.title)}</a></div>

        <div class="video-player-mock" style="margin-bottom:20px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="chip mint-chip">Season ${ep.season} · Episode ${ep.num}</span>
            <span class="muted" style="font-size:13px">${esc(ep.duration)} · Mock Playback UI</span>
          </div>
          <div style="text-align:center">
            <button type="button" id="cnv-video-toggle" class="btn mint lg">${videoPlaying ? 'Pause Episode' : 'Play Episode'}</button>
            <div class="muted" style="font-size:13px;margin-top:10px">${videoPlaying ? 'Playing (prototype simulation)...' : 'Ready to watch'}</div>
          </div>
          <div class="bar"><i style="width:${videoPlaying ? '42%' : '0%'};background:#2EF2A8;transition:width .6s"></i></div>
        </div>

        <div class="panel" style="margin-bottom:20px">
          <h1 class="h" style="font-size:26px">${esc(ep.title)}</h1>
          <p class="muted" style="margin:8px 0 0;line-height:1.6">${esc(ep.synopsis)}</p>
        </div>

        <div class="panel">
          <h2 class="h" style="font-size:18px;margin-bottom:12px">Episodes</h2>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${allEps.map((e) => `
              <a href="#/canonverse/watch/${esc(w.id)}/${esc(e.id)}" class="cc" style="${e.id === ep.id ? 'border:1px solid #2EF2A8' : ''}">
                <span class="chip t-none">S${e.season} E${e.num}</span>
                <span style="flex:1;font-weight:600">${esc(e.title)}</span>
                <span class="muted" style="font-size:12px">${esc(e.duration)}</span>
              </a>
            `).join('')}
          </div>
        </div>
      </main>
    </div>
  `;
}

function renderCreatorProfile(username) {
  const c = store.getCreator(username);
  const works = store.getPublishedWorks().filter((w) => w.creator === c.username);
  const following = store.state.canonverseFollowedCreators.includes(c.username);

  const list = creatorTab === 'all' ? works : works.filter((w) => w.category === creatorTab);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        <section class="cnv-hero" style="margin-bottom:24px">
          <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:center;justify-content:space-between">
            <div style="display:flex;gap:18px;align-items:center;flex:1 1 380px">
              <div class="${c.g}" style="width:84px;height:84px;border-radius:50%;display:grid;place-items:center;font-family:'Sora',sans-serif;font-weight:800;font-size:32px;flex:none">${esc(c.displayName.charAt(0).toUpperCase())}</div>
              <div>
                <div class="eyebrow">CANONVERSE CREATOR</div>
                <h1 class="h" style="font-size:32px;font-weight:800;margin-top:4px">${esc(c.displayName)}</h1>
                <div class="muted" style="font-size:14px;margin-top:2px">@${esc(c.username)} · ${esc(c.tagline)} · Joined ${esc(c.joined)}</div>
              </div>
            </div>
            <div style="display:flex;gap:10px;align-items:center">
              <button type="button" class="btn ${following ? 'on' : 'mint'}" data-follow-creator="${esc(c.username)}">${following ? 'Following' : 'Follow'}</button>
              <a class="btn ghost" href="#/profile/${esc(c.username)}">Kanon Profile</a>
            </div>
          </div>
          ${c.announcement ? `<div class="cc" style="margin-top:18px"><span class="chip mint-chip">Announcement</span><span style="font-size:14px">${esc(c.announcement)}</span></div>` : ''}
        </section>

        <nav class="tabs" style="margin-bottom:22px">
          ${[['all', 'All Works'], ['comic', 'Comics'], ['novel', 'Novels'], ['animated', 'Animated Works'], ['about', 'About']].map(([k, lbl]) => `
            <button type="button" class="${creatorTab === k ? 'on' : ''}" data-cr-tab="${k}">${lbl}</button>
          `).join('')}
        </nav>

        ${creatorTab === 'about' ? `
          <div class="panel"><h2 class="h" style="font-size:20px;margin-bottom:10px">About @${esc(c.username)}</h2><p style="margin:0;color:#DAD8E6;line-height:1.6">${esc(c.bio)}</p></div>
        ` : `
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:20px">
            ${list.length ? list.map((w) => workCardHtml(w)).join('') : `<div class="panel muted" style="grid-column:1/-1">No published works in this category.</div>`}
          </div>
        `}
      </main>
    </div>
  `;
}

export function bindCanonverse(root, rerender) {
  root.querySelectorAll('[data-cnv-fmt]').forEach((b) => b.addEventListener('click', () => { cnvFormat = b.dataset.cnvFmt; rerender(); }));
  root.querySelectorAll('[data-cnv-orig]').forEach((b) => b.addEventListener('click', () => { cnvOrigin = b.dataset.cnvOrig; rerender(); }));

  root.querySelectorAll('[data-cnv-bookmark]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.cnvBookmark;
      store.update((s) => {
        const idx = s.canonverseBookmarks.indexOf(id);
        if (idx >= 0) { s.canonverseBookmarks.splice(idx, 1); showToast('Removed bookmark'); }
        else { s.canonverseBookmarks.push(id); showToast('Bookmarked work'); }
      });
    });
  });

  root.querySelectorAll('[data-follow-creator]').forEach((b) => {
    b.addEventListener('click', () => {
      const u = b.dataset.followCreator;
      store.update((s) => {
        const idx = s.canonverseFollowedCreators.indexOf(u);
        if (idx >= 0) { s.canonverseFollowedCreators.splice(idx, 1); showToast(`Unfollowed @${u}`); }
        else { s.canonverseFollowedCreators.push(u); showToast(`Following @${u}`); }
      });
    });
  });

  root.querySelector('#cnv-comment-send')?.addEventListener('click', (e) => {
    const wid = e.currentTarget.dataset.workId;
    const txt = root.querySelector('#cnv-comment-in')?.value.trim();
    if (!txt) return;
    store.update((s) => {
      s.canonverseComments[wid] = s.canonverseComments[wid] || [];
      s.canonverseComments[wid].push({ id: 'c-' + Date.now(), user: s.user?.username || 'jail', when: 'Just now', text: txt });
    });
    showToast('Comment posted');
  });

  root.querySelector('#cnv-ch-sel')?.addEventListener('change', (e) => {
    const wid = e.currentTarget.dataset.workId;
    const mode = e.currentTarget.dataset.reader;
    comicPageIdx = 0;
    location.hash = `#/canonverse/${mode}/${wid}/${e.target.value}`;
  });

  root.querySelector('#cnv-comic-mode')?.addEventListener('click', () => { comicMode = comicMode === 'page' ? 'scroll' : 'page'; rerender(); });
  root.querySelector('#cnv-prev-page')?.addEventListener('click', () => { comicPageIdx = Math.max(0, comicPageIdx - 1); rerender(); });
  root.querySelector('#cnv-next-page')?.addEventListener('click', () => { comicPageIdx += 1; rerender(); });
  root.querySelector('#cnv-fullscreen-btn')?.addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });

  root.querySelectorAll('[data-nv-size]').forEach((b) => b.addEventListener('click', () => { novelSize = b.dataset.nvSize; rerender(); }));
  root.querySelector('#cnv-nv-width')?.addEventListener('click', () => { novelWidth = novelWidth === 'narrow' ? 'wide' : 'narrow'; rerender(); });
  root.querySelector('#cnv-nv-theme')?.addEventListener('click', () => { novelTheme = novelTheme === 'dark' ? 'sepia' : 'dark'; rerender(); });

  root.querySelector('#cnv-video-toggle')?.addEventListener('click', () => { videoPlaying = !videoPlaying; rerender(); });
  root.querySelectorAll('[data-cr-tab]').forEach((b) => b.addEventListener('click', () => { creatorTab = b.dataset.crTab; rerender(); }));
}
