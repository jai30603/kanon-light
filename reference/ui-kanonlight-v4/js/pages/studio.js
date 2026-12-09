import { store, showToast } from '../store.js';
import { headerHtml, esc } from '../components.js';

const STUDIO_FORMATS = [
  { id: 'Manga', cat: 'comic' },
  { id: 'Manhwa', cat: 'comic' },
  { id: 'Manhua', cat: 'comic' },
  { id: 'Comic', cat: 'comic' },
  { id: 'Graphic Novel', cat: 'comic' },
  { id: 'Light Novel', cat: 'novel' },
  { id: 'Web Novel', cat: 'novel' },
  { id: 'Novel', cat: 'novel' },
  { id: 'Animated Series', cat: 'animated' }
];

let createStep = 0; // 0 = format select, 1..5 = steps
let createDraft = {
  format: 'Manga',
  category: 'comic',
  title: '',
  altTitle: '',
  tagline: '',
  synopsis: '',
  creationType: 'Original Creation',
  sourceUniverse: '',
  fanRightsConfirmed: false,
  language: 'English',
  genres: ['Fantasy'],
  coverName: '',
  coverConfirmed: false,
  credits: [{ role: 'Author & Artist', name: 'jail' }],
  pubStatus: 'Ongoing',
  visibility: 'Public',
  ageClass: 'All Ages',
  warnings: ''
};

let activeChapterIdx = 0;
let analyticsRange = '30d';

function studioNavHtml(active) {
  const tabs = [
    ['overview', 'Overview', '#/studio'],
    ['works', 'My Works', '#/studio/works'],
    ['create', 'Create New', '#/studio/create'],
    ['drafts', 'Drafts', '#/studio/drafts'],
    ['published', 'Published', '#/studio/published'],
    ['analytics', 'Analytics', '#/studio/analytics'],
    ['profile', 'Creator Profile', '#/studio/profile'],
    ['settings', 'Settings', '#/studio/settings']
  ];
  return `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:24px">
      <nav class="sub" aria-label="Kanon Studio">
        ${tabs.map(([k, lbl, href]) => `<a class="${active === k ? 'on' : ''}" href="${href}">${lbl}</a>`).join('')}
      </nav>
      <a class="btn ghost sm" href="#/canonverse">Open Canonverse →</a>
    </div>
  `;
}

function getMyWorks() {
  const me = store.state.user?.username || 'jail';
  return store.getAllWorks().filter((w) => w.creator === me);
}

export function hasUnsavedStudioWork() {
  return createStep > 0 || createDraft.title.trim().length > 0 || createDraft.synopsis.trim().length > 0;
}

export function renderStudio(sub = 'overview', param = null) {
  if (sub === 'works') return renderWorksList('all');
  if (sub === 'drafts') return renderWorksList('drafts');
  if (sub === 'published') return renderWorksList('published');
  if (sub === 'create') return renderCreateWizard();
  if (sub === 'manage' && param) return renderContentManager(param);
  if (sub === 'analytics') return renderAnalytics();
  if (sub === 'profile') return renderStudioCreatorProfile();
  if (sub === 'settings') return renderStudioSettings();
  return renderStudioDashboard();
}

function renderStudioDashboard() {
  const works = getMyWorks();
  const published = works.filter((w) => w.workStatus === 'Published');
  const drafts = works.filter((w) => w.workStatus !== 'Published');
  const totalReads = works.reduce((acc, w) => acc + (w.reads || 0), 0);
  const followers = works.reduce((acc, w) => acc + (w.followers || 0), 0);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;display:flex;flex-direction:column;gap:28px">
        ${studioNavHtml('overview')}

        <section class="studio-hero">
          <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:center;justify-content:space-between">
            <div style="max-width:600px">
              <div class="eyebrow">CREATOR WORKSPACE</div>
              <h1 class="h" style="font-size:34px;font-weight:800;margin-top:6px">WELCOME TO KANON STUDIO</h1>
              <p class="muted" style="margin:8px 0 0;font-size:15px;line-height:1.55">Your ideas become stories here. Create, organize, and share your worlds with the Kanon Light community.</p>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap">
              <a class="btn mint" href="#/studio/create">+ Create New Work</a>
              ${drafts[0] ? `<a class="btn ghost" href="#/studio/manage/${esc(drafts[0].id)}">Continue Draft</a>` : ''}
            </div>
          </div>

          <div style="display:flex;gap:32px;flex-wrap:wrap;margin-top:22px;padding-top:18px;border-top:1px solid #221E33">
            <div class="stat"><div class="n">${works.length}</div><div class="l">Total Works</div></div>
            <div class="stat"><div class="n" style="color:#2EF2A8">${published.length}</div><div class="l">Published</div></div>
            <div class="stat"><div class="n">${drafts.length}</div><div class="l">Drafts</div></div>
            <div class="stat"><div class="n">${totalReads.toLocaleString('en-US')}</div><div class="l">Reads / Views</div></div>
            <div class="stat"><div class="n">${followers}</div><div class="l">Followers</div></div>
          </div>
        </section>

        <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start">
          <section style="flex:2 1 560px;min-width:0;display:flex;flex-direction:column;gap:14px">
            <div class="sec"><h2 class="h" style="font-size:22px">My Works</h2><a href="#/studio/works" class="muted" style="font-size:13px;font-weight:600">View all</a></div>
            ${works.map((w) => workManageRowHtml(w)).join('')}
          </section>

          <aside style="flex:1 1 280px;max-width:360px;min-width:250px;display:flex;flex-direction:column;gap:16px">
            <div class="panel">
              <h2 class="h" style="font-size:18px;margin-bottom:12px">Recent Activity &amp; Moderation</h2>
              <div style="display:flex;flex-direction:column;gap:10px;font-size:13px">
                <div class="cc"><span class="chip mint-chip">Published</span><span style="flex:1">Chapter 1 of <b>Leaves Before the Storm</b> is live in Canonverse.</span></div>
                <div class="cc"><span class="chip t-none">Draft</span><span style="flex:1"><b>Glass Horizon</b> saved as draft.</span></div>
              </div>
            </div>
            <div class="panel">
              <h2 class="h" style="font-size:18px;margin-bottom:8px">Your creative journey on Kanon Light</h2>
              <div class="muted" style="font-size:13px;line-height:1.5">Creator milestones and recognition details will connect here when the reward policy is finalized.</div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  `;
}

function workManageRowHtml(w) {
  const isPub = w.workStatus === 'Published';
  const count = w.category === 'animated'
    ? `${w.seasons?.reduce((a, s) => a + s.episodes.length, 0) || 0} episodes`
    : `${w.chapters?.length || 0} chapters`;

  return `
    <div class="panel" style="padding:18px;display:flex;flex-wrap:wrap;gap:16px;align-items:center">
      <div class="mini ${w.g}" style="width:50px;height:70px">${esc(w.ini)}</div>
      <div style="flex:1 1 220px;min-width:0">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span style="font-weight:700;font-size:16px">${esc(w.title)}</span>
          <span class="chip ${isPub ? 'mint-chip' : 't-none'}" style="height:22px;font-size:11px">${esc(w.workStatus)}</span>
        </div>
        <div class="muted" style="font-size:13px;margin-top:4px">${esc(w.format)} · ${esc(w.creationType)} · ${count} · Updated ${esc(w.updatedAt)}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn mint sm" href="#/studio/manage/${esc(w.id)}">Manage Content</a>
        ${isPub ? `<a class="btn ghost sm" href="#/canonverse/work/${esc(w.id)}">View in Canonverse</a>` : ''}
        <button type="button" class="btn ghost sm" data-toggle-pub="${esc(w.id)}">${isPub ? 'Unpublish' : 'Publish'}</button>
      </div>
    </div>
  `;
}

function renderWorksList(mode) {
  const all = getMyWorks();
  const list = mode === 'drafts'
    ? all.filter((w) => w.workStatus !== 'Published')
    : mode === 'published'
      ? all.filter((w) => w.workStatus === 'Published')
      : all;

  const title = mode === 'drafts' ? 'Drafts' : mode === 'published' ? 'Published Works' : 'My Works';

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${studioNavHtml(mode === 'all' ? 'works' : mode)}
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;flex-wrap:wrap;gap:12px">
          <h1 class="h" style="font-size:30px;font-weight:800">${title} (${list.length})</h1>
          <a class="btn mint" href="#/studio/create">+ Create New Work</a>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px">
          ${list.length ? list.map((w) => workManageRowHtml(w)).join('') : `<div class="panel muted" style="text-align:center;padding:36px">No works in this view yet.</div>`}
        </div>
      </main>
    </div>
  `;
}

function renderCreateWizard() {
  const stepLabels = ['Format', '1. Identity', '2. Visuals', '3. Credits', '4. Settings', '5. Review'];
  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${studioNavHtml('create')}
        <div style="max-width:920px">
          <div style="margin-bottom:18px">
            <div class="eyebrow">KANON STUDIO WIZARD</div>
            <h1 class="h" style="font-size:28px;font-weight:800;margin-top:4px">${createStep === 0 ? 'What would you like to create?' : stepLabels[createStep]}</h1>
          </div>

        <div class="cc-wizard-steps" style="margin-bottom:22px">
          ${stepLabels.map((lbl, idx) => `<button type="button" class="cc-wstep ${createStep === idx ? 'on' : idx < createStep ? 'done' : ''}" data-st-step="${idx}">${lbl}</button>`).join('')}
        </div>

        <section class="panel" style="padding:28px">
          ${createStep === 0 ? `
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:10px;margin-bottom:20px">
              ${STUDIO_FORMATS.map((f) => `
                <button type="button" class="cc-media-card ${createDraft.format === f.id ? 'on' : ''}" data-st-fmt="${esc(f.id)}:${f.cat}">
                  <div style="font-weight:700">${esc(f.id)}</div>
                  <div class="muted" style="font-size:12px">${f.cat === 'comic' ? 'Volumes & Chapters' : f.cat === 'novel' ? 'Prose Chapters' : 'Seasons & Episodes'}</div>
                </button>
              `).join('')}
            </div>
            <button type="button" class="btn mint" data-st-step="1">Continue with ${esc(createDraft.format)} →</button>
          ` : createStep === 1 ? `
            <div style="display:flex;flex-direction:column;gap:14px">
              <div><label class="lbl">Work title *</label><input id="st-title" class="in" placeholder="e.g. Echoes of Meridian" value="${esc(createDraft.title)}"></div>
              <div><label class="lbl">Short tagline</label><input id="st-tagline" class="in" placeholder="One-line hook for Canonverse readers" value="${esc(createDraft.tagline)}"></div>
              <div><label class="lbl">Synopsis</label><textarea id="st-syn" class="field" rows="3" placeholder="Describe your story...">${esc(createDraft.synopsis)}</textarea></div>
              <div>
                <label class="lbl">Creation classification</label>
                <div style="display:flex;gap:10px;flex-wrap:wrap">
                  ${['Original Creation', 'Fan Creation'].map((ct) => `<button type="button" class="pill ${createDraft.creationType === ct ? 'on' : ''}" data-st-ct="${ct}">${ct}</button>`).join('')}
                </div>
              </div>
              ${createDraft.creationType === 'Fan Creation' ? `
                <div style="padding:14px;border-radius:14px;background:#191626;border:1px solid #3A3456;display:flex;flex-direction:column;gap:10px">
                  <div><label class="lbl">Original source universe</label><input id="st-src-uni" class="in" placeholder="e.g. Naruto, One Piece" value="${esc(createDraft.sourceUniverse)}"></div>
                  <label style="display:flex;gap:10px;align-items:center;font-size:13px"><input id="st-fan-rights" type="checkbox" ${createDraft.fanRightsConfirmed ? 'checked' : ''} style="accent-color:#2EF2A8">I acknowledge Fan Creation policy &amp; non-ownership of original IP.</label>
                </div>
              ` : ''}
              <div style="display:flex;justify-content:space-between;padding-top:8px">
                <button type="button" class="btn ghost" data-st-step="0">← Back</button>
                <button type="button" class="btn mint" data-st-step="2">Next: Cover &amp; Visuals →</button>
              </div>
            </div>
          ` : createStep === 2 ? `
            <div style="display:flex;flex-direction:column;gap:16px">
              <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">
                <div class="poster g1" style="width:120px;display:grid;place-items:center;padding:10px;text-align:center;font-size:12px">${createDraft.coverName ? esc(createDraft.coverName) : 'Cover Preview'}</div>
                <div style="display:flex;flex-direction:column;gap:10px">
                  <button type="button" class="btn ghost sm" id="st-mock-cover">${createDraft.coverName ? 'Replace Cover' : 'Select Cover Image'}</button>
                  <label style="display:flex;gap:10px;align-items:center;font-size:13px"><input id="st-cov-conf" type="checkbox" ${createDraft.coverConfirmed ? 'checked' : ''} style="accent-color:#2EF2A8">I hold rights to use this artwork.</label>
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;padding-top:8px">
                <button type="button" class="btn ghost" data-st-step="1">← Back</button>
                <button type="button" class="btn mint" data-st-step="3">Next: Credits →</button>
              </div>
            </div>
          ` : createStep === 3 ? `
            <div style="display:flex;flex-direction:column;gap:14px">
              <label class="lbl">Creator &amp; Collaborators</label>
              ${createDraft.credits.map((cr, idx) => `
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
                  <input class="in" data-st-cr="${idx}:role" value="${esc(cr.role)}" placeholder="Role (e.g. Author)">
                  <input class="in" data-st-cr="${idx}:name" value="${esc(cr.name)}" placeholder="Name or @handle">
                </div>
              `).join('')}
              <button type="button" class="btn ghost sm" id="st-add-collab" style="align-self:flex-start">+ Add Collaborator</button>
              <div style="display:flex;justify-content:space-between;padding-top:8px">
                <button type="button" class="btn ghost" data-st-step="2">← Back</button>
                <button type="button" class="btn mint" data-st-step="4">Next: Publication Settings →</button>
              </div>
            </div>
          ` : createStep === 4 ? `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:18px">
              <div><label class="lbl">Publication Status</label><select id="st-pub-st" class="field">${['Ongoing', 'Completed', 'Hiatus', 'Coming Soon'].map((x) => `<option ${createDraft.pubStatus === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
              <div><label class="lbl">Age Classification</label><select id="st-age" class="field">${['All Ages', 'Teen (13+)', 'Mature (16+)'].map((x) => `<option ${createDraft.ageClass === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
            </div>
            <div style="display:flex;justify-content:space-between;padding-top:8px">
              <button type="button" class="btn ghost" data-st-step="3">← Back</button>
              <button type="button" class="btn mint" data-st-step="5">Review →</button>
            </div>
          ` : `
            <div style="display:flex;flex-direction:column;gap:16px">
              <div class="cc" style="padding:18px;gap:16px">
                <div class="mini g1" style="width:56px;height:80px;font-size:20px">${esc((createDraft.title || 'NW').slice(0, 2).toUpperCase())}</div>
                <div>
                  <div class="h" style="font-size:22px">${esc(createDraft.title || 'Untitled Work')}</div>
                  <div class="muted" style="font-size:13px;margin-top:4px">${esc(createDraft.format)} · ${esc(createDraft.creationType)} · ${esc(createDraft.pubStatus)}</div>
                  <p class="muted" style="margin:8px 0 0;font-size:14px">${esc(createDraft.synopsis || 'No synopsis yet.')}</p>
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
                <button type="button" class="btn ghost" data-st-step="4">← Back</button>
                <div style="display:flex;gap:10px">
                  <button type="button" class="btn ghost" id="st-save-draft">Save as Draft</button>
                  <button type="button" class="btn mint" id="st-create-manage">Create &amp; Open Content Manager →</button>
                </div>
              </div>
            </div>
          `}
        </section>
        </div>
      </main>
    </div>
  `;
}

function renderContentManager(workId) {
  const w = store.getWork(workId);
  if (!w) return `<div style="min-height:100vh;background:#0B0A12">${headerHtml('profile')}<main class="wrap" style="padding-top:40px"><a class="btn mint" href="#/studio">Back to Studio</a></main></div>`;

  const isPub = w.workStatus === 'Published';

  let workspaceHtml = '';
  if (w.category === 'animated') {
    const season = (w.seasons || [{ num: 1, title: 'Season 1', episodes: [] }])[0];
    workspaceHtml = `
      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px">
          <h2 class="h" style="font-size:20px">Series → ${esc(season.title)} (${season.episodes.length} episodes)</h2>
          <button type="button" class="btn mint sm" id="st-add-ep" data-work-id="${esc(w.id)}">+ Add Episode</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px">
          ${season.episodes.map((ep) => `
            <div class="cc">
              <span class="chip mint-chip">Ep ${ep.num}</span>
              <div style="flex:1"><div style="font-weight:600">${esc(ep.title)}</div><div class="muted" style="font-size:12px">${esc(ep.duration)} · ${esc(ep.status)}</div></div>
              <span class="chip ${ep.status === 'Published' ? 'mint-chip' : 't-none'}">${esc(ep.status)}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else {
    const chapters = w.chapters || [];
    if (activeChapterIdx >= chapters.length) activeChapterIdx = 0;
    const ch = chapters[activeChapterIdx];

    workspaceHtml = `
      <div style="display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start">
        <aside class="panel" style="flex:1 1 240px;max-width:300px;display:flex;flex-direction:column;gap:10px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h2 class="h" style="font-size:17px">Chapters (${chapters.length})</h2>
            <button type="button" class="btn mint sm" id="st-add-ch" data-work-id="${esc(w.id)}">+ New</button>
          </div>
          ${chapters.map((c, idx) => `
            <button type="button" class="conv ${idx === activeChapterIdx ? 'on' : ''}" data-sel-ch="${idx}">
              <span style="flex:1;min-width:0;font-size:14px;font-weight:600">Ch. ${c.num}: ${esc(c.title)}</span>
              <span class="chip ${c.status === 'Published' ? 'mint-chip' : 't-none'}" style="height:20px;font-size:10px">${esc(c.status)}</span>
            </button>
          `).join('')}
        </aside>

        <section class="panel" style="flex:2 1 520px;min-width:0;display:flex;flex-direction:column;gap:14px">
          ${ch ? `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <h3 class="h" style="font-size:20px">Ch. ${ch.num}: ${esc(ch.title)}</h3>
              <div style="display:flex;gap:8px">
                <button type="button" class="btn ghost sm" id="st-ch-pub-toggle" data-work-id="${esc(w.id)}" data-ch-idx="${activeChapterIdx}">${ch.status === 'Published' ? 'Set Draft' : 'Publish Chapter'}</button>
              </div>
            </div>
            ${w.category === 'novel' ? `
              <div>
                <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px" class="muted">
                  <span>Distraction-free Chapter Editor</span>
                  <span id="st-word-count">${(ch.body || '').trim().split(/\s+/).filter(Boolean).length} words</span>
                </div>
                <textarea id="st-novel-body" class="field" rows="10" data-work-id="${esc(w.id)}" data-ch-idx="${activeChapterIdx}">${esc(ch.body || '')}</textarea>
              </div>
            ` : `
              <div style="display:flex;justify-content:space-between;align-items:center">
                <span class="muted" style="font-size:13px">${(ch.pages || []).length} pages</span>
                <button type="button" class="btn ghost sm" id="st-add-page" data-work-id="${esc(w.id)}" data-ch-idx="${activeChapterIdx}">+ Add Page</button>
              </div>
              <div style="display:flex;flex-direction:column;gap:8px">
                ${(ch.pages || []).map((pg, pidx) => `
                  <div class="page-thumb">
                    <span class="chip t-none">#${pidx + 1}</span>
                    <span style="flex:1;font-size:14px">${esc(pg)}</span>
                    <button type="button" class="btn ghost sm" data-rm-page="${esc(w.id)}:${activeChapterIdx}:${pidx}">Remove</button>
                  </div>
                `).join('')}
              </div>
            `}
          ` : `<div class="muted">Add your first chapter on the left.</div>`}
        </section>
      </div>
    `;
  }

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${studioNavHtml('works')}
        <div style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:20px">
          <div>
            <div class="eyebrow">CONTENT MANAGER · ${esc(w.format)}</div>
            <h1 class="h" style="font-size:30px;font-weight:800;margin-top:4px">${esc(w.title)}</h1>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            ${isPub ? `<a class="btn ghost" href="#/canonverse/work/${esc(w.id)}">View in Canonverse</a>` : ''}
            <button type="button" class="btn ${isPub ? 'on' : 'mint'}" data-toggle-pub="${esc(w.id)}">${isPub ? 'Published (Unpublish)' : 'Publish Work to Canonverse'}</button>
          </div>
        </div>
        ${workspaceHtml}
      </main>
    </div>
  `;
}

function renderAnalytics() {
  const works = getMyWorks();
  const mult = analyticsRange === '7d' ? 0.25 : analyticsRange === '30d' ? 0.65 : 1;
  const reads = Math.round(works.reduce((a, w) => a + (w.reads || 0), 0) * mult);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        ${studioNavHtml('analytics')}
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px;flex-wrap:wrap;gap:12px">
          <h1 class="h" style="font-size:30px;font-weight:800">Creator Analytics (Sample)</h1>
          <div style="display:flex;gap:6px">
            ${[['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['all', 'All Time']].map(([k, lbl]) => `
              <button type="button" class="fil ${analyticsRange === k ? 'on' : ''}" data-an-range="${k}">${lbl}</button>
            `).join('')}
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:24px">
          <div class="panel"><div class="muted" style="font-size:12px">TOTAL READS / VIEWS</div><div class="h" style="font-size:30px;color:#2EF2A8;margin-top:6px">${reads.toLocaleString('en-US')}</div></div>
          <div class="panel"><div class="muted" style="font-size:12px">UNIQUE READERS</div><div class="h" style="font-size:30px;margin-top:6px">${Math.round(reads * 0.62).toLocaleString('en-US')}</div></div>
          <div class="panel"><div class="muted" style="font-size:12px">FOLLOWERS GAINED</div><div class="h" style="font-size:30px;margin-top:6px">+${Math.round(140 * mult)}</div></div>
        </div>

        <div class="panel">
          <h2 class="h" style="font-size:18px;margin-bottom:14px">Work Performance</h2>
          ${works.map((w) => `
            <div style="margin-bottom:14px">
              <div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:6px"><span><b>${esc(w.title)}</b> (${esc(w.format)})</span><span class="muted">${Math.round((w.reads || 100) * mult).toLocaleString('en-US')}</span></div>
              <div class="bar"><i style="width:${Math.min(100, Math.max(8, Math.round(((w.reads || 200) / 6000) * 100)))}%;background:#2EF2A8"></i></div>
            </div>
          `).join('')}
        </div>
      </main>
    </div>
  `;
}

function renderStudioCreatorProfile() {
  const me = store.state.user?.username || 'jail';
  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:760px">
        ${studioNavHtml('profile')}
        <div class="panel" style="display:flex;flex-direction:column;gap:16px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h1 class="h" style="font-size:26px">Creator Profile</h1>
            <a class="btn ghost sm" href="#/canonverse/creator/${esc(me)}">View Public Page</a>
          </div>
          <div><label class="lbl">Creator Bio</label><textarea id="st-bio-in" class="field" rows="3">${esc(store.state.studioCreatorBio)}</textarea></div>
          <div><label class="lbl">Public Announcement</label><input id="st-ann-in" class="in" value="${esc(store.state.studioAnnouncement)}"></div>
          <button type="button" class="btn mint" id="st-save-profile">Save Creator Profile</button>
        </div>
      </main>
    </div>
  `;
}

function renderStudioSettings() {
  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('profile')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px;max-width:760px">
        ${studioNavHtml('settings')}
        <div class="panel" style="display:flex;flex-direction:column;gap:14px">
          <h1 class="h" style="font-size:26px">Publishing Settings</h1>
          <div class="sw"><span>Notify me when readers comment on published works</span><button type="button" class="tg on" onclick="this.classList.toggle('on')"></button></div>
          <div class="sw"><span>Show Canonverse works on my Kanon Light profile</span><button type="button" class="tg on" onclick="this.classList.toggle('on')"></button></div>
        </div>
      </main>
    </div>
  `;
}

export function bindStudio(root, rerender) {
  root.querySelectorAll('[data-toggle-pub]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.togglePub;
      const w = store.getWork(id);
      if (!w) return;
      const next = w.workStatus === 'Published' ? 'Unpublished' : 'Published';
      store.update((s) => {
        s.studioWorkPatches[id] = { ...(s.studioWorkPatches[id] || {}), workStatus: next, updatedAt: 'Just now' };
      });
      showToast(next === 'Published' ? `${w.title} is now live in Canonverse!` : `${w.title} unpublished`);
    });
  });

  // Wizard bindings
  root.querySelectorAll('[data-st-step]').forEach((b) => b.addEventListener('click', () => { createStep = Number(b.dataset.stStep); rerender(); }));
  root.querySelectorAll('[data-st-fmt]').forEach((b) => {
    b.addEventListener('click', () => {
      const [fmt, cat] = b.dataset.stFmt.split(':');
      createDraft.format = fmt;
      createDraft.category = cat;
      rerender();
    });
  });
  root.querySelector('#st-title')?.addEventListener('input', (e) => { createDraft.title = e.target.value; });
  root.querySelector('#st-tagline')?.addEventListener('input', (e) => { createDraft.tagline = e.target.value; });
  root.querySelector('#st-syn')?.addEventListener('input', (e) => { createDraft.synopsis = e.target.value; });
  root.querySelectorAll('[data-st-ct]').forEach((b) => b.addEventListener('click', () => { createDraft.creationType = b.dataset.stCt; rerender(); }));
  root.querySelector('#st-src-uni')?.addEventListener('input', (e) => { createDraft.sourceUniverse = e.target.value; });
  root.querySelector('#st-fan-rights')?.addEventListener('change', (e) => { createDraft.fanRightsConfirmed = e.target.checked; });
  root.querySelector('#st-mock-cover')?.addEventListener('click', () => {
    createDraft.coverName = (createDraft.title || 'work').toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_cover.png';
    rerender();
  });
  root.querySelector('#st-cov-conf')?.addEventListener('change', (e) => { createDraft.coverConfirmed = e.target.checked; });
  root.querySelectorAll('[data-st-cr]').forEach((el) => {
    const [idx, key] = el.dataset.stCr.split(':');
    el.addEventListener('input', () => { createDraft.credits[Number(idx)][key] = el.value; });
  });
  root.querySelector('#st-add-collab')?.addEventListener('click', () => { createDraft.credits.push({ role: 'Editor', name: '' }); rerender(); });
  root.querySelector('#st-pub-st')?.addEventListener('change', (e) => { createDraft.pubStatus = e.target.value; });
  root.querySelector('#st-age')?.addEventListener('change', (e) => { createDraft.ageClass = e.target.value; });

  const finalizeWork = (goManage) => {
    const title = createDraft.title.trim() || 'Untitled Creation';
    const id = 'cw-' + Date.now();
    const me = store.state.user?.username || 'jail';
    const newWork = {
      id,
      title,
      altTitle: '',
      tagline: createDraft.tagline || 'Created in Kanon Studio.',
      synopsis: createDraft.synopsis || 'No synopsis yet.',
      format: createDraft.format,
      category: createDraft.category,
      creationType: createDraft.creationType,
      sourceUniverse: createDraft.sourceUniverse,
      language: createDraft.language,
      country: 'Other',
      genres: createDraft.genres,
      themes: [],
      tags: [createDraft.format],
      pubStatus: createDraft.pubStatus,
      workStatus: 'Draft',
      creator: me,
      credits: createDraft.credits.filter((c) => c.name.trim()),
      g: 'g2',
      ini: title.slice(0, 2).toUpperCase(),
      reads: 0,
      followers: 0,
      updatedAt: 'Just now',
      featured: false,
      editorsPick: false,
      chapters: createDraft.category === 'animated' ? undefined : [
        {
          id: 'ch-init-1',
          num: 1,
          title: 'Chapter 1',
          status: 'Draft',
          date: 'Draft',
          pages: createDraft.category === 'comic' ? ['Page 1 — Opening Scene'] : undefined,
          body: createDraft.category === 'novel' ? 'Begin writing your first chapter here...' : undefined
        }
      ],
      seasons: createDraft.category === 'animated' ? [
        { num: 1, title: 'Season 1', episodes: [{ id: 'ep-init-1', num: 1, title: 'Episode 1', duration: '12:00', status: 'Draft', date: 'Draft', synopsis: 'Pilot episode.' }] }
      ] : undefined,
      comments: []
    };

    store.update((s) => { s.studioCustomWorks.unshift(newWork); });
    createStep = 0;
    createDraft.title = '';
    showToast('Work created in Kanon Studio');
    location.hash = goManage ? `#/studio/manage/${id}` : '#/studio/drafts';
  };
  root.querySelector('#st-save-draft')?.addEventListener('click', () => finalizeWork(false));
  root.querySelector('#st-create-manage')?.addEventListener('click', () => finalizeWork(true));

  // Content Manager bindings
  root.querySelectorAll('[data-sel-ch]').forEach((b) => b.addEventListener('click', () => { activeChapterIdx = Number(b.dataset.selCh); rerender(); }));

  root.querySelector('#st-add-ch')?.addEventListener('click', (e) => {
    const wid = e.currentTarget.dataset.workId;
    const w = store.getWork(wid);
    const chapters = structuredClone(w.chapters || []);
    chapters.push({
      id: 'ch-' + Date.now(),
      num: chapters.length + 1,
      title: `Chapter ${chapters.length + 1}`,
      status: 'Draft',
      date: 'Draft',
      pages: w.category === 'comic' ? ['Page 1'] : undefined,
      body: w.category === 'novel' ? 'New chapter draft...' : undefined
    });
    store.update((s) => { s.studioWorkPatches[wid] = { ...(s.studioWorkPatches[wid] || {}), chapters, updatedAt: 'Just now' }; });
    activeChapterIdx = chapters.length - 1;
    showToast('Chapter added');
  });

  root.querySelector('#st-ch-pub-toggle')?.addEventListener('click', (e) => {
    const wid = e.currentTarget.dataset.workId;
    const idx = Number(e.currentTarget.dataset.chIdx);
    const w = store.getWork(wid);
    const chapters = structuredClone(w.chapters || []);
    if (!chapters[idx]) return;
    chapters[idx].status = chapters[idx].status === 'Published' ? 'Draft' : 'Published';
    chapters[idx].date = chapters[idx].status === 'Published' ? 'Just now' : 'Draft';
    store.update((s) => { s.studioWorkPatches[wid] = { ...(s.studioWorkPatches[wid] || {}), chapters, updatedAt: 'Just now' }; });
    showToast(`Chapter ${chapters[idx].status}`);
  });

  root.querySelector('#st-novel-body')?.addEventListener('input', (e) => {
    const wid = e.target.dataset.workId;
    const idx = Number(e.target.dataset.chIdx);
    const w = store.getWork(wid);
    const chapters = structuredClone(w.chapters || []);
    if (!chapters[idx]) return;
    chapters[idx].body = e.target.value;
    store.state.studioWorkPatches[wid] = { ...(store.state.studioWorkPatches[wid] || {}), chapters };
    store.save();
    const wc = root.querySelector('#st-word-count');
    if (wc) wc.textContent = `${e.target.value.trim().split(/\s+/).filter(Boolean).length} words`;
  });

  root.querySelector('#st-add-page')?.addEventListener('click', (e) => {
    const wid = e.currentTarget.dataset.workId;
    const idx = Number(e.currentTarget.dataset.chIdx);
    const w = store.getWork(wid);
    const chapters = structuredClone(w.chapters || []);
    if (!chapters[idx]) return;
    chapters[idx].pages = [...(chapters[idx].pages || []), `Page ${(chapters[idx].pages?.length || 0) + 1}`];
    store.update((s) => { s.studioWorkPatches[wid] = { ...(s.studioWorkPatches[wid] || {}), chapters }; });
  });

  root.querySelectorAll('[data-rm-page]').forEach((b) => {
    b.addEventListener('click', () => {
      const [wid, cidx, pidx] = b.dataset.rmPage.split(':');
      const w = store.getWork(wid);
      const chapters = structuredClone(w.chapters || []);
      chapters[Number(cidx)]?.pages?.splice(Number(pidx), 1);
      store.update((s) => { s.studioWorkPatches[wid] = { ...(s.studioWorkPatches[wid] || {}), chapters }; });
    });
  });

  root.querySelector('#st-add-ep')?.addEventListener('click', (e) => {
    const wid = e.currentTarget.dataset.workId;
    const w = store.getWork(wid);
    const seasons = structuredClone(w.seasons || [{ num: 1, title: 'Season 1', episodes: [] }]);
    const eps = seasons[0].episodes;
    eps.push({ id: 'ep-' + Date.now(), num: eps.length + 1, title: `Episode ${eps.length + 1}`, duration: '12:00', status: 'Published', date: 'Just now', synopsis: 'New episode.' });
    store.update((s) => { s.studioWorkPatches[wid] = { ...(s.studioWorkPatches[wid] || {}), seasons, updatedAt: 'Just now' }; });
    showToast('Episode added');
  });

  root.querySelectorAll('[data-an-range]').forEach((b) => b.addEventListener('click', () => { analyticsRange = b.dataset.anRange; rerender(); }));
  root.querySelector('#st-save-profile')?.addEventListener('click', () => {
    store.update((s) => {
      s.studioCreatorBio = root.querySelector('#st-bio-in')?.value || s.studioCreatorBio;
      s.studioAnnouncement = root.querySelector('#st-ann-in')?.value || s.studioAnnouncement;
    });
    showToast('Creator profile saved');
  });
}
