import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  TITLES,
  INITIAL_COLLECTIONS,
  INITIAL_CLUBS,
  USERS,
} from '../data/mockData';

const AppContext = createContext(null);
const STORAGE_KEY = 'kanon_light_state_v1';

const defaultState = {
  user: {
    loggedIn: true,
    username: 'jail',
    initial: 'J',
    bio: 'Action, manhwa, and late-night sci-fi.',
    joined: 'November 2026',
    tasteCardTitle: 'Night Owl Explorer',
  },
  verdicts: {
    'vinland-saga': 'master',
    frieren: 'goated',
    monster: 'master',
    mushishi: 'solid',
    'chainsaw-man': 'goated',
    'solo-leveling': 'notme',
    naruto: 'master',
  },
  library: {
    'vinland-saga': { status: 'Completed', progress: '24 / 24' },
    frieren: { status: 'Completed', progress: '28 / 28' },
    naruto: { status: 'Watching', progress: '142 / 220' },
    'solo-leveling': { status: 'Completed', progress: '200 / 200' },
    'dungeon-meshi': { status: 'Plan to watch', progress: '0 / 97' },
  },
  reviews: [
    {
      id: 'r1',
      titleId: 'vinland-saga',
      username: 'lin',
      initial: 'L',
      tier: 'master',
      when: '2 days ago',
      text: 'Season two changes what the story is about, and it earns every minute. Slow on purpose, and worth it.',
      helpful: 24,
      spoiler: false,
      liked: false,
    },
    {
      id: 'r2',
      titleId: 'vinland-saga',
      username: 'jail',
      initial: 'J',
      tier: 'goated',
      when: '1 week ago',
      text: 'The first season hooked me with the fights, and the story kept growing after that.',
      helpful: 14,
      spoiler: false,
      liked: false,
    },
    {
      id: 'r3',
      titleId: 'solo-leveling',
      username: 'jail',
      initial: 'J',
      tier: 'once',
      when: '3 days ago',
      text: 'Great fights and a quick pace, but I would not read it twice.',
      helpful: 9,
      spoiler: false,
      liked: false,
    },
  ],
  collections: INITIAL_COLLECTIONS,
  likedCollections: [],
  followedCollections: ['short-manga', 'comfort-rewatches'],
  followedUsers: ['lin'],
  clubs: INITIAL_CLUBS,
  feedPosts: [
    {
      id: 'fp1',
      kind: 'Verdict',
      username: 'lin',
      initial: 'L',
      when: '2h',
      titleId: 'vinland-saga',
      tier: 'master',
      text: 'Season two changes what the story is about. Slow on purpose.',
      likes: 24,
      liked: false,
      comments: [
        { id: 'c1', username: 'aoi', text: 'Farmland arc is still unmatched.' },
      ],
    },
    {
      id: 'fp2',
      kind: 'Vibe',
      username: 'jail',
      initial: 'J',
      when: '3h',
      titleId: 'dungeon-meshi',
      vibeAction: 'Watching',
      vibeArea: 'Pune area',
      vibeMood: 'cozy mood',
      likes: 9,
      liked: false,
      comments: [],
    },
    {
      id: 'fp3',
      kind: 'Poll',
      username: 'aoi',
      initial: 'A',
      when: '5h',
      question: 'Which tier would you give Chainsaw Man?',
      options: [
        { label: 'Masterpiece', votes: 106 },
        { label: 'Solid', votes: 128 },
        { label: 'One-time watch', votes: 78 },
      ],
      votedIndex: null,
      endsIn: 'ends in 2 days',
    },
    {
      id: 'fp4',
      kind: 'Versus',
      username: 'kai',
      initial: 'K',
      when: '7h',
      titleAId: 'attack-on-titan',
      titleBId: 'vinland-saga',
    },
    {
      id: 'fp5',
      kind: 'Club',
      username: 'mei',
      initial: 'M',
      when: '9h',
      clubName: 'Manhwa Readers',
      text: 'Spoiler-free thread: which long manhwa is actually worth starting this year?',
      likes: 31,
      liked: false,
      comments: [],
    },
  ],
  vibe: {
    action: 0,
    titleIndex: 0,
    customTitle: '',
    mood: 0,
    locationLevel: 3,
    active: true,
  },
  arena: {
    featuredVote: null,
    pollVote: null,
    customPolls: [],
    customVersus: [],
  },
  chats: {
    lin: [
      { id: 'm1', from: 'them', text: 'Did you finish season two yet?' },
      { id: 'm2', from: 'me', text: "Last night. I think it's a Masterpiece." },
      { id: 'm3', from: 'them', titleId: 'vinland-saga' },
      { id: 'm4', from: 'them', text: 'Same. The pacing is the point. Want to put it in a collection together?' },
      { id: 'm5', from: 'me', text: "Yes, let's call it Slow burns worth the wait." },
    ],
    jail: [
      { id: 'm1', from: 'them', text: 'See you in the Arena!' },
    ],
    aoi: [
      { id: 'm1', from: 'them', text: 'Thanks for the rec! Mushishi is so calming.' },
    ],
    'naruto-club': [
      { id: 'm1', from: 'them', sender: 'mei', text: 'new thread is up — check out the Pain arc discussion!' },
    ],
    'vinland-club': [
      { id: 'm1', from: 'them', sender: 'kai', text: 'episode talk tonight?' },
    ],
  },
  tasteSettings: {
    appearInCircles: true,
    notifyMatches: true,
    groupMembers: ['lin', 'jail', 'aoi'],
  },
  certificates: ['seinen-craft'],
};

function loadInitial() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw);
    return { ...defaultState, ...parsed };
  } catch {
    return defaultState;
  }
}

export function AppProvider({ children }) {
  const [state, setState] = useState(loadInitial);
  const [route, setRoute] = useState({ page: 'home', params: {} });
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);
  const [modal, setModal] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const navigate = (page, params = {}) => {
    setRoute({ page, params });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setVerdict = (titleId, tierKey) => {
    setState((prev) => {
      const next = { ...prev.verdicts };
      if (next[titleId] === tierKey) {
        delete next[titleId];
        showToast('Verdict cleared');
      } else {
        next[titleId] = tierKey;
        showToast('Verdict saved');
      }
      return { ...prev, verdicts: next };
    });
  };

  const saveReview = (titleId, tierKey, text, spoiler) => {
    const title = TITLES.find((t) => t.id === titleId);
    setState((prev) => {
      const nextVerdicts = { ...prev.verdicts, [titleId]: tierKey };
      const newReview = text.trim()
        ? [
            {
              id: 'r_' + Date.now(),
              titleId,
              username: prev.user.username,
              initial: prev.user.initial,
              tier: tierKey,
              when: 'Just now',
              text: text.trim(),
              helpful: 0,
              spoiler,
              liked: false,
            },
            ...prev.reviews,
          ]
        : prev.reviews;
      return { ...prev, verdicts: nextVerdicts, reviews: newReview };
    });
    showToast(`Saved verdict for ${title?.title || 'title'}`);
  };

  const updateLibrary = (titleId, status, progress) => {
    setState((prev) => ({
      ...prev,
      library: {
        ...prev.library,
        [titleId]: { status, progress },
      },
    }));
    showToast('Library updated');
  };

  const toggleCollectionLike = (colId) => {
    setState((prev) => {
      const liked = prev.likedCollections.includes(colId);
      const likedCollections = liked
        ? prev.likedCollections.filter((id) => id !== colId)
        : [...prev.likedCollections, colId];
      return { ...prev, likedCollections };
    });
  };

  const toggleCollectionFollow = (colId) => {
    setState((prev) => {
      const following = prev.followedCollections.includes(colId);
      const followedCollections = following
        ? prev.followedCollections.filter((id) => id !== colId)
        : [...prev.followedCollections, colId];
      showToast(following ? 'Unfollowed collection' : 'Following collection');
      return { ...prev, followedCollections };
    });
  };

  const createCollection = ({ title, description, firstTitleId }) => {
    const id = 'col_' + Date.now();
    const first = TITLES.find((t) => t.id === firstTitleId) || TITLES[0];
    const newCol = {
      id,
      title: title.trim() || 'Untitled collection',
      description: description.trim() || 'Curated list.',
      by: state.user.username,
      likes: 1,
      updated: 'Just now',
      tiles: [first.g, 'g2', 'g3', 'g5'],
      items: [{ titleId: first.id, note: 'Added when creating this collection.' }],
      category: 'Mine',
    };
    setState((prev) => ({
      ...prev,
      collections: [newCol, ...prev.collections],
    }));
    showToast('Collection created');
    navigate('collection', { id });
  };

  const addTitleToCollection = (colId, titleId, note = '') => {
    setState((prev) => ({
      ...prev,
      collections: prev.collections.map((c) => {
        if (c.id !== colId) return c;
        if (c.items.some((it) => it.titleId === titleId)) return c;
        return {
          ...c,
          updated: 'Just now',
          items: [...c.items, { titleId, note: note || 'Added to collection.' }],
        };
      }),
    }));
    showToast('Added to collection');
  };

  const toggleFollowUser = (username) => {
    setState((prev) => {
      const isFol = prev.followedUsers.includes(username);
      const followedUsers = isFol
        ? prev.followedUsers.filter((u) => u !== username)
        : [...prev.followedUsers, username];
      showToast(isFol ? `Unfollowed ${username}` : `Following ${username}`);
      return { ...prev, followedUsers };
    });
  };

  const toggleClubJoin = (clubId) => {
    setState((prev) => ({
      ...prev,
      clubs: prev.clubs.map((c) =>
        c.id === clubId ? { ...c, joined: !c.joined } : c
      ),
    }));
  };

  const addClubThread = (clubId, title, tag) => {
    const cls = tag === 'Spoilers' ? 't-warn' : tag === 'Theories' ? 't-th' : 't-ok';
    setState((prev) => ({
      ...prev,
      clubs: prev.clubs.map((c) => {
        if (c.id !== clubId) return c;
        return {
          ...c,
          threads: [
            {
              id: 'th_' + Date.now(),
              user: prev.user.username,
              i: prev.user.initial,
              title,
              tag,
              cls,
              when: 'Just now',
              replies: 0,
            },
            ...c.threads,
          ],
        };
      }),
    }));
    showToast('Discussion posted');
  };

  const addFeedPost = (kind, text, extra = {}) => {
    setState((prev) => ({
      ...prev,
      feedPosts: [
        {
          id: 'fp_' + Date.now(),
          kind,
          username: prev.user.username,
          initial: prev.user.initial,
          when: 'Just now',
          text,
          likes: 0,
          liked: false,
          comments: [],
          ...extra,
        },
        ...prev.feedPosts,
      ],
    }));
    showToast('Posted to Kanongram');
  };

  const toggleFeedLike = (postId) => {
    setState((prev) => ({
      ...prev,
      feedPosts: prev.feedPosts.map((p) =>
        p.id === postId
          ? { ...p, liked: !p.liked, likes: (p.likes || 0) + (p.liked ? -1 : 1) }
          : p
      ),
    }));
  };

  const voteFeedPoll = (postId, idx) => {
    setState((prev) => ({
      ...prev,
      feedPosts: prev.feedPosts.map((p) => {
        if (p.id !== postId) return p;
        const options = p.options.map((o, i) => ({
          ...o,
          votes:
            i === idx
              ? o.votes + (p.votedIndex === idx ? 0 : 1)
              : i === p.votedIndex
              ? Math.max(0, o.votes - 1)
              : o.votes,
        }));
        return { ...p, options, votedIndex: idx };
      }),
    }));
  };

  const sendChatMessage = (chatId, payload) => {
    setState((prev) => {
      const list = prev.chats[chatId] || [];
      return {
        ...prev,
        chats: {
          ...prev.chats,
          [chatId]: [...list, { id: 'm_' + Date.now(), from: 'me', ...payload }],
        },
      };
    });
  };

  const loginUser = (username) => {
    const clean = (username || 'jail').trim().toLowerCase() || 'jail';
    const known = USERS[clean];
    setState((prev) => ({
      ...prev,
      user: {
        loggedIn: true,
        username: known ? known.username : clean,
        initial: clean.charAt(0).toUpperCase(),
        bio: known ? known.bio : 'New to Kanon Light.',
        joined: known ? known.joined : 'December 2026',
        tasteCardTitle: known ? known.tasteCardTitle : 'Explorer',
      },
    }));
    showToast(`Welcome back, ${clean}`);
    navigate('home');
  };

  const logoutUser = () => {
    setState((prev) => ({
      ...prev,
      user: { ...prev.user, loggedIn: false },
    }));
    showToast('Logged out');
    navigate('login');
  };

  const earnCertificate = (examId) => {
    setState((prev) => ({
      ...prev,
      certificates: prev.certificates.includes(examId)
        ? prev.certificates
        : [...prev.certificates, examId],
    }));
    showToast('Certificate earned and saved to your profile!');
  };

  return (
    <AppContext.Provider
      value={{
        state,
        setState,
        route,
        navigate,
        searchQuery,
        setSearchQuery,
        toast,
        showToast,
        modal,
        setModal,
        setVerdict,
        saveReview,
        updateLibrary,
        toggleCollectionLike,
        toggleCollectionFollow,
        createCollection,
        addTitleToCollection,
        toggleFollowUser,
        toggleClubJoin,
        addClubThread,
        addFeedPost,
        toggleFeedLike,
        voteFeedPoll,
        sendChatMessage,
        loginUser,
        logoutUser,
        earnCertificate,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
