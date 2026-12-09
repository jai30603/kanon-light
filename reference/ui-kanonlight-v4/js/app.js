import { store, showToast, openModal } from './store.js';
import { renderSearchResults } from './components.js';
import { renderHome, bindHome } from './pages/home.js';
import { renderTiers } from './pages/tiers.js';
import { renderTitlePage, bindTitlePage } from './pages/title.js';
import { renderExplore, bindExplore } from './pages/explore.js';
import { renderLibrary, bindLibrary } from './pages/library.js';
import { renderCollectionPage, bindCollectionPage } from './pages/collection.js';
import { renderCollectionsDir, bindCollectionsDir } from './pages/collections.js';
import { renderKanongram, bindKanongram } from './pages/kanongram.js';
import { renderPlayground, bindPlayground } from './pages/playground.js';
import { renderTasteCircle, renderTasteCompare, bindTaste } from './pages/taste.js';
import { renderProfile, bindProfile } from './pages/profile.js';
import { renderAcademy, bindAcademy } from './pages/academy.js';
import { renderAwards, bindAwards } from './pages/awards.js';
import { renderCardverse, bindCardverse } from './pages/cardverse.js';
import { renderContribute, bindContribute } from './pages/contribute.js';
import { renderMedia, bindMedia } from './pages/media.js';
import { renderCanonverse, bindCanonverse } from './pages/canonverse.js';
import { renderStudio, bindStudio, hasUnsavedStudioWork } from './pages/studio.js';
import { renderRegister, renderLogin, bindAuth } from './pages/auth.js';

const appEl = document.getElementById('app');

function parseRoute() {
  const raw = (location.hash || '#/home').replace(/^#\/?/, '');
  const [pathPart] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  return { route: parts[0] || 'home', sub: parts[1] || null, param: parts[2] || null, extra: parts[3] || null };
}

function render() {
  const { route, sub, param, extra } = parseRoute();
  document.body.classList.toggle('hud-bg', route === 'taste');

  let html = '';
  if (route === 'home') html = renderHome();
  else if (route === 'tiers') html = renderTiers();
  else if (route === 'explore') html = renderExplore();
  else if (route === 'library') html = renderLibrary();
  else if (route === 'title') html = renderTitlePage(sub || 'vinland-saga');
  else if (route === 'collections') html = renderCollectionsDir();
  else if (route === 'collection') html = renderCollectionPage(sub || 'slow-burns');
  else if (route === 'kanongram') html = renderKanongram(sub || 'feed', param);
  else if (route === 'playground') html = renderPlayground(sub, param);
  else if (route === 'taste' && sub === 'compare') html = renderTasteCompare(param || 'lin');
  else if (route === 'taste') html = renderTasteCircle();
  else if (route === 'profile') html = renderProfile(sub || 'lin');
  else if (route === 'academy') html = renderAcademy(sub || 'catalog', param);
  else if (route === 'awards' || route === 'journey') html = renderAwards();
  else if (route === 'cardverse') html = renderCardverse(sub || 'discover', param, extra);
  else if (route === 'contribute') html = renderContribute(sub || 'overview', param);
  else if (route === 'media') html = renderMedia(sub || 'overview', param);
  else if (route === 'canonverse') html = renderCanonverse(sub || 'discover', param, extra);
  else if (route === 'studio') html = renderStudio(sub || 'overview', param);
  else if (route === 'register') html = renderRegister();
  else if (route === 'login') html = renderLogin();
  else html = renderHome();

  appEl.innerHTML = html;
  bindGlobal(appEl);

  if (route === 'home') bindHome(appEl);
  else if (route === 'explore') bindExplore(appEl, render);
  else if (route === 'library') bindLibrary(appEl, render);
  else if (route === 'title') bindTitlePage(appEl, sub || 'vinland-saga', render);
  else if (route === 'collections') bindCollectionsDir(appEl, render);
  else if (route === 'collection') bindCollectionPage(appEl, sub || 'slow-burns', render);
  else if (route === 'kanongram') bindKanongram(appEl, sub || 'feed', render);
  else if (route === 'playground') bindPlayground(appEl, render);
  else if (route === 'taste') bindTaste(appEl, render);
  else if (route === 'profile') bindProfile(appEl, sub || 'lin', render);
  else if (route === 'academy') bindAcademy(appEl, render);
  else if (route === 'awards' || route === 'journey') bindAwards(appEl, render);
  else if (route === 'cardverse') bindCardverse(appEl, render);
  else if (route === 'contribute') bindContribute(appEl, render);
  else if (route === 'media') bindMedia(appEl, render);
  else if (route === 'canonverse') bindCanonverse(appEl, render);
  else if (route === 'studio') bindStudio(appEl, render);
  else if (route === 'register' || route === 'login') bindAuth(appEl, render);
}

function bindGlobal(root) {
  // Main nav buttons
  root.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      location.hash = btn.dataset.nav;
    });
  });

  // 6-tier verdict picker
  root.querySelectorAll('[data-pick-verdict]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tier = btn.dataset.pickVerdict;
      const tid = btn.dataset.titleId;
      store.setVerdict(tid, tier);
    });
  });

  // Like posts
  root.querySelectorAll('[data-like-post]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.dataset.likePost;
      store.update((s) => {
        const idx = s.likedPosts.indexOf(pid);
        if (idx >= 0) s.likedPosts.splice(idx, 1);
        else s.likedPosts.push(pid);
      });
    });
  });

  // Follow user
  root.querySelectorAll('[data-follow-user]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const u = btn.dataset.followUser;
      store.update((s) => {
        const idx = s.followedUsers.indexOf(u);
        if (idx >= 0) {
          s.followedUsers.splice(idx, 1);
          showToast(`Unfollowed ${u}`);
        } else {
          s.followedUsers.push(u);
          showToast(`Following ${u}`);
        }
      });
    });
  });

  // Share buttons
  root.querySelectorAll('[data-share-text]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const label = btn.dataset.shareText;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(location.href).catch(() => {});
      }
      showToast(`Link copied: ${label}`);
    });
  });

  // Global search dropdown
  const searchIn = root.querySelector('#global-search');
  const searchDrop = root.querySelector('#search-dropdown');
  if (searchIn && searchDrop) {
    searchIn.addEventListener('input', () => {
      const q = searchIn.value;
      if (!q.trim()) {
        searchDrop.hidden = true;
        searchDrop.innerHTML = '';
        return;
      }
      searchDrop.innerHTML = renderSearchResults(q);
      searchDrop.hidden = false;
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-wrap')) searchDrop.hidden = true;
    }, { once: true });
  }

  // User account menu
  const userBtn = root.querySelector('#user-menu-btn');
  const userDrop = root.querySelector('#user-dropdown');
  if (userBtn && userDrop) {
    userBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      userDrop.hidden = !userDrop.hidden;
      userBtn.setAttribute('aria-expanded', String(!userDrop.hidden));
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.user-menu-wrap')) {
        userDrop.hidden = true;
        userBtn.setAttribute('aria-expanded', 'false');
      }
    }, { once: true });
    root.querySelector('#logout-btn')?.addEventListener('click', () => {
      store.update((s) => { s.user = null; });
      showToast('Signed out');
    });
  }

  // World menu (brand button opens the KanonLight / KanonNight switcher)
  const worldBtn = root.querySelector('#world-btn');
  const worldMenu = root.querySelector('#world-menu');
  if (worldBtn && worldMenu) {
    const setOpen = (open) => { worldMenu.hidden = !open; worldBtn.setAttribute('aria-expanded', String(open)); };
    worldBtn.addEventListener('click', (e) => { e.stopPropagation(); setOpen(worldMenu.hidden); });
    document.addEventListener('click', (e) => { if (!worldMenu.hidden && !worldMenu.contains(e.target)) setOpen(false); });
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !worldMenu.hidden) { setOpen(false); worldBtn.focus(); } });
  }

  // Experience switch (KanonLight <-> KanonNight)
  root.querySelectorAll('[data-exp-switch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetExp = btn.dataset.expSwitch;
      const { route, sub } = parseRoute();
      const currentlyNight = route === 'canonverse' || route === 'studio';
      const closeDrawer = () => {
        const bd = root.querySelector('#mobile-drawer-backdrop');
        if (bd) bd.hidden = true;
      };
      if (targetExp === 'night') {
        closeDrawer();
        if (!currentlyNight) location.hash = '#/canonverse/discover';
      } else {
        if (currentlyNight && route === 'studio' && sub === 'create' && hasUnsavedStudioWork()) {
          openModal(`
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
              <span class="chip t-warn">Unsaved creator work</span>
              <button type="button" class="btn ghost sm" data-close-modal>Stay in Studio</button>
            </div>
            <h3 class="h" style="font-size:20px;margin-bottom:8px">Switch to KanonLight?</h3>
            <p class="muted" style="margin:0 0 18px;font-size:14px;line-height:1.55">You have an in-progress work in Kanon Studio. Your draft will remain preserved in this session if you switch experiences.</p>
            <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
              <button type="button" class="btn ghost" data-close-modal>Keep editing</button>
              <button type="button" class="btn mint" id="confirm-exp-light">Switch to KanonLight</button>
            </div>
          `, (m, close) => {
            m.querySelector('#confirm-exp-light')?.addEventListener('click', () => {
              close();
              closeDrawer();
              location.hash = '#/home';
            });
          });
          return;
        }
        closeDrawer();
        if (currentlyNight) location.hash = '#/home';
      }
    });
  });

  // Mobile & Tablet Drawer
  const mobileBtn = root.querySelector('#mobile-nav-btn');
  const drawerBd = root.querySelector('#mobile-drawer-backdrop');
  const drawerClose = root.querySelector('#mobile-drawer-close');
  if (mobileBtn && drawerBd) {
    const closeDrawer = () => {
      drawerBd.hidden = true;
      mobileBtn.setAttribute('aria-expanded', 'false');
    };
    mobileBtn.addEventListener('click', () => {
      drawerBd.hidden = false;
      mobileBtn.setAttribute('aria-expanded', 'true');
    });
    drawerClose?.addEventListener('click', closeDrawer);
    drawerBd.addEventListener('click', (e) => {
      if (e.target === drawerBd) closeDrawer();
    });
    drawerBd.querySelectorAll('a, [data-nav]').forEach((el) => {
      el.addEventListener('click', closeDrawer);
    });
    drawerBd.querySelector('#drawer-logout-btn')?.addEventListener('click', () => {
      closeDrawer();
      store.update((s) => { s.user = null; });
      showToast('Signed out');
    });
  }
}

window.addEventListener('hashchange', () => {
  window.scrollTo(0, 0);
  render();
});

store.subscribe(() => render());
render();
