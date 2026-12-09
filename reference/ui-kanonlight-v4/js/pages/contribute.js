import { TITLES, CONTRIBUTION_MEDIA_TYPES, CONTRIBUTION_STATS } from '../data.js';
import { ICONS } from '../icons.js';
import { store, showToast, openModal } from '../store.js';
import { headerHtml, esc } from '../components.js';

const ALL_GENRES = ['Action', 'Adventure', 'Comedy', 'Dark fantasy', 'Drama', 'Fantasy', 'Historical', 'Mystery', 'Sci-fi', 'Slice of life', 'Thriller'];
const ALL_THEMES = ['Astronomy', 'Coming of Age', 'Court Intrigue', 'Craft', 'Magic', 'Medicine', 'Meta-fiction', 'Philosophy', 'Revenge', 'Survival'];

let dupQuery = '';
let dupSearched = false;
let wizardStep = 0; // 0 = duplicate check, 1..7 = wizard steps, 8 = success screen
let lastSubmittedId = null;
let editingSubmissionId = null;

let mineFilter = 'All';
let mineCategory = 'All';
let mineSort = 'submitted';
let modFilter = 'All';

// Group B — Media & News Contribution state
let mediaCategory = 'trailer'; // trailer | news | podcast | release
let mediaPodcastMode = 'episode'; // show | episode
let mediaPreviewMode = false;
let mediaSubmittedId = null;
let mediaErrors = {};

function emptyMediaForm() {
  return {
    // Trailer
    trailerTitle: '',
    trailerRelatedTitle: '',
    trailerUrl: '',
    trailerType: 'Official PV',
    trailerLang: 'Japanese (Subtitled)',
    trailerDate: '',
    trailerChannel: '',
    trailerDesc: '',
    trailerThumb: '',
    // News
    newsHeadline: '',
    newsCategory: 'Anime Adaptation',
    newsRelated: '',
    newsUrl: '',
    newsOutlet: '',
    newsSummary: '',
    newsImage: '',
    newsDate: '',
    // Podcast Show
    podShowName: '',
    podShowHosts: '',
    podShowCategory: 'Weekly Anime',
    podShowUrl: '',
    podShowCover: '',
    podShowLang: 'English',
    podShowCadence: 'Weekly',
    podShowDesc: '',
    // Podcast Episode
    podEpTitle: '',
    podEpShow: '',
    podEpNum: '',
    podEpDuration: '',
    podEpUrl: '',
    podEpDate: '',
    podEpGuests: '',
    podEpNotes: '',
    // Release
    relTitle: '',
    relMediaType: 'Anime Episode',
    relNumber: '',
    relDateTime: '',
    relPlatform: '',
    relUrl: '',
    relNotes: '',
    // Confirmation
    guidelinesConfirmed: false
  };
}

let mediaForm = emptyMediaForm();

function emptyForm() {
  return {
    mediaType: 'Anime',
    country: 'Japan',
    language: 'Japanese',
    officialTitle: '',
    nativeTitle: '',
    englishTitle: '',
    romanizedTitle: '',
    altTitles: [],
    details: {
      format: 'TV',
      releaseDate: '',
      endDate: '',
      releaseStatus: 'Currently Airing',
      episodes: '',
      duration: '',
      seasons: '1',
      studio: '',
      producer: '',
      sourceMaterial: 'Manga',
      author: '',
      artist: '',
      illustrator: '',
      publisher: '',
      magazine: '',
      platform: '',
      pubStatus: 'Ongoing',
      volumes: '',
      chapters: '',
      readingFormat: 'Webtoon'
    },
    relatedWorks: [],
    synopsis: '',
    demographic: 'Seinen',
    genres: [],
    themes: [],
    artwork: { name: '', sourceUrl: '', attribution: '', confirmed: false },
    sources: [{ title: '', url: '', type: 'Official publisher website', supports: '' }],
    notes: '',
    accuracyConfirmed: false
  };
}

let form = emptyForm();

function statusChipHtml(status) {
  const map = {
    'DRAFT': 't-none',
    'SUBMITTED': 't-solid',
    'PENDING': 't-solid',
    'IN REVIEW': 't-master',
    'UNDER REVIEW': 't-master',
    'CHANGES REQUESTED': 't-warn',
    'NEEDS MORE INFORMATION': 't-warn',
    'APPROVED': 'mint-chip',
    'PUBLISHED': 'mint-chip',
    'REJECTED': 't-skip',
    'DUPLICATE': 't-once'
  };
  return `<span class="chip ${map[status] || 't-none'}">${esc(status)}</span>`;
}

function subNavHtml(active) {
  const items = [
    ['overview', 'Overview', '#/contribute'],
    ['submit', 'Submit a Title', '#/contribute/submit'],
    ['media', 'Submit Media & News', '#/contribute/media'],
    ['mine', 'My Contributions', '#/contribute/mine'],
    ['moderation', 'Moderation Queue', '#/contribute/moderation']
  ];
  return `
    <nav class="sub" aria-label="Contribution Center" style="margin-bottom:24px">
      ${items.map(([k, lbl, href]) => `<a class="${active === k ? 'on' : ''}" href="${href}">${lbl}</a>`).join('')}
    </nav>
  `;
}

export function renderContribute(sub = 'overview', param = null) {
  if (sub === 'submit') return renderSubmitWizard();
  if (sub === 'media') {
    if (param && ['trailer', 'news', 'podcast', 'release'].includes(param)) mediaCategory = param;
    return renderMediaContribute();
  }
  if (sub === 'mine') return renderMyContributions();
  if (sub === 'submission' && param) return renderSubmissionDetail(param);
  if (sub === 'moderation') return renderModerationQueue();
  return renderLanding();
}

function renderLanding() {
  const me = store.state.user?.username || 'jail';
  const mySubs = store.getContributions().filter((s) => s.contributor === me);
  const hasDraft = !!store.state.contributionDraft;

  const counts = {
    total: mySubs.length,
    pending: mySubs.filter((s) => s.status === 'PENDING' || s.status === 'IN REVIEW').length,
    approved: mySubs.filter((s) => s.status === 'APPROVED').length,
    rejected: mySubs.filter((s) => s.status === 'REJECTED').length,
    drafts: hasDraft ? 1 : 0
  };

  const steps = [
    ['1', 'Find a Missing Title', 'Search the existing catalog first so duplicates stay out.'],
    ['2', 'Submit Its Information', 'Fill an adaptive form tailored to Anime, Manga, Manhwa, or Novels.'],
    ['3', 'Our Team Reviews It', 'Moderators verify sources, metadata, and artwork attribution.'],
    ['4', 'Approved Titles Join the Catalog', 'Verified entries go live for the entire community to discover.']
  ];

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;display:flex;flex-direction:column;gap:32px">
        ${subNavHtml('overview')}

        <section class="cc-hero">
          <div style="max-width:720px;display:flex;flex-direction:column;gap:14px">
            <div class="eyebrow">KANON LIGHT / COMMUNITY</div>
            <h1 class="h" style="font-size:44px;font-weight:800;line-height:1.06">CONTRIBUTE TO THE CATALOG</h1>
            <p class="muted" style="margin:0;font-size:16px;line-height:1.6">Can't find something you're looking for? Help us make the Kanon Light catalog more complete. Discover what's missing, submit accurate information, and become part of the community building the ultimate anime and manga database.</p>
            <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px">
              <a class="btn mint" href="#/contribute/submit" id="cc-start-submit">Submit a Title</a>
              <a class="btn ghost" href="#/contribute/media" id="cc-start-media">Submit Media &amp; News</a>
              <a class="btn ghost" href="#/contribute/mine">My Contributions</a>
              ${hasDraft ? `<button type="button" class="btn ghost" id="cc-restore-draft">Restore Saved Draft</button>` : ''}
            </div>
          </div>
        </section>

        <section>
          <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:14px">
            <div>
              <div class="eyebrow">GROUP B · MEDIA &amp; NEWS CONTRIBUTIONS</div>
              <h2 class="h" style="font-size:22px;margin-top:4px">Submit Trailers, News, Podcasts &amp; Releases</h2>
            </div>
            <a class="btn ghost sm" href="#/media">Browse Media &amp; News →</a>
          </div>
          <div class="cc-step-grid">
            ${[
              ['trailer', 'Submit a Trailer', 'Share official PVs, teasers, character trailers, or OP previews with verified video links.'],
              ['news', 'Submit Industry News', 'Send breaking adaptation announcements, staff updates, casting news, or studio reports.'],
              ['podcast', 'Submit a Podcast', 'Add an anime podcast show or submit a specific episode with show notes and audio source.'],
              ['release', 'Submit a Release', 'Report upcoming anime episodes, movie premieres, manga volumes, or light novel drops.']
            ].map(([cat, title, desc]) => `
              <a href="#/contribute/media/${cat}" class="panel" style="padding:18px;display:flex;flex-direction:column;gap:8px">
                <span class="chip t-solid" style="align-self:flex-start">${esc(cat.toUpperCase())}</span>
                <div style="font-weight:700;font-size:16px">${esc(title)}</div>
                <div class="muted" style="font-size:13px;line-height:1.5">${esc(desc)}</div>
                <span style="color:#2EF2A8;font-size:12px;font-weight:700;margin-top:auto">Start submission →</span>
              </a>
            `).join('')}
          </div>
        </section>

        <section>
          <h2 class="h" style="font-size:22px;margin-bottom:14px">How catalog contributions work (Group A)</h2>
          <div class="cc-step-grid">
            ${steps.map(([num, title, desc]) => `
              <div class="panel" style="padding:18px;display:flex;flex-direction:column;gap:8px">
                <span class="chip mint-chip" style="align-self:flex-start">Step ${num}</span>
                <div style="font-weight:700;font-size:16px">${esc(title)}</div>
                <div class="muted" style="font-size:13px;line-height:1.5">${esc(desc)}</div>
              </div>
            `).join('')}
          </div>
        </section>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px">
          <section class="panel">
            <h2 class="h" style="font-size:19px;margin-bottom:14px">My Contribution Summary</h2>
            <div style="display:flex;gap:24px;flex-wrap:wrap;margin-bottom:16px">
              <div class="stat"><div class="n" style="color:#2EF2A8">${counts.total}</div><div class="l">Total</div></div>
              <div class="stat"><div class="n">${counts.pending}</div><div class="l">Pending</div></div>
              <div class="stat"><div class="n">${counts.approved}</div><div class="l">Approved</div></div>
              <div class="stat"><div class="n">${counts.rejected}</div><div class="l">Rejected</div></div>
              <div class="stat"><div class="n">${counts.drafts}</div><div class="l">Drafts</div></div>
            </div>
            <a class="btn ghost sm" href="#/contribute/mine">Open My Contributions</a>
          </section>

          <section class="panel">
            <h2 class="h" style="font-size:19px;margin-bottom:14px">Community Catalog Activity (Sample)</h2>
            <div style="display:flex;gap:24px;flex-wrap:wrap;margin-bottom:16px">
              <div class="stat"><div class="n">${CONTRIBUTION_STATS.total.toLocaleString('en-US')}</div><div class="l">Contributions</div></div>
              <div class="stat"><div class="n" style="color:#2EF2A8">${CONTRIBUTION_STATS.approved}</div><div class="l">Approved</div></div>
              <div class="stat"><div class="n">${CONTRIBUTION_STATS.pending}</div><div class="l">In Queue</div></div>
              <div class="stat"><div class="n">${CONTRIBUTION_STATS.contributors}</div><div class="l">Contributors</div></div>
            </div>
            <div class="muted" style="font-size:13px">Your contributions help make Kanon Light better. Recognition details will appear here when the contribution reward system is introduced.</div>
          </section>
        </div>
      </main>
    </div>
  `;
}

function renderSubmitWizard() {
  if (wizardStep === 8 && lastSubmittedId) {
    const sub = store.getContribution(lastSubmittedId);
    return `
      <div style="width:100%;min-height:100vh;background:#0B0A12">
        ${headerHtml('explore')}
        <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:760px">
          ${subNavHtml('submit')}
          <section class="panel" style="text-align:center;padding:44px 28px">
            <div style="width:76px;height:76px;border-radius:50%;margin:0 auto 20px;display:grid;place-items:center;background:rgba(46,242,168,.12);box-shadow:0 0 0 2px #2EF2A8">${ICONS.check}</div>
            <div class="eyebrow">CONTRIBUTION SUBMITTED</div>
            <h1 class="h" style="font-size:32px;font-weight:800;margin-top:8px">Thank you for helping expand the Kanon Light universe.</h1>
            <p class="muted" style="margin:10px auto 24px;max-width:480px;line-height:1.55">Your submission is now in the review queue. Our moderation team will verify the information before it becomes part of the official catalog.</p>
            ${sub ? `
              <div class="cc" style="max-width:460px;margin:0 auto 24px;text-align:left;padding:16px">
                <div style="flex:1">
                  <div style="font-weight:700;font-size:16px">${esc(sub.title)}</div>
                  <div class="muted" style="font-size:13px;margin-top:4px">${esc(sub.id)} · ${esc(sub.mediaType)} · ${esc(sub.submittedAt)}</div>
                </div>
                ${statusChipHtml(sub.status)}
              </div>
            ` : ''}
            <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
              ${sub ? `<a class="btn mint" href="#/contribute/submission/${esc(sub.id)}">View Submission</a>` : ''}
              <a class="btn ghost" href="#/contribute/mine">My Contributions</a>
            </div>
          </section>
        </main>
      </div>
    `;
  }

  const stepNames = [
    'Duplicate Check',
    '1. Basic Info',
    '2. Titles',
    '3. Details',
    '4. Relations & Tags',
    '5. Artwork',
    '6. Sources',
    '7. Review'
  ];

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:960px">
        ${subNavHtml('submit')}
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:18px">
          <div>
            <div class="eyebrow">${editingSubmissionId ? 'UPDATING ' + esc(editingSubmissionId) : 'NEW CATALOG SUBMISSION'}</div>
            <h1 class="h" style="font-size:28px;font-weight:800;margin-top:4px">${stepNames[wizardStep]}</h1>
          </div>
          <div style="display:flex;gap:8px">
            ${wizardStep > 0 ? `<button type="button" class="btn ghost sm" id="cc-save-draft-btn">Save Draft</button>` : ''}
            <button type="button" class="btn ghost sm" id="cc-restart-btn">Restart</button>
          </div>
        </div>

        <div class="cc-wizard-steps" style="margin-bottom:24px" role="tablist" aria-label="Submission steps">
          ${stepNames.map((lbl, idx) => `
            <button type="button" class="cc-wstep ${wizardStep === idx ? 'on' : idx < wizardStep ? 'done' : ''}" data-wstep="${idx}" ${idx > 0 && !dupSearched && !editingSubmissionId ? 'disabled' : ''}>
              ${esc(lbl)}
            </button>
          `).join('')}
        </div>

        <section class="panel" style="padding:28px">
          ${wizardStep === 0 ? renderStepDuplicate() : ''}
          ${wizardStep === 1 ? renderStepBasic() : ''}
          ${wizardStep === 2 ? renderStepTitles() : ''}
          ${wizardStep === 3 ? renderStepDetails() : ''}
          ${wizardStep === 4 ? renderStepClassification() : ''}
          ${wizardStep === 5 ? renderStepArtwork() : ''}
          ${wizardStep === 6 ? renderStepSources() : ''}
          ${wizardStep === 7 ? renderStepReview() : ''}
        </section>
      </main>
    </div>
  `;
}

function renderStepDuplicate() {
  const q = dupQuery.trim().toLowerCase();
  const matches = q
    ? TITLES.filter((t) =>
        t.title.toLowerCase().includes(q) ||
        t.nativeTitle.toLowerCase().includes(q) ||
        t.type.toLowerCase().includes(q)
      )
    : [];

  return `
    <div style="display:flex;flex-direction:column;gap:18px">
      <div>
        <h2 class="h" style="font-size:22px">First, let's make sure it's not already here.</h2>
        <p class="muted" style="margin:6px 0 0;font-size:14px">Search by official, alternative, Japanese, Korean, Chinese, or romanized title before starting a new entry.</p>
      </div>

      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <input id="cc-dup-input" class="in" placeholder="e.g. Vinland Saga, ベルセルク, or Orb: On the Movements of the Earth" value="${esc(dupQuery)}" style="flex:1;min-width:240px">
        <button type="button" class="btn mint" id="cc-dup-search-btn">Search catalog</button>
      </div>

      ${dupSearched ? (
        matches.length ? `
          <div style="border:1px solid rgba(245,170,116,.45);background:rgba(245,150,90,.08);border-radius:16px;padding:16px">
            <div style="font-weight:700;color:#F5AA74;margin-bottom:10px">This title may already exist in Kanon Light. Please inspect the matching results before continuing.</div>
            <div style="display:flex;flex-direction:column;gap:10px">
              ${matches.map((m) => `
                <div class="cc">
                  <div class="mini ${m.g}" style="width:40px;height:56px">${esc(m.ini)}</div>
                  <div style="flex:1;min-width:0">
                    <div style="font-weight:700">${esc(m.title)}</div>
                    <div class="muted" style="font-size:12px">${esc(m.nativeTitle)} · ${esc(m.type)} · ${m.year} · ${esc(m.status)}</div>
                  </div>
                  <a class="btn ghost sm" href="#/title/${esc(m.id)}">Open title</a>
                </div>
              `).join('')}
            </div>
            <div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">
              <button type="button" class="btn ghost sm" id="cc-dup-continue">None of these match — Continue anyway</button>
            </div>
          </div>
        ` : `
          <div style="border:1px solid rgba(46,242,168,.4);background:rgba(46,242,168,.08);border-radius:16px;padding:18px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
            <div>
              <div style="font-weight:700;color:#2EF2A8">We couldn't find a matching title.</div>
              <div class="muted" style="font-size:13px;margin-top:4px">You can continue with a new submission. Our backend will also run deeper duplicate checks on review.</div>
            </div>
            <button type="button" class="btn mint" id="cc-dup-continue">Continue →</button>
          </div>
        `
      ) : `<div class="muted" style="font-size:13px">Tip: Try searching "Vinland Saga" to see duplicate detection, or any missing title like "Orb" to proceed.</div>`}
    </div>
  `;
}

function renderStepBasic() {
  return `
    <div style="display:flex;flex-direction:column;gap:20px">
      <div>
        <label class="lbl">Select media type <span style="color:#2EF2A8">*</span></label>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px">
          ${CONTRIBUTION_MEDIA_TYPES.map((mt) => `
            <button type="button" class="cc-media-card ${form.mediaType === mt.id ? 'on' : ''}" data-cc-media="${esc(mt.id)}">
              <div style="font-weight:700;font-size:15px">${esc(mt.label)}</div>
              <div class="muted" style="font-size:12px;line-height:1.4">${esc(mt.desc)}</div>
            </button>
          `).join('')}
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px">
        <div>
          <label class="lbl">Country of origin</label>
          <select id="cc-country" class="field">
            ${['Japan', 'South Korea', 'China', 'United States', 'Other'].map((c) => `<option ${form.country === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="lbl">Primary language</label>
          <select id="cc-lang" class="field">
            ${['Japanese', 'Korean', 'Chinese', 'English', 'Other'].map((l) => `<option ${form.language === l ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;gap:10px;padding-top:8px">
        <button type="button" class="btn ghost" data-wstep="0">← Previous</button>
        <button type="button" class="btn mint" data-wstep="2">Next: Titles →</button>
      </div>
    </div>
  `;
}

function renderStepTitles() {
  return `
    <div style="display:flex;flex-direction:column;gap:16px">
      <div>
        <label class="lbl" for="cc-official">Official title <span style="color:#2EF2A8">*</span></label>
        <input id="cc-official" class="in" placeholder="e.g. Orb: On the Movements of the Earth" value="${esc(form.officialTitle)}">
        ${!form.officialTitle.trim() ? `<div class="muted" style="font-size:12px;margin-top:4px">Required before submitting.</div>` : ''}
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px">
        <div><label class="lbl" for="cc-native">Native / original title</label><input id="cc-native" class="in" placeholder="e.g. チ。―地球の運動について―" value="${esc(form.nativeTitle)}"></div>
        <div><label class="lbl" for="cc-english">English title</label><input id="cc-english" class="in" placeholder="Official English title" value="${esc(form.englishTitle)}"></div>
      </div>
      <div><label class="lbl" for="cc-romanized">Romanized title</label><input id="cc-romanized" class="in" placeholder="e.g. Chi. Chikyuu no Undou ni Tsuite" value="${esc(form.romanizedTitle)}"></div>

      <div>
        <label class="lbl">Alternative titles (optional)</label>
        <div style="display:flex;gap:8px;margin-bottom:10px">
          <input id="cc-alt-in" class="in" placeholder="Add an alternative title or abbreviation" style="flex:1">
          <button type="button" class="btn ghost" id="cc-alt-add">Add</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${form.altTitles.map((at, idx) => `<button type="button" class="chip t-none" data-remove-alt="${idx}">${esc(at)} ×</button>`).join('')}
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;gap:10px;padding-top:8px">
        <button type="button" class="btn ghost" data-wstep="1">← Previous</button>
        <button type="button" class="btn mint" data-wstep="3">Next: ${esc(form.mediaType)} Details →</button>
      </div>
    </div>
  `;
}

function renderStepDetails() {
  const d = form.details;
  const mt = form.mediaType;
  let fieldsHtml = '';

  if (mt === 'Anime') {
    fieldsHtml = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px">
        <div><label class="lbl">Anime format</label><select class="field" data-det="format">${['TV', 'Movie', 'OVA', 'ONA', 'Special'].map((x) => `<option ${d.format === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div><label class="lbl">Release status</label><select class="field" data-det="releaseStatus">${['Currently Airing', 'Finished', 'Not Yet Aired', 'Unknown'].map((x) => `<option ${d.releaseStatus === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div><label class="lbl">Release date</label><input class="in" data-det="releaseDate" placeholder="YYYY-MM-DD or Unknown" value="${esc(d.releaseDate)}"></div>
        <div><label class="lbl">End date</label><input class="in" data-det="endDate" placeholder="YYYY-MM-DD or TBA" value="${esc(d.endDate)}"></div>
        <div><label class="lbl">Episodes</label><input class="in" data-det="episodes" placeholder="e.g. 24 or Unknown" value="${esc(d.episodes)}"></div>
        <div><label class="lbl">Episode duration</label><input class="in" data-det="duration" placeholder="e.g. 24 min or Unknown" value="${esc(d.duration)}"></div>
        <div><label class="lbl">Seasons</label><input class="in" data-det="seasons" placeholder="e.g. 1" value="${esc(d.seasons)}"></div>
        <div><label class="lbl">Animation studio</label><input class="in" data-det="studio" placeholder="e.g. Madhouse" value="${esc(d.studio)}"></div>
        <div><label class="lbl">Production company / committee</label><input class="in" data-det="producer" placeholder="Optional" value="${esc(d.producer)}"></div>
        <div><label class="lbl">Original source material</label><select class="field" data-det="sourceMaterial">${['Manga', 'Light Novel', 'Web Novel', 'Original', 'Game', 'Other', 'Unknown'].map((x) => `<option ${d.sourceMaterial === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      </div>
    `;
  } else if (mt === 'Manga') {
    fieldsHtml = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px">
        <div><label class="lbl">Author</label><input class="in" data-det="author" placeholder="Story writer" value="${esc(d.author)}"></div>
        <div><label class="lbl">Artist</label><input class="in" data-det="artist" placeholder="Illustrator (if different)" value="${esc(d.artist)}"></div>
        <div><label class="lbl">Publication status</label><select class="field" data-det="pubStatus">${['Ongoing', 'Finished', 'Hiatus', 'Unknown'].map((x) => `<option ${d.pubStatus === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div><label class="lbl">Serialization start date</label><input class="in" data-det="releaseDate" placeholder="YYYY-MM-DD or Unknown" value="${esc(d.releaseDate)}"></div>
        <div><label class="lbl">Serialization end date</label><input class="in" data-det="endDate" placeholder="YYYY-MM-DD or Ongoing" value="${esc(d.endDate)}"></div>
        <div><label class="lbl">Volumes</label><input class="in" data-det="volumes" placeholder="Number or Unknown" value="${esc(d.volumes)}"></div>
        <div><label class="lbl">Chapters</label><input class="in" data-det="chapters" placeholder="Number or Unknown" value="${esc(d.chapters)}"></div>
        <div><label class="lbl">Publisher</label><input class="in" data-det="publisher" placeholder="e.g. Kodansha" value="${esc(d.publisher)}"></div>
        <div><label class="lbl">Serialization magazine / platform</label><input class="in" data-det="magazine" placeholder="e.g. Weekly Shonen Jump" value="${esc(d.magazine)}"></div>
      </div>
    `;
  } else if (mt === 'Manhwa' || mt === 'Manhua') {
    fieldsHtml = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px">
        <div><label class="lbl">Author</label><input class="in" data-det="author" placeholder="Writer" value="${esc(d.author)}"></div>
        <div><label class="lbl">Artist</label><input class="in" data-det="artist" placeholder="Artist" value="${esc(d.artist)}"></div>
        <div><label class="lbl">Publisher / platform</label><input class="in" data-det="publisher" placeholder="e.g. Naver Webtoon, Bilibili" value="${esc(d.publisher)}"></div>
        <div><label class="lbl">Original publication platform</label><input class="in" data-det="platform" placeholder="Original serial platform" value="${esc(d.platform)}"></div>
        <div><label class="lbl">Release date</label><input class="in" data-det="releaseDate" placeholder="YYYY-MM-DD or Unknown" value="${esc(d.releaseDate)}"></div>
        <div><label class="lbl">Publication status</label><select class="field" data-det="pubStatus">${['Ongoing', 'Completed', 'Hiatus', 'Unknown'].map((x) => `<option ${d.pubStatus === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div><label class="lbl">Chapters</label><input class="in" data-det="chapters" placeholder="Number or Unknown" value="${esc(d.chapters)}"></div>
        <div><label class="lbl">Volumes (if applicable)</label><input class="in" data-det="volumes" placeholder="Number or Unknown" value="${esc(d.volumes)}"></div>
        <div><label class="lbl">Reading format</label><select class="field" data-det="readingFormat">${['Webtoon', 'Print', 'Both'].map((x) => `<option ${d.readingFormat === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      </div>
    `;
  } else {
    fieldsHtml = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px">
        <div><label class="lbl">Author</label><input class="in" data-det="author" placeholder="Author name" value="${esc(d.author)}"></div>
        <div><label class="lbl">Illustrator (if applicable)</label><input class="in" data-det="illustrator" placeholder="Optional" value="${esc(d.illustrator)}"></div>
        <div><label class="lbl">Publisher / publishing platform</label><input class="in" data-det="publisher" placeholder="e.g. Hero Bunko, Qidian" value="${esc(d.publisher)}"></div>
        <div><label class="lbl">Publication start date</label><input class="in" data-det="releaseDate" placeholder="YYYY-MM-DD or Unknown" value="${esc(d.releaseDate)}"></div>
        <div><label class="lbl">Completion status</label><select class="field" data-det="pubStatus">${['Ongoing', 'Completed', 'Hiatus', 'Unknown'].map((x) => `<option ${d.pubStatus === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div><label class="lbl">Volumes</label><input class="in" data-det="volumes" placeholder="Number or Unknown" value="${esc(d.volumes)}"></div>
        <div><label class="lbl">Chapters (if known)</label><input class="in" data-det="chapters" placeholder="Number or Unknown" value="${esc(d.chapters)}"></div>
      </div>
    `;
  }

  return `
    <div style="display:flex;flex-direction:column;gap:18px">
      <div class="muted" style="font-size:13px">Fields adapted for <b>${esc(mt)}</b>. Leave unknown values blank or write "Unknown"—never invent data.</div>
      ${fieldsHtml}
      <div style="display:flex;justify-content:space-between;gap:10px;padding-top:8px">
        <button type="button" class="btn ghost" data-wstep="2">← Previous</button>
        <button type="button" class="btn mint" data-wstep="4">Next: Relations &amp; Classification →</button>
      </div>
    </div>
  `;
}

function renderStepClassification() {
  const relTypes = ['Adaptation', 'Prequel', 'Sequel', 'Side Story', 'Spin-off', 'Alternative Version', 'Parent Story', 'Other'];
  return `
    <div style="display:flex;flex-direction:column;gap:20px">
      <div>
        <label class="lbl" for="cc-synopsis">Synopsis</label>
        <textarea id="cc-synopsis" class="field" rows="4" placeholder="Concise, spoiler-free description of the premise...">${esc(form.synopsis)}</textarea>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px">
        <div>
          <label class="lbl">Target demographic</label>
          <select id="cc-demo" class="field">${['Shonen', 'Shojo', 'Seinen', 'Josei', 'General', 'Unknown'].map((x) => `<option ${form.demographic === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
        </div>
        <div>
          <label class="lbl">Add genre</label>
          <select id="cc-genre-pick" class="field">
            <option value="">Select a genre...</option>
            ${ALL_GENRES.filter((g) => !form.genres.includes(g)).map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="lbl">Add theme</label>
          <select id="cc-theme-pick" class="field">
            <option value="">Select a theme...</option>
            ${ALL_THEMES.filter((t) => !form.themes.includes(t)).map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${form.genres.map((g, i) => `<button type="button" class="chip mint-chip" data-rm-genre="${i}">${esc(g)} ×</button>`).join('')}
        ${form.themes.map((t, i) => `<button type="button" class="chip t-master" data-rm-theme="${i}">${esc(t)} ×</button>`).join('')}
      </div>

      <div style="border-top:1px solid #221E33;padding-top:16px">
        <label class="lbl">Related works (optional)</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
          <select id="cc-rel-title" class="field" style="flex:2;min-width:180px">
            <option value="">Select existing catalog title...</option>
            ${TITLES.map((t) => `<option value="${esc(t.id)}">${esc(t.title)} (${esc(t.type)})</option>`).join('')}
          </select>
          <select id="cc-rel-type" class="field" style="flex:1;min-width:140px">
            ${relTypes.map((rt) => `<option>${rt}</option>`).join('')}
          </select>
          <button type="button" class="btn ghost" id="cc-rel-add">Link title</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${form.relatedWorks.map((rw, idx) => `
            <div class="cc">
              <span class="chip t-none">${esc(rw.relation)}</span>
              <span style="flex:1;font-weight:600;font-size:14px">${esc(store.getTitle(rw.titleId).title)}</span>
              <button type="button" class="btn ghost sm" data-rm-rel="${idx}">Remove</button>
            </div>
          `).join('')}
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;gap:10px;padding-top:8px">
        <button type="button" class="btn ghost" data-wstep="3">← Previous</button>
        <button type="button" class="btn mint" data-wstep="5">Next: Artwork →</button>
      </div>
    </div>
  `;
}

function renderStepArtwork() {
  const aw = form.artwork;
  return `
    <div style="display:flex;flex-direction:column;gap:18px">
      <div class="muted" style="font-size:14px">Submit an official cover, poster, or key visual. Do not upload fan art or unauthorized images. (Mock upload preview in V1.)</div>

      <div style="display:flex;flex-wrap:wrap;gap:20px;align-items:center">
        <div class="poster g2" style="width:140px;flex:none;display:grid;place-items:center;text-align:center;padding:12px">
          <div style="font-family:'Sora',sans-serif;font-weight:700;font-size:13px">${aw.name ? esc(aw.name) : 'No image selected'}</div>
        </div>
        <div style="flex:1;min-width:240px;display:flex;flex-direction:column;gap:12px">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn ghost sm" id="cc-mock-upload">${aw.name ? 'Replace image' : 'Select cover image (.jpg / .png / .webp)'}</button>
            ${aw.name ? `<button type="button" class="btn ghost sm" id="cc-mock-remove">Remove</button>` : ''}
          </div>
          <div class="muted" style="font-size:12px">Max 5 MB · JPG, PNG, or WebP.</div>
          <div><label class="lbl">Source URL or reference</label><input id="cc-aw-url" class="in" placeholder="https://official-site.example/visual" value="${esc(aw.sourceUrl)}"></div>
          <div><label class="lbl">Image attribution / rights holder</label><input id="cc-aw-attr" class="in" placeholder="e.g. Studio / Publisher" value="${esc(aw.attribution)}"></div>
          <label style="display:flex;gap:10px;align-items:center;font-size:14px">
            <input id="cc-aw-confirm" type="checkbox" ${aw.confirmed ? 'checked' : ''} style="width:18px;height:18px;accent-color:#2EF2A8">
            I confirm this is official promotional artwork and not unauthorized fan art.
          </label>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;gap:10px;padding-top:8px">
        <button type="button" class="btn ghost" data-wstep="4">← Previous</button>
        <button type="button" class="btn mint" data-wstep="6">Next: Sources →</button>
      </div>
    </div>
  `;
}

function renderStepSources() {
  const sourceTypes = ['Official publisher website', 'Official production website', 'Official streaming page', 'Official serialization platform', 'Publisher catalog', 'Creator announcement', 'Reputable industry database'];
  return `
    <div style="display:flex;flex-direction:column;gap:18px">
      <div>
        <h2 class="h" style="font-size:20px">Help us verify this information.</h2>
        <p class="muted" style="margin:6px 0 0;font-size:13px">Third-party databases alone may not establish accuracy—prefer official publisher, studio, or serialization pages.</p>
      </div>

      <div style="display:flex;flex-direction:column;gap:14px">
        ${form.sources.map((s, idx) => `
          <div class="cc" style="flex-direction:column;align-items:stretch;gap:10px;padding:14px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <b style="font-size:14px">Source #${idx + 1}</b>
              ${form.sources.length > 1 ? `<button type="button" class="btn ghost sm" data-rm-src="${idx}">Remove</button>` : ''}
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
              <input class="in" data-src="${idx}:title" placeholder="Source title" value="${esc(s.title)}">
              <input class="in" data-src="${idx}:url" placeholder="https://..." value="${esc(s.url)}">
              <select class="field" data-src="${idx}:type">${sourceTypes.map((st) => `<option ${s.type === st ? 'selected' : ''}>${st}</option>`).join('')}</select>
              <input class="in" data-src="${idx}:supports" placeholder="What information does this support?" value="${esc(s.supports)}">
            </div>
          </div>
        `).join('')}
      </div>

      <button type="button" class="btn ghost sm" id="cc-add-src" style="align-self:flex-start">+ Add another source</button>

      <div>
        <label class="lbl">Additional moderator notes (optional)</label>
        <textarea id="cc-notes" class="field" rows="2" placeholder="Any context for the moderation team...">${esc(form.notes)}</textarea>
      </div>

      <label style="display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.5">
        <input id="cc-acc-confirm" type="checkbox" ${form.accuracyConfirmed ? 'checked' : ''} style="width:18px;height:18px;accent-color:#2EF2A8;margin-top:2px;flex:none">
        I confirm that the information provided is accurate to the best of my knowledge and that I have not intentionally submitted duplicate or misleading information.
      </label>

      <div style="display:flex;justify-content:space-between;gap:10px;padding-top:8px">
        <button type="button" class="btn ghost" data-wstep="5">← Previous</button>
        <button type="button" class="btn mint" data-wstep="7">Review &amp; Submit →</button>
      </div>
    </div>
  `;
}

function renderStepReview() {
  const missing = [];
  if (!form.officialTitle.trim()) missing.push('Official title (Step 2)');
  if (!form.sources.some((s) => s.url.trim().startsWith('http'))) missing.push('At least one valid source URL (Step 6)');
  if (!form.accuracyConfirmed) missing.push('Accuracy confirmation checkbox (Step 6)');

  return `
    <div style="display:flex;flex-direction:column;gap:18px">
      ${missing.length ? `
        <div style="border:1px solid rgba(240,116,120,.5);background:rgba(235,90,95,.1);border-radius:14px;padding:14px">
          <div style="font-weight:700;color:#F07478;margin-bottom:6px">Missing required items</div>
          <ul style="margin:0;padding-left:18px;font-size:13px">${missing.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
        </div>
      ` : ''}

      <div class="cc" style="flex-direction:column;align-items:stretch;gap:8px">
        <div style="display:flex;justify-content:space-between"><b>Basic &amp; Titles</b><button type="button" class="btn ghost sm" data-wstep="2">Edit</button></div>
        <div class="muted" style="font-size:14px">${esc(form.mediaType)} · ${esc(form.officialTitle || 'Untitled')} (${esc(form.nativeTitle || 'No native title')})</div>
      </div>

      <div class="cc" style="flex-direction:column;align-items:stretch;gap:8px">
        <div style="display:flex;justify-content:space-between"><b>Classification &amp; Synopsis</b><button type="button" class="btn ghost sm" data-wstep="4">Edit</button></div>
        <div class="muted" style="font-size:14px">${esc(form.genres.join(', ') || 'No genres')} · ${esc(form.synopsis || 'No synopsis')}</div>
      </div>

      <div class="cc" style="flex-direction:column;align-items:stretch;gap:8px">
        <div style="display:flex;justify-content:space-between"><b>Artwork &amp; Sources</b><button type="button" class="btn ghost sm" data-wstep="6">Edit</button></div>
        <div class="muted" style="font-size:14px">Artwork: ${esc(form.artwork.name || 'None')} · ${form.sources.filter((s) => s.url.trim()).length} source(s)</div>
      </div>

      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:8px">
        <button type="button" class="btn ghost" data-wstep="6">← Previous</button>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button type="button" class="btn ghost" id="cc-save-draft-btn2">Save Draft</button>
          <button type="button" class="btn mint" id="cc-final-submit-btn" ${missing.length ? 'disabled' : ''}>Submit for Review</button>
        </div>
      </div>
    </div>
  `;
}

function isValidHttpUrl(v) {
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test((v || '').trim());
}

function validateMediaForm() {
  const errs = {};
  if (mediaCategory === 'trailer') {
    if (!mediaForm.trailerTitle.trim()) errs.trailerTitle = 'Trailer title is required.';
    if (!mediaForm.trailerRelatedTitle.trim()) errs.trailerRelatedTitle = 'Related anime or manga title is required.';
    if (!isValidHttpUrl(mediaForm.trailerUrl)) errs.trailerUrl = 'Enter a valid http(s) video source URL.';
    if (!mediaForm.trailerChannel.trim()) errs.trailerChannel = 'Official studio or distributor channel is required.';
  } else if (mediaCategory === 'news') {
    if (!mediaForm.newsHeadline.trim()) errs.newsHeadline = 'Headline is required.';
    if (!isValidHttpUrl(mediaForm.newsUrl)) errs.newsUrl = 'Enter a valid http(s) primary source URL.';
    if (!mediaForm.newsOutlet.trim()) errs.newsOutlet = 'Publisher or outlet name is required.';
    if (!mediaForm.newsSummary.trim()) errs.newsSummary = 'Summary / key takeaways are required.';
  } else if (mediaCategory === 'podcast') {
    if (mediaPodcastMode === 'show') {
      if (!mediaForm.podShowName.trim()) errs.podShowName = 'Show name is required.';
      if (!mediaForm.podShowHosts.trim()) errs.podShowHosts = 'Host name(s) are required.';
      if (!isValidHttpUrl(mediaForm.podShowUrl)) errs.podShowUrl = 'Enter a valid http(s) official feed or platform URL.';
    } else {
      if (!mediaForm.podEpTitle.trim()) errs.podEpTitle = 'Episode title is required.';
      if (!mediaForm.podEpShow.trim()) errs.podEpShow = 'Podcast show name is required.';
      if (!isValidHttpUrl(mediaForm.podEpUrl)) errs.podEpUrl = 'Enter a valid http(s) audio or episode source URL.';
    }
  } else if (mediaCategory === 'release') {
    if (!mediaForm.relTitle.trim()) errs.relTitle = 'Title is required.';
    if (!mediaForm.relDateTime.trim()) errs.relDateTime = 'Release date / time is required.';
    if (!mediaForm.relPlatform.trim()) errs.relPlatform = 'Platform or publisher is required.';
    if (!isValidHttpUrl(mediaForm.relUrl)) errs.relUrl = 'Enter a valid http(s) official announcement URL.';
  }
  return errs;
}

function mediaErrHtml(key) {
  return mediaErrors[key] ? `<div style="color:#F07478;font-size:12px;margin-top:4px">${esc(mediaErrors[key])}</div>` : '';
}

function mediaSummaryData() {
  if (mediaCategory === 'trailer') {
    return {
      mediaCategoryLabel: 'Trailers',
      mediaType: 'Trailer',
      title: mediaForm.trailerTitle.trim() || 'Untitled Trailer',
      subtitle: `${mediaForm.trailerRelatedTitle || 'Unspecified title'} · ${mediaForm.trailerType} · ${mediaForm.trailerLang}`,
      synopsis: mediaForm.trailerDesc.trim() || `${mediaForm.trailerType} from ${mediaForm.trailerChannel || 'official channel'}.`,
      sourceUrl: mediaForm.trailerUrl.trim(),
      sourceName: mediaForm.trailerChannel.trim() || 'Official Channel'
    };
  }
  if (mediaCategory === 'news') {
    return {
      mediaCategoryLabel: 'Industry News',
      mediaType: 'Industry News',
      title: mediaForm.newsHeadline.trim() || 'Untitled News Tip',
      subtitle: `${mediaForm.newsCategory} · ${mediaForm.newsOutlet || 'Industry Outlet'}${mediaForm.newsRelated ? ` · ${mediaForm.newsRelated}` : ''}`,
      synopsis: mediaForm.newsSummary.trim() || 'Industry news submission.',
      sourceUrl: mediaForm.newsUrl.trim(),
      sourceName: mediaForm.newsOutlet.trim() || 'Primary Source'
    };
  }
  if (mediaCategory === 'podcast') {
    if (mediaPodcastMode === 'show') {
      return {
        mediaCategoryLabel: 'Podcasts',
        mediaType: 'Podcast Show',
        title: mediaForm.podShowName.trim() || 'Untitled Podcast Show',
        subtitle: `Hosted by ${mediaForm.podShowHosts || 'TBD'} · ${mediaForm.podShowCategory} · ${mediaForm.podShowCadence}`,
        synopsis: mediaForm.podShowDesc.trim() || 'Community-submitted podcast show.',
        sourceUrl: mediaForm.podShowUrl.trim(),
        sourceName: mediaForm.podShowName.trim() || 'Podcast Feed'
      };
    }
    return {
      mediaCategoryLabel: 'Podcasts',
      mediaType: 'Podcast Episode',
      title: mediaForm.podEpTitle.trim() || 'Untitled Episode',
      subtitle: `${mediaForm.podEpShow || 'Podcast'} ${mediaForm.podEpNum ? `#${mediaForm.podEpNum}` : ''} · ${mediaForm.podEpDuration || 'Duration TBD'}`,
      synopsis: mediaForm.podEpNotes.trim() || 'Community-submitted podcast episode.',
      sourceUrl: mediaForm.podEpUrl.trim(),
      sourceName: mediaForm.podEpShow.trim() || 'Episode Source'
    };
  }
  return {
    mediaCategoryLabel: 'Releases',
    mediaType: 'Release',
    title: `${mediaForm.relTitle.trim() || 'Untitled Release'}${mediaForm.relNumber ? ` (${mediaForm.relNumber.trim()})` : ''}`,
    subtitle: `${mediaForm.relMediaType} · ${mediaForm.relDateTime || 'Date TBD'} · ${mediaForm.relPlatform || 'Platform TBD'}`,
    synopsis: mediaForm.relNotes.trim() || 'Community-submitted release schedule entry.',
    sourceUrl: mediaForm.relUrl.trim(),
    sourceName: mediaForm.relPlatform.trim() || 'Official Announcement'
  };
}

function renderMediaContribute() {
  if (mediaSubmittedId) {
    const sub = store.getContribution(mediaSubmittedId);
    return `
      <div style="width:100%;min-height:100vh;background:#0B0A12">
        ${headerHtml('explore')}
        <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:760px">
          ${subNavHtml('media')}
          <section class="panel" style="text-align:center;padding:44px 28px">
            <div style="width:76px;height:76px;border-radius:50%;margin:0 auto 20px;display:grid;place-items:center;background:rgba(46,242,168,.12);box-shadow:0 0 0 2px #2EF2A8">${ICONS.check}</div>
            <div class="eyebrow">MEDIA &amp; NEWS SUBMITTED</div>
            <h1 class="h" style="font-size:30px;font-weight:800;margin-top:8px">Thank you for contributing to Kanon Light Media &amp; News.</h1>
            <p class="muted" style="margin:10px auto 24px;max-width:480px;line-height:1.55">Your submission has entered the moderation queue with Community Submitted provenance.</p>
            ${sub ? `
              <div class="cc" style="max-width:480px;margin:0 auto 24px;text-align:left;padding:16px">
                <div style="flex:1">
                  <div style="font-weight:700">${esc(sub.title)}</div>
                  <div class="muted" style="font-size:12px;margin-top:4px">${esc(sub.id)} · ${esc(sub.mediaType)} · ${esc(sub.mediaCategory || 'Media')}</div>
                </div>
                ${statusChipHtml(sub.status)}
              </div>
            ` : ''}
            <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
              <a class="btn mint" href="#/contribute/mine">View My Contributions</a>
              <button type="button" class="btn ghost" id="cc-media-another">Submit another Media item</button>
              <a class="btn ghost" href="#/media">Back to Media &amp; News</a>
            </div>
          </section>
        </main>
      </div>
    `;
  }

  const cats = [
    ['trailer', 'Submit a Trailer', 'PVs, teasers, OP previews'],
    ['news', 'Submit Industry News', 'Announcements & updates'],
    ['podcast', 'Submit a Podcast', 'Show or episode entry'],
    ['release', 'Submit a Release', 'Episodes, films & volumes']
  ];

  const preview = mediaSummaryData();

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:920px">
        ${subNavHtml('media')}
        <div style="margin-bottom:20px">
          <div class="eyebrow">GROUP B · MEDIA &amp; NEWS CONTRIBUTIONS</div>
          <h1 class="h" style="font-size:32px;font-weight:800;margin-top:6px">Submit Media &amp; News</h1>
          <p class="muted" style="margin:6px 0 0;font-size:14px">Submit verified trailers, industry news tips, podcast shows or episodes, and release schedule updates.</p>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-bottom:22px">
          ${cats.map(([k, title, sub]) => `
            <button type="button" class="panel" data-media-cat="${k}" style="padding:14px;text-align:left;cursor:pointer;border-color:${mediaCategory === k ? '#2EF2A8' : '#252038'};background:${mediaCategory === k ? 'rgba(46,242,168,.08)' : '#141122'}">
              <div style="font-weight:700;font-size:14px;color:${mediaCategory === k ? '#2EF2A8' : '#F2F1F7'}">${esc(title)}</div>
              <div class="muted" style="font-size:12px;margin-top:4px">${esc(sub)}</div>
            </button>
          `).join('')}
        </div>

        <section class="panel" style="padding:24px">
          ${mediaPreviewMode ? `
            <div style="display:flex;flex-direction:column;gap:18px">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
                <div>
                  <div class="eyebrow">PREVIEW &amp; GUIDELINES</div>
                  <h2 class="h" style="font-size:22px;margin-top:4px">Review your submission</h2>
                </div>
                <button type="button" class="btn ghost sm" id="cc-media-edit-back">← Edit fields</button>
              </div>
              <div class="cc" style="flex-direction:column;align-items:stretch;gap:8px;padding:18px">
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <span class="chip mint-chip">${esc(preview.mediaCategoryLabel)}</span>
                  <span class="chip t-solid">Community Submitted</span>
                </div>
                <div style="font-weight:800;font-size:20px">${esc(preview.title)}</div>
                <div class="muted" style="font-size:13px">${esc(preview.subtitle)}</div>
                <p style="margin:6px 0 0;font-size:14px;color:#DAD8E6;line-height:1.55">${esc(preview.synopsis)}</p>
                <div class="muted" style="font-size:12px;margin-top:4px">Source: <b>${esc(preview.sourceName)}</b> — ${esc(preview.sourceUrl)}</div>
              </div>
              <label style="display:flex;gap:10px;align-items:flex-start;font-size:14px;cursor:pointer">
                <input id="cc-media-confirm" type="checkbox" ${mediaForm.guidelinesConfirmed ? 'checked' : ''} style="width:18px;height:18px;accent-color:#2EF2A8;margin-top:2px">
                <span>I confirm this submission contains accurate information, links to an official or reputable source, and follows Kanon Light's media &amp; news guidelines.</span>
              </label>
              <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:8px">
                <button type="button" class="btn ghost" id="cc-media-save-draft">Save Draft</button>
                <button type="button" class="btn mint" id="cc-media-submit-final" ${mediaForm.guidelinesConfirmed ? '' : 'disabled'}>Submit for Review</button>
              </div>
            </div>
          ` : `
            <div style="display:flex;flex-direction:column;gap:18px">
              ${mediaCategory === 'trailer' ? `
                <h2 class="h" style="font-size:20px">Trailer Details</h2>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px">
                  <div><label class="lbl">Trailer Title *</label><input class="in" data-mf="trailerTitle" placeholder="e.g. Official Main PV #2" value="${esc(mediaForm.trailerTitle)}">${mediaErrHtml('trailerTitle')}</div>
                  <div><label class="lbl">Related Anime / Manga Title *</label><input class="in" data-mf="trailerRelatedTitle" placeholder="e.g. Frieren: Beyond Journey's End" value="${esc(mediaForm.trailerRelatedTitle)}">${mediaErrHtml('trailerRelatedTitle')}</div>
                  <div><label class="lbl">Video Source URL *</label><input class="in" data-mf="trailerUrl" placeholder="https://www.youtube.com/watch?v=..." value="${esc(mediaForm.trailerUrl)}">${mediaErrHtml('trailerUrl')}</div>
                  <div><label class="lbl">Official Studio / Distributor Channel *</label><input class="in" data-mf="trailerChannel" placeholder="e.g. TOHO animation" value="${esc(mediaForm.trailerChannel)}">${mediaErrHtml('trailerChannel')}</div>
                  <div><label class="lbl">Trailer Type</label>
                    <select class="field" data-mf="trailerType">${['Teaser', 'Official PV', 'Character PV', 'Opening Preview', 'Announcement'].map((o) => `<option ${mediaForm.trailerType === o ? 'selected' : ''}>${o}</option>`).join('')}</select>
                  </div>
                  <div><label class="lbl">Language / Subtitles</label><input class="in" data-mf="trailerLang" value="${esc(mediaForm.trailerLang)}"></div>
                  <div><label class="lbl">Release / Publish Date</label><input type="date" class="in" data-mf="trailerDate" value="${esc(mediaForm.trailerDate)}"></div>
                  <div><label class="lbl">Thumbnail URL (optional)</label><input class="in" data-mf="trailerThumb" placeholder="https://..." value="${esc(mediaForm.trailerThumb)}"></div>
                </div>
                <div><label class="lbl">Description</label><textarea class="field" rows="3" data-mf="trailerDesc" placeholder="Key highlights, music preview, or context...">${esc(mediaForm.trailerDesc)}</textarea></div>
              ` : ''}

              ${mediaCategory === 'news' ? `
                <h2 class="h" style="font-size:20px">Industry News Tip</h2>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px">
                  <div><label class="lbl">Headline *</label><input class="in" data-mf="newsHeadline" placeholder="Concise, factual headline" value="${esc(mediaForm.newsHeadline)}">${mediaErrHtml('newsHeadline')}</div>
                  <div><label class="lbl">Category</label>
                    <select class="field" data-mf="newsCategory">${['Anime Adaptation', 'Casting', 'Staff', 'Industry', 'Event', 'Manga News'].map((o) => `<option ${mediaForm.newsCategory === o ? 'selected' : ''}>${o}</option>`).join('')}</select>
                  </div>
                  <div><label class="lbl">Primary Source URL *</label><input class="in" data-mf="newsUrl" placeholder="https://..." value="${esc(mediaForm.newsUrl)}">${mediaErrHtml('newsUrl')}</div>
                  <div><label class="lbl">Publisher / Outlet Name *</label><input class="in" data-mf="newsOutlet" placeholder="e.g. Natalie.mu, Official Site" value="${esc(mediaForm.newsOutlet)}">${mediaErrHtml('newsOutlet')}</div>
                  <div><label class="lbl">Related Titles (optional)</label><input class="in" data-mf="newsRelated" placeholder="e.g. Witch Hat Atelier" value="${esc(mediaForm.newsRelated)}"></div>
                  <div><label class="lbl">Publish Date</label><input type="date" class="in" data-mf="newsDate" value="${esc(mediaForm.newsDate)}"></div>
                  <div><label class="lbl">Featured Image URL (optional)</label><input class="in" data-mf="newsImage" placeholder="https://..." value="${esc(mediaForm.newsImage)}"></div>
                </div>
                <div><label class="lbl">Summary / Key Takeaways *</label><textarea class="field" rows="3" data-mf="newsSummary" placeholder="Summarize the verified facts...">${esc(mediaForm.newsSummary)}</textarea>${mediaErrHtml('newsSummary')}</div>
              ` : ''}

              ${mediaCategory === 'podcast' ? `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
                  <h2 class="h" style="font-size:20px">Podcast Submission</h2>
                  <div style="display:flex;gap:6px">
                    <button type="button" class="fil ${mediaPodcastMode === 'episode' ? 'on' : ''}" data-pod-mode="episode">Submit an Episode</button>
                    <button type="button" class="fil ${mediaPodcastMode === 'show' ? 'on' : ''}" data-pod-mode="show">Submit a Show</button>
                  </div>
                </div>
                ${mediaPodcastMode === 'show' ? `
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px">
                    <div><label class="lbl">Show Name *</label><input class="in" data-mf="podShowName" placeholder="e.g. Frame by Frame" value="${esc(mediaForm.podShowName)}">${mediaErrHtml('podShowName')}</div>
                    <div><label class="lbl">Host(s) *</label><input class="in" data-mf="podShowHosts" placeholder="e.g. Hana &amp; Kenji" value="${esc(mediaForm.podShowHosts)}">${mediaErrHtml('podShowHosts')}</div>
                    <div><label class="lbl">Category</label>
                      <select class="field" data-mf="podShowCategory">${['Weekly Anime', 'Manga & Light Novels', 'Industry Analysis', 'Creator Interviews', 'Music & OST'].map((o) => `<option ${mediaForm.podShowCategory === o ? 'selected' : ''}>${o}</option>`).join('')}</select>
                    </div>
                    <div><label class="lbl">Official Feed / Platform URL *</label><input class="in" data-mf="podShowUrl" placeholder="https://..." value="${esc(mediaForm.podShowUrl)}">${mediaErrHtml('podShowUrl')}</div>
                    <div><label class="lbl">Cover Art URL (optional)</label><input class="in" data-mf="podShowCover" placeholder="https://..." value="${esc(mediaForm.podShowCover)}"></div>
                    <div><label class="lbl">Language</label><input class="in" data-mf="podShowLang" value="${esc(mediaForm.podShowLang)}"></div>
                    <div><label class="lbl">Release Cadence</label><input class="in" data-mf="podShowCadence" value="${esc(mediaForm.podShowCadence)}"></div>
                  </div>
                  <div><label class="lbl">Description</label><textarea class="field" rows="3" data-mf="podShowDesc" placeholder="What does this podcast cover?">${esc(mediaForm.podShowDesc)}</textarea></div>
                ` : `
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px">
                    <div><label class="lbl">Episode Title *</label><input class="in" data-mf="podEpTitle" placeholder="e.g. Ep 42: Sakuga of the Season" value="${esc(mediaForm.podEpTitle)}">${mediaErrHtml('podEpTitle')}</div>
                    <div><label class="lbl">Podcast Show Name *</label><input class="in" data-mf="podEpShow" placeholder="e.g. Sakuga Bench" value="${esc(mediaForm.podEpShow)}">${mediaErrHtml('podEpShow')}</div>
                    <div><label class="lbl">Audio / Episode Source URL *</label><input class="in" data-mf="podEpUrl" placeholder="https://..." value="${esc(mediaForm.podEpUrl)}">${mediaErrHtml('podEpUrl')}</div>
                    <div><label class="lbl">Episode #</label><input class="in" data-mf="podEpNum" placeholder="e.g. 42" value="${esc(mediaForm.podEpNum)}"></div>
                    <div><label class="lbl">Duration</label><input class="in" data-mf="podEpDuration" placeholder="e.g. 48:20" value="${esc(mediaForm.podEpDuration)}"></div>
                    <div><label class="lbl">Publish Date</label><input type="date" class="in" data-mf="podEpDate" value="${esc(mediaForm.podEpDate)}"></div>
                    <div><label class="lbl">Guests (optional)</label><input class="in" data-mf="podEpGuests" placeholder="Guest names" value="${esc(mediaForm.podEpGuests)}"></div>
                  </div>
                  <div><label class="lbl">Show Notes / Summary</label><textarea class="field" rows="3" data-mf="podEpNotes" placeholder="Topics and timestamps...">${esc(mediaForm.podEpNotes)}</textarea></div>
                `}
              ` : ''}

              ${mediaCategory === 'release' ? `
                <h2 class="h" style="font-size:20px">Release Schedule Entry</h2>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px">
                  <div><label class="lbl">Title *</label><input class="in" data-mf="relTitle" placeholder="e.g. Dandadan" value="${esc(mediaForm.relTitle)}">${mediaErrHtml('relTitle')}</div>
                  <div><label class="lbl">Media Type</label>
                    <select class="field" data-mf="relMediaType">${['Anime Episode', 'Movie', 'Manga Volume', 'Light Novel', 'Blu-ray', 'Game'].map((o) => `<option ${mediaForm.relMediaType === o ? 'selected' : ''}>${o}</option>`).join('')}</select>
                  </div>
                  <div><label class="lbl">Episode or Volume #</label><input class="in" data-mf="relNumber" placeholder="e.g. Ep 12 or Vol. 15" value="${esc(mediaForm.relNumber)}"></div>
                  <div><label class="lbl">Release Date &amp; Time / Region *</label><input class="in" data-mf="relDateTime" placeholder="e.g. 2026-12-18 23:00 JST" value="${esc(mediaForm.relDateTime)}">${mediaErrHtml('relDateTime')}</div>
                  <div><label class="lbl">Platform / Publisher *</label><input class="in" data-mf="relPlatform" placeholder="e.g. Crunchyroll / Yen Press" value="${esc(mediaForm.relPlatform)}">${mediaErrHtml('relPlatform')}</div>
                  <div><label class="lbl">Official Announcement Source URL *</label><input class="in" data-mf="relUrl" placeholder="https://..." value="${esc(mediaForm.relUrl)}">${mediaErrHtml('relUrl')}</div>
                </div>
                <div><label class="lbl">Notes (optional)</label><textarea class="field" rows="2" data-mf="relNotes" placeholder="Simulcast details, delay notice, or edition info...">${esc(mediaForm.relNotes)}</textarea></div>
              ` : ''}

              <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:8px;border-top:1px solid #221E33">
                <button type="button" class="btn ghost" id="cc-media-save-draft">Save Draft</button>
                <button type="button" class="btn mint" id="cc-media-preview-btn">Preview &amp; Guidelines →</button>
              </div>
            </div>
          `}
        </section>
      </main>
    </div>
  `;
}

function renderMyContributions() {
  const me = store.state.user?.username || 'jail';
  const all = store.getContributions().filter((s) => s.contributor === me || s.contributor === 'jail');
  const categories = ['All', 'Catalog', 'Trailers', 'Industry News', 'Podcasts', 'Releases'];
  const statuses = ['All', 'DRAFT', 'SUBMITTED', 'PENDING', 'IN REVIEW', 'UNDER REVIEW', 'CHANGES REQUESTED', 'NEEDS MORE INFORMATION', 'APPROVED', 'PUBLISHED', 'REJECTED', 'DUPLICATE'];

  let list = all;
  if (mineCategory !== 'All') {
    list = list.filter((s) => {
      if (mineCategory === 'Catalog') return s.mediaGroup !== 'media';
      return s.mediaCategory === mineCategory;
    });
  }
  if (mineFilter !== 'All') {
    list = list.filter((s) => s.status === mineFilter);
  }
  if (mineSort === 'status') list = [...list].sort((a, b) => a.status.localeCompare(b.status));
  else list = [...list].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('mine')}
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:20px">
          <div>
            <div class="eyebrow">CONTRIBUTOR DASHBOARD</div>
            <h1 class="h" style="font-size:34px;font-weight:800;margin-top:6px">My Contributions</h1>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <a class="btn mint" href="#/contribute/submit">+ Submit a Title</a>
            <a class="btn ghost" href="#/contribute/media">+ Submit Media &amp; News</a>
          </div>
        </div>

        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">
          ${categories.map((c) => `<button type="button" class="fil ${mineCategory === c ? 'on' : ''}" data-mine-cat="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>

        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:20px">
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            <span class="muted" style="font-size:12px;font-weight:700;margin-right:4px">Status:</span>
            <select id="cc-mine-status" class="field" style="width:auto">
              ${statuses.map((f) => `<option value="${esc(f)}" ${mineFilter === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}
            </select>
          </div>
          <select id="cc-mine-sort" class="field" style="width:auto">
            <option value="submitted" ${mineSort === 'submitted' ? 'selected' : ''}>Recently submitted</option>
            <option value="status" ${mineSort === 'status' ? 'selected' : ''}>Status</option>
          </select>
        </div>

        <div style="display:flex;flex-direction:column;gap:12px">
          ${list.length ? list.map((s) => `
            <a href="#/contribute/submission/${esc(s.id)}" class="panel" style="padding:18px;display:flex;flex-wrap:wrap;gap:16px;align-items:center">
              <div class="mini ${s.mediaGroup === 'media' ? 'g3' : 'g1'}" style="width:48px;height:68px">${esc(s.title.slice(0, 2).toUpperCase())}</div>
              <div style="flex:1 1 240px;min-width:0">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                  <span style="font-weight:700;font-size:17px">${esc(s.title)}</span>
                  ${s.mediaCategory ? `<span class="chip t-none">${esc(s.mediaCategory)}</span>` : ''}
                </div>
                <div class="muted" style="font-size:13px;margin-top:4px">${esc(s.id)} · ${esc(s.mediaType)} · Submitted ${esc(s.submittedAt)} · Updated ${esc(s.updatedAt)}</div>
                ${s.adminFeedback?.length ? `<div style="font-size:12px;color:#F5AA74;margin-top:6px">Moderator note available</div>` : ''}
              </div>
              ${statusChipHtml(s.status)}
            </a>
          `).join('') : `<div class="panel muted" style="text-align:center;padding:36px">You haven't contributed anything in this category yet.</div>`}
        </div>
      </main>
    </div>
  `;
}

function renderSubmissionDetail(subId) {
  const s = store.getContribution(subId);
  if (!s) {
    return `<div style="min-height:100vh;background:#0B0A12">${headerHtml('explore')}<main class="wrap" style="padding-top:40px"><a class="btn mint" href="#/contribute/mine">Back to My Contributions</a></main></div>`;
  }

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:920px">
        ${subNavHtml('mine')}
        <div style="margin-bottom:18px"><a href="#/contribute/mine" class="muted" style="font-size:14px;font-weight:600">← Back to My Contributions</a></div>

        <section class="panel" style="margin-bottom:20px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:14px">
            <div>
              <div class="muted" style="font-size:13px">${esc(s.id)} · ${esc(s.mediaType)} · by @${esc(s.contributor)}</div>
              <h1 class="h" style="font-size:32px;font-weight:800;margin-top:4px">${esc(s.title)}</h1>
              ${s.nativeTitle ? `<div class="muted" style="font-size:14px;margin-top:4px">${esc(s.nativeTitle)}</div>` : ''}
            </div>
            ${statusChipHtml(s.status)}
          </div>
          <p style="margin:0 0 16px;color:#DAD8E6;line-height:1.6">${esc(s.synopsis)}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${(s.genres || []).map((g) => `<span class="chip t-none">${esc(g)}</span>`).join('')}
          </div>
        </section>

        ${s.adminFeedback?.length ? `
          <section class="panel" style="margin-bottom:20px;border-color:rgba(245,170,116,.5)">
            <h2 class="h" style="font-size:19px;margin-bottom:10px;color:#F5AA74">Moderator Feedback</h2>
            ${s.adminFeedback.map((f) => `
              <div class="cc" style="flex-direction:column;align-items:stretch;gap:4px;margin-bottom:8px">
                <div style="font-size:13px"><b>${esc(f.by)}</b> <span class="muted">· ${esc(f.when)}</span></div>
                <div style="font-size:14px;color:#DAD8E6">${esc(f.note)}</div>
              </div>
            `).join('')}
            ${s.status === 'CHANGES REQUESTED' ? `<button type="button" class="btn mint sm" id="cc-update-sub-btn" data-sub-id="${esc(s.id)}" style="margin-top:8px">Update Submission</button>` : ''}
          </section>
        ` : ''}

        <section class="panel">
          <h2 class="h" style="font-size:19px;margin-bottom:16px">Submission Timeline</h2>
          <div class="cc-timeline">
            ${(s.history || []).map((h) => `
              <div class="cc-tl-item">
                <div style="font-weight:700;font-size:15px">${esc(h.label)}</div>
                <div class="muted" style="font-size:12px;margin-top:2px">${esc(h.when)} — ${esc(h.note)}</div>
              </div>
            `).join('')}
          </div>
        </section>
      </main>
    </div>
  `;
}

function renderModerationQueue() {
  const all = store.getContributions();
  const filters = ['All', 'PENDING', 'IN REVIEW', 'CHANGES REQUESTED', 'APPROVED', 'REJECTED', 'DUPLICATE'];
  const list = modFilter === 'All' ? all : all.filter((s) => s.status === modFilter);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('explore')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${subNavHtml('moderation')}
        <div style="margin-bottom:20px">
          <div class="eyebrow">MODERATION WORKSPACE</div>
          <h1 class="h" style="font-size:34px;font-weight:800;margin-top:6px">Contribution Review Queue</h1>
          <p class="muted" style="margin:6px 0 0;font-size:14px">Review submitted metadata, verify sources, and approve or request corrections (mock moderation state).</p>
        </div>

        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:20px">
          ${filters.map((f) => `<button type="button" class="fil ${modFilter === f ? 'on' : ''}" data-mod-filter="${esc(f)}">${esc(f)}</button>`).join('')}
        </div>

        <div style="display:flex;flex-direction:column;gap:12px">
          ${list.map((s) => {
            const dupMatch = TITLES.some((t) => s.title.toLowerCase().includes(t.title.toLowerCase()));
            return `
              <div class="panel" style="padding:18px;display:flex;flex-wrap:wrap;gap:16px;align-items:center">
                <div style="flex:1 1 260px;min-width:0">
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                    <span style="font-weight:700;font-size:17px">${esc(s.title)}</span>
                    ${dupMatch ? `<span class="chip t-warn">Potential duplicate</span>` : ''}
                  </div>
                  <div class="muted" style="font-size:13px;margin-top:4px">${esc(s.id)} · ${esc(s.mediaType)} · Contributor: @${esc(s.contributor)} · ${esc(s.submittedAt)}</div>
                </div>
                ${statusChipHtml(s.status)}
                <button type="button" class="btn ghost sm" data-mod-review="${esc(s.id)}">Review</button>
              </div>
            `;
          }).join('')}
        </div>
      </main>
    </div>
  `;
}

export function bindContribute(root, rerender) {
  // Restore draft
  root.querySelector('#cc-restore-draft')?.addEventListener('click', () => {
    if (store.state.contributionDraft) {
      form = structuredClone(store.state.contributionDraft);
      dupSearched = true;
      wizardStep = 1;
      location.hash = '#/contribute/submit';
      showToast('Draft restored');
    }
  });

  // Duplicate search
  root.querySelector('#cc-dup-search-btn')?.addEventListener('click', () => {
    dupQuery = root.querySelector('#cc-dup-input')?.value || '';
    dupSearched = true;
    rerender();
  });
  root.querySelector('#cc-dup-continue')?.addEventListener('click', () => {
    if (dupQuery.trim() && !form.officialTitle) form.officialTitle = dupQuery.trim();
    wizardStep = 1;
    rerender();
  });

  // Stepper navigation
  root.querySelectorAll('[data-wstep]').forEach((b) => {
    b.addEventListener('click', () => {
      wizardStep = Number(b.dataset.wstep);
      rerender();
    });
  });

  root.querySelector('#cc-restart-btn')?.addEventListener('click', () => {
    form = emptyForm();
    dupQuery = '';
    dupSearched = false;
    editingSubmissionId = null;
    wizardStep = 0;
    rerender();
  });

  const saveDraft = () => {
    store.update((s) => { s.contributionDraft = structuredClone(form); });
    showToast('Draft saved locally');
  };
  root.querySelector('#cc-save-draft-btn')?.addEventListener('click', saveDraft);
  root.querySelector('#cc-save-draft-btn2')?.addEventListener('click', saveDraft);

  // Step 1
  root.querySelectorAll('[data-cc-media]').forEach((b) => {
    b.addEventListener('click', () => { form.mediaType = b.dataset.ccMedia; rerender(); });
  });
  root.querySelector('#cc-country')?.addEventListener('change', (e) => { form.country = e.target.value; });
  root.querySelector('#cc-lang')?.addEventListener('change', (e) => { form.language = e.target.value; });

  // Step 2
  root.querySelector('#cc-official')?.addEventListener('input', (e) => { form.officialTitle = e.target.value; });
  root.querySelector('#cc-native')?.addEventListener('input', (e) => { form.nativeTitle = e.target.value; });
  root.querySelector('#cc-english')?.addEventListener('input', (e) => { form.englishTitle = e.target.value; });
  root.querySelector('#cc-romanized')?.addEventListener('input', (e) => { form.romanizedTitle = e.target.value; });
  root.querySelector('#cc-alt-add')?.addEventListener('click', () => {
    const val = root.querySelector('#cc-alt-in')?.value.trim();
    if (val) { form.altTitles.push(val); rerender(); }
  });
  root.querySelectorAll('[data-remove-alt]').forEach((b) => {
    b.addEventListener('click', () => { form.altTitles.splice(Number(b.dataset.removeAlt), 1); rerender(); });
  });

  // Step 3 details
  root.querySelectorAll('[data-det]').forEach((el) => {
    const ev = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(ev, () => { form.details[el.dataset.det] = el.value; });
  });

  // Step 4 classification & relations
  root.querySelector('#cc-synopsis')?.addEventListener('input', (e) => { form.synopsis = e.target.value; });
  root.querySelector('#cc-demo')?.addEventListener('change', (e) => { form.demographic = e.target.value; });
  root.querySelector('#cc-genre-pick')?.addEventListener('change', (e) => {
    if (e.target.value && !form.genres.includes(e.target.value)) { form.genres.push(e.target.value); rerender(); }
  });
  root.querySelector('#cc-theme-pick')?.addEventListener('change', (e) => {
    if (e.target.value && !form.themes.includes(e.target.value)) { form.themes.push(e.target.value); rerender(); }
  });
  root.querySelectorAll('[data-rm-genre]').forEach((b) => b.addEventListener('click', () => { form.genres.splice(Number(b.dataset.rmGenre), 1); rerender(); }));
  root.querySelectorAll('[data-rm-theme]').forEach((b) => b.addEventListener('click', () => { form.themes.splice(Number(b.dataset.rmTheme), 1); rerender(); }));
  root.querySelector('#cc-rel-add')?.addEventListener('click', () => {
    const tid = root.querySelector('#cc-rel-title')?.value;
    const rel = root.querySelector('#cc-rel-type')?.value;
    if (tid) { form.relatedWorks.push({ titleId: tid, relation: rel }); rerender(); }
  });
  root.querySelectorAll('[data-rm-rel]').forEach((b) => b.addEventListener('click', () => { form.relatedWorks.splice(Number(b.dataset.rmRel), 1); rerender(); }));

  // Step 5 artwork
  root.querySelector('#cc-mock-upload')?.addEventListener('click', () => {
    form.artwork.name = (form.officialTitle || 'title').toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_cover.jpg';
    rerender();
  });
  root.querySelector('#cc-mock-remove')?.addEventListener('click', () => { form.artwork.name = ''; rerender(); });
  root.querySelector('#cc-aw-url')?.addEventListener('input', (e) => { form.artwork.sourceUrl = e.target.value; });
  root.querySelector('#cc-aw-attr')?.addEventListener('input', (e) => { form.artwork.attribution = e.target.value; });
  root.querySelector('#cc-aw-confirm')?.addEventListener('change', (e) => { form.artwork.confirmed = e.target.checked; });

  // Step 6 sources
  root.querySelectorAll('[data-src]').forEach((el) => {
    const [idx, key] = el.dataset.src.split(':');
    const ev = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(ev, () => { form.sources[Number(idx)][key] = el.value; });
  });
  root.querySelector('#cc-add-src')?.addEventListener('click', () => {
    form.sources.push({ title: '', url: '', type: 'Official publisher website', supports: '' });
    rerender();
  });
  root.querySelectorAll('[data-rm-src]').forEach((b) => b.addEventListener('click', () => { form.sources.splice(Number(b.dataset.rmSrc), 1); rerender(); }));
  root.querySelector('#cc-notes')?.addEventListener('input', (e) => { form.notes = e.target.value; });
  root.querySelector('#cc-acc-confirm')?.addEventListener('change', (e) => { form.accuracyConfirmed = e.target.checked; });

  // Step 7 final submit
  root.querySelector('#cc-final-submit-btn')?.addEventListener('click', () => {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <span class="eyebrow">Confirm Submission</span>
        <button type="button" class="btn ghost sm" data-close-modal>Cancel</button>
      </div>
      <h3 class="h" style="font-size:20px;margin-bottom:8px">${esc(form.officialTitle)}</h3>
      <p class="muted" style="margin:0 0 18px;font-size:14px;line-height:1.55">Your contribution is ready for review. Our moderation team will verify the information before it becomes part of the official Kanon Light catalog.</p>
      <button type="button" class="btn mint" id="cc-confirm-send" style="width:100%">Confirm &amp; Submit</button>
    `, (m, close) => {
      m.querySelector('#cc-confirm-send')?.addEventListener('click', () => {
        const me = store.state.user?.username || 'jail';
        if (editingSubmissionId) {
          const existing = store.getContribution(editingSubmissionId);
          store.update((s) => {
            s.contributionsPatches[editingSubmissionId] = {
              title: form.officialTitle,
              nativeTitle: form.nativeTitle,
              synopsis: form.synopsis,
              status: 'PENDING',
              updatedAt: 'Just now',
              history: [...(existing?.history || []), { label: 'Changes submitted', when: 'Just now', note: 'Updated and resubmitted for review.' }]
            };
          });
          lastSubmittedId = editingSubmissionId;
          editingSubmissionId = null;
        } else {
          const newId = 'SUB-' + Math.floor(1050 + Math.random() * 900);
          const entry = {
            id: newId,
            title: form.officialTitle,
            nativeTitle: form.nativeTitle,
            englishTitle: form.englishTitle,
            romanizedTitle: form.romanizedTitle,
            altTitles: [...form.altTitles],
            mediaType: form.mediaType,
            country: form.country,
            language: form.language,
            status: 'PENDING',
            contributor: me,
            submittedAt: 'Just now',
            updatedAt: 'Just now',
            timestamp: Date.now(),
            details: { ...form.details },
            genres: [...form.genres],
            themes: [...form.themes],
            demographic: form.demographic,
            synopsis: form.synopsis || 'Pending synopsis.',
            relatedWorks: [...form.relatedWorks],
            artwork: { ...form.artwork },
            sources: [...form.sources],
            notes: form.notes,
            adminFeedback: [],
            history: [{ label: 'Submitted for review', when: 'Just now', note: 'Entered moderation queue.' }]
          };
          store.update((s) => {
            s.contributionsCustom.unshift(entry);
            s.contributionDraft = null;
          });
          lastSubmittedId = newId;
        }
        wizardStep = 8;
        close();
        rerender();
      });
    });
  });

  // Group B — Media & News Contributions
  root.querySelectorAll('[data-media-cat]').forEach((b) => {
    b.addEventListener('click', () => {
      mediaCategory = b.dataset.mediaCat;
      mediaPreviewMode = false;
      mediaErrors = {};
      location.hash = `#/contribute/media/${mediaCategory}`;
    });
  });

  root.querySelectorAll('[data-pod-mode]').forEach((b) => {
    b.addEventListener('click', () => {
      mediaPodcastMode = b.dataset.podMode;
      mediaErrors = {};
      rerender();
    });
  });

  root.querySelectorAll('[data-mf]').forEach((el) => {
    el.addEventListener('input', () => {
      mediaForm[el.dataset.mf] = el.value;
      if (mediaErrors[el.dataset.mf]) delete mediaErrors[el.dataset.mf];
    });
    el.addEventListener('change', () => {
      mediaForm[el.dataset.mf] = el.value;
    });
  });

  root.querySelector('#cc-media-preview-btn')?.addEventListener('click', () => {
    mediaErrors = validateMediaForm();
    if (Object.keys(mediaErrors).length) {
      showToast('Please fix the highlighted fields before previewing.');
      rerender();
      return;
    }
    mediaPreviewMode = true;
    rerender();
  });

  root.querySelector('#cc-media-edit-back')?.addEventListener('click', () => {
    mediaPreviewMode = false;
    rerender();
  });

  root.querySelector('#cc-media-confirm')?.addEventListener('change', (e) => {
    mediaForm.guidelinesConfirmed = e.target.checked;
    const btn = root.querySelector('#cc-media-submit-final');
    if (btn) btn.disabled = !mediaForm.guidelinesConfirmed;
  });

  const saveMediaSubmission = (status) => {
    const sum = mediaSummaryData();
    const newId = `SUB-MN-${Math.floor(1000 + Math.random() * 9000)}`;
    const entry = {
      id: newId,
      mediaGroup: 'media',
      mediaCategory: sum.mediaCategoryLabel,
      mediaType: sum.mediaType,
      title: sum.title,
      nativeTitle: sum.subtitle,
      contributor: store.state.user?.username || 'jail',
      status,
      submittedAt: status === 'DRAFT' ? 'Draft' : 'Just now',
      updatedAt: 'Just now',
      timestamp: Date.now(),
      genres: [sum.mediaCategoryLabel, 'Community Submitted'],
      synopsis: sum.synopsis,
      sources: sum.sourceUrl ? [{ title: sum.sourceName, url: sum.sourceUrl, type: 'Primary media source', supports: sum.mediaType }] : [],
      adminFeedback: [],
      history: [{
        label: status === 'DRAFT' ? 'Saved as draft' : 'Submitted for review',
        when: 'Just now',
        note: status === 'DRAFT' ? 'Saved in My Contributions.' : 'Entered Media & News moderation queue.'
      }]
    };
    store.update((s) => {
      s.contributionsCustom.unshift(entry);
    });
    return newId;
  };

  root.querySelector('#cc-media-save-draft')?.addEventListener('click', () => {
    saveMediaSubmission('DRAFT');
    showToast('Media draft saved to My Contributions.');
    mediaPreviewMode = false;
    mediaForm = emptyMediaForm();
    location.hash = '#/contribute/mine';
  });

  root.querySelector('#cc-media-submit-final')?.addEventListener('click', () => {
    if (!mediaForm.guidelinesConfirmed) return;
    mediaSubmittedId = saveMediaSubmission('SUBMITTED');
    mediaPreviewMode = false;
    mediaForm = emptyMediaForm();
    showToast('Media & News contribution submitted!');
    rerender();
  });

  root.querySelector('#cc-media-another')?.addEventListener('click', () => {
    mediaSubmittedId = null;
    mediaPreviewMode = false;
    mediaErrors = {};
    rerender();
  });

  // My Contributions filters
  root.querySelectorAll('[data-mine-cat]').forEach((b) => b.addEventListener('click', () => { mineCategory = b.dataset.mineCat; rerender(); }));
  root.querySelectorAll('[data-mine-filter]').forEach((b) => b.addEventListener('click', () => { mineFilter = b.dataset.mineFilter; rerender(); }));
  root.querySelector('#cc-mine-status')?.addEventListener('change', (e) => { mineFilter = e.target.value; rerender(); });
  root.querySelector('#cc-mine-sort')?.addEventListener('change', (e) => { mineSort = e.target.value; rerender(); });

  // Update submission from Detail
  root.querySelector('#cc-update-sub-btn')?.addEventListener('click', (e) => {
    const s = store.getContribution(e.currentTarget.dataset.subId);
    if (!s) return;
    form = {
      ...emptyForm(),
      mediaType: s.mediaType,
      officialTitle: s.title,
      nativeTitle: s.nativeTitle || '',
      synopsis: s.synopsis || '',
      genres: [...(s.genres || [])],
      sources: s.sources?.length ? structuredClone(s.sources) : emptyForm().sources,
      accuracyConfirmed: true
    };
    editingSubmissionId = s.id;
    dupSearched = true;
    wizardStep = 2;
    location.hash = '#/contribute/submit';
  });

  // Moderation queue
  root.querySelectorAll('[data-mod-filter]').forEach((b) => b.addEventListener('click', () => { modFilter = b.dataset.modFilter; rerender(); }));
  root.querySelectorAll('[data-mod-review]').forEach((b) => {
    b.addEventListener('click', () => {
      const s = store.getContribution(b.dataset.modReview);
      if (!s) return;
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
          <span class="chip t-master">Reviewing ${esc(s.id)}</span>
          <button type="button" class="btn ghost sm" data-close-modal>Close</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px">
          <div>
            <label class="lbl">Normalize title</label>
            <input id="mod-norm-title" class="in" value="${esc(s.title)}">
          </div>
          <div class="muted" style="font-size:13px">${esc(s.mediaType)} · Contributor: @${esc(s.contributor)} · Sources: ${s.sources?.length || 0}</div>
          <div>
            <label class="lbl">Moderation note / feedback</label>
            <textarea id="mod-note-in" class="field" rows="3" placeholder="Explain approval, requested changes, or rejection reason..."></textarea>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <button type="button" class="btn mint sm" id="mod-act-approve">Approve</button>
            <button type="button" class="btn ghost sm" id="mod-act-changes">Request Changes</button>
            <button type="button" class="btn ghost sm" id="mod-act-dup">Mark Duplicate</button>
            <button type="button" class="btn ghost sm" id="mod-act-reject" style="color:#F07478">Reject</button>
          </div>
        </div>
      `, (m, close) => {
        const applyMod = (nextStatus, label) => {
          const normTitle = m.querySelector('#mod-norm-title')?.value.trim() || s.title;
          const note = m.querySelector('#mod-note-in')?.value.trim() || `Status updated to ${nextStatus}.`;
          store.update((st) => {
            st.contributionsPatches[s.id] = {
              title: normTitle,
              status: nextStatus,
              updatedAt: 'Just now',
              adminFeedback: [...(s.adminFeedback || []), { by: 'Moderator', when: 'Just now', note }],
              history: [...(s.history || []), { label, when: 'Just now', note }]
            };
          });
          close();
          showToast(`${s.id}: ${nextStatus}`);
        };
        m.querySelector('#mod-act-approve')?.addEventListener('click', () => applyMod('APPROVED', 'Approved & added to catalog (mock)'));
        m.querySelector('#mod-act-changes')?.addEventListener('click', () => applyMod('CHANGES REQUESTED', 'Changes requested'));
        m.querySelector('#mod-act-dup')?.addEventListener('click', () => applyMod('DUPLICATE', 'Marked as Duplicate'));
        m.querySelector('#mod-act-reject')?.addEventListener('click', () => applyMod('REJECTED', 'Rejected'));
      });
    });
  });
}
