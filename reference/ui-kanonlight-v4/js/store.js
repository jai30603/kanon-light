import { TITLES, USERS, COLLECTIONS, CLUBS, ARENA_VERSUS, ARENA_POLLS, INITIAL_FEED, INITIAL_CHATS, PLAYGROUND_POSTS, CARDVERSE_CARDS, CARDVERSE_INITIAL_VAULT, CARDVERSE_COLLECTIONS, CONTRIBUTION_SUBMISSIONS, CANONVERSE_WORKS, CANONVERSE_CREATORS } from './data.js';

const STORAGE_KEY = 'kanon_light_state_v1';

const DEFAULT_STATE = {
  user: { username: 'jail', initial: 'J', verified: true },
  verdicts: {
    'frieren': 'goated',
    'vinland-saga': 'master',
    'fullmetal-alchemist': 'goated',
    'monster': 'master',
    'dungeon-meshi': 'solid'
  },
  library: {
    'vinland-saga': { status: 'Completed', progress: 24 },
    'frieren': { status: 'Completed', progress: 28 },
    'naruto': { status: 'Watching', progress: 142 },
    'berserk': { status: 'Plan to watch', progress: 0 },
    'dungeon-meshi': { status: 'Watching', progress: 48 }
  },
  userReviews: {},
  helpfulReviews: [],
  likedCollections: [],
  followedCollections: [],
  customCollections: [],
  followedUsers: ['lin'],
  likedPosts: [],
  customPosts: [],
  postComments: {},
  vibe: { act: 0, title: 0, mood: 0, loc: 3, active: true },
  arenaVotes: {},
  pollVotes: {},
  joinedClubs: ['naruto-fan-club', 'vinland-saga-club', 'manhwa-readers'],
  customThreads: {},
  threadReplies: {},
  chatMessages: {},
  mutedChats: [],
  blockedUsers: [],
  tasteSettings: { vis: true, notif: true },
  certificates: [
    { examId: 'exam-fantasy', title: 'Modern Fantasy & Worldbuilding', badgeName: 'Fantasy Lorekeeper', score: 5, total: 5, date: 'Nov 2026' }
  ],
  playgroundCustomPosts: [],
  playgroundDeleted: [],
  playgroundHidden: [],
  playgroundFeatured: ['pg-whatif-1', 'pg-theory-1'],
  playgroundLikes: [],
  playgroundVotes: {},
  playgroundComments: {},
  playgroundConfig: { whatif: true, battle: true, theory: true },
  cardverseVault: CARDVERSE_INITIAL_VAULT,
  cardverseTradeStatuses: {},
  contributionsCustom: [],
  contributionsPatches: {},
  contributionDraft: null,
  studioCustomWorks: [],
  studioWorkPatches: {},
  canonverseBookmarks: ['cw-ashen-meridian'],
  canonverseFollowedCreators: ['lin'],
  canonverseComments: {},
  studioCreatorBio: 'Building original fantasy worlds and experimenting across comics and novels in Kanon Studio.',
  studioAnnouncement: 'Welcome to my creator space!',
  mediaBookmarks: [],
  mediaFollowedShows: ['show-kanon-originals'],
  mediaReleaseAlerts: []
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return { ...structuredClone(DEFAULT_STATE), ...parsed };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

class Store {
  constructor() {
    this.state = loadState();
    this.listeners = new Set();
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {}
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.save();
    this.listeners.forEach((fn) => fn(this.state));
  }

  update(updater) {
    updater(this.state);
    this.emit();
  }

  getTitle(id) {
    return TITLES.find((t) => t.id === id) || TITLES[0];
  }

  getUser(username) {
    return USERS.find((u) => u.username === username) || {
      username,
      initial: (username || 'U').charAt(0).toUpperCase(),
      g: 'g1',
      joined: 'December 2026',
      bio: 'Kanon Light member.',
      badge: 'Member',
      tasteTitle: 'New Explorer',
      tastePct: 82,
      shared: 12,
      agreeCount: 10,
      agreeTitles: 'Vinland Saga, Frieren',
      verdictsCount: Object.keys(this.state.verdicts).length,
      reviewsCount: 1,
      collectionsCount: this.state.customCollections.length,
      followers: '12',
      followingCount: this.state.followedUsers.length,
      vibe: { act: 'Watching', title: 'Naruto', area: 'Mumbai area', mood: 'hyped' },
      topPicks: [
        { titleId: 'frieren', tier: 'goated' },
        { titleId: 'vinland-saga', tier: 'master' }
      ],
      breakdown: USERS[1].breakdown,
      dna: USERS[1].dna,
      compareAgree: USERS[1].compareAgree,
      compareSplit: USERS[1].compareSplit,
      compareTryNext: USERS[1].compareTryNext
    };
  }

  getAllCollections() {
    return [...this.state.customCollections, ...COLLECTIONS];
  }

  getCollection(id) {
    return this.getAllCollections().find((c) => c.id === id) || COLLECTIONS[0];
  }

  getClub(id) {
    return CLUBS.find((c) => c.id === id) || CLUBS[0];
  }

  getAllPosts() {
    return [...this.state.customPosts, ...INITIAL_FEED];
  }

  getChats() {
    return INITIAL_CHATS.map((c) => ({
      ...c,
      messages: [...c.messages, ...(this.state.chatMessages[c.id] || [])]
    }));
  }

  setVerdict(titleId, tierKey) {
    this.update((s) => {
      if (s.verdicts[titleId] === tierKey) {
        delete s.verdicts[titleId];
      } else {
        s.verdicts[titleId] = tierKey;
      }
    });
  }

  setLibrary(titleId, patch) {
    this.update((s) => {
      const prev = s.library[titleId] || { status: 'Plan to watch', progress: 0 };
      s.library[titleId] = { ...prev, ...patch };
    });
  }

  addReview(titleId, tier, text, spoilers) {
    const username = this.state.user?.username || 'guest';
    this.update((s) => {
      const list = s.userReviews[titleId] || [];
      list.unshift({
        id: 'ur-' + Date.now(),
        user: username,
        tier,
        when: 'Just now',
        helpful: 0,
        spoilers: !!spoilers,
        text
      });
      s.userReviews[titleId] = list;
    });
  }

  getPlaygroundPosts() {
    const all = [...this.state.playgroundCustomPosts, ...PLAYGROUND_POSTS];
    return all
      .filter((p) => !this.state.playgroundDeleted.includes(p.id))
      .filter((p) => this.state.playgroundConfig[p.type] !== false)
      .map((p) => ({
        ...p,
        hidden: this.state.playgroundHidden.includes(p.id),
        featured: this.state.playgroundFeatured.includes(p.id),
        comments: [...(p.comments || []), ...(this.state.playgroundComments[p.id] || [])]
      }));
  }

  getPlaygroundPost(id) {
    return this.getPlaygroundPosts().find((p) => p.id === id) || null;
  }

  getCardverseCard(id) {
    return CARDVERSE_CARDS.find((c) => c.id === id) || CARDVERSE_CARDS[0];
  }

  getCardverseCollection(id) {
    return CARDVERSE_COLLECTIONS.find((c) => c.id === id) || CARDVERSE_COLLECTIONS[0];
  }

  getContributions() {
    const all = [...this.state.contributionsCustom, ...CONTRIBUTION_SUBMISSIONS];
    return all.map((sub) => {
      const patch = this.state.contributionsPatches[sub.id];
      return patch ? { ...sub, ...patch } : sub;
    });
  }

  getContribution(id) {
    return this.getContributions().find((s) => s.id === id) || null;
  }

  getAllWorks() {
    const all = [...this.state.studioCustomWorks, ...CANONVERSE_WORKS];
    return all.map((w) => {
      const p = this.state.studioWorkPatches[w.id];
      const comments = [...(w.comments || []), ...(this.state.canonverseComments[w.id] || [])];
      return p ? { ...w, ...p, comments } : { ...w, comments };
    });
  }

  getPublishedWorks() {
    return this.getAllWorks().filter((w) => w.workStatus === 'Published');
  }

  getWork(id) {
    return this.getAllWorks().find((w) => w.id === id) || null;
  }

  getCreator(username) {
    const base = CANONVERSE_CREATORS.find((c) => c.username === username);
    if (base) return base;
    return {
      username,
      displayName: username,
      tagline: 'Kanon Studio Creator',
      bio: this.state.studioCreatorBio,
      joined: 'Dec 2026',
      followers: 42,
      g: 'g1',
      announcement: this.state.studioAnnouncement
    };
  }
}

export const store = new Store();

export function showToast(msg) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity .25s';
    setTimeout(() => el.remove(), 260);
  }, 2400);
}

export function openModal(html, onMount) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `<div class="modal-backdrop" data-modal-close="1"><div class="modal-card" role="dialog" aria-modal="true">${html}</div></div>`;
  const close = () => { root.innerHTML = ''; };
  root.querySelector('[data-modal-close]')?.addEventListener('click', (e) => {
    if (e.target.dataset.modalClose === '1') close();
  });
  root.querySelectorAll('[data-close-modal]').forEach((btn) => btn.addEventListener('click', close));
  if (onMount) onMount(root, close);
}
