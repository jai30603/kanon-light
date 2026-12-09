export const TIERS = {
  goated: { key: 'goated', cls: 't-goated', name: 'GOATED', color: '#FFD166', desc: 'An all-time favorite. It changed how you see the medium.' },
  master: { key: 'master', cls: 't-master', name: 'Masterpiece', color: '#B7A2FF', desc: 'Exceptional work that everyone should experience once.' },
  solid: { key: 'solid', cls: 't-solid', name: 'Solid', color: '#6DB9FF', desc: 'Good and worth your time. A safe recommendation.' },
  once: { key: 'once', cls: 't-once', name: 'One-time watch', color: '#A9B2C2', desc: 'Enjoyable once. You would not return to it.' },
  notme: { key: 'notme', cls: 't-notme', name: 'Not for me', color: '#F1965C', desc: 'It may be well made, but it did not land with you.' },
  skip: { key: 'skip', cls: 't-skip', name: 'Skip', color: '#E5565B', desc: 'You would not recommend it to anyone.' }
};

export const TIER_ORDER = ['goated', 'master', 'solid', 'once', 'notme', 'skip'];

export const TITLES = [
  {
    id: 'berserk',
    title: 'Berserk',
    nativeTitle: 'ベルセルク',
    type: 'Manga',
    format: 'Manga',
    year: 1989,
    meta: '1989 · Dark fantasy',
    heroMeta: 'Manga · 1989 to present',
    episodesLabel: '376+ chapters',
    totalUnits: 376,
    unitName: 'Chapters read',
    status: 'Ongoing',
    studio: 'Young Animal',
    source: 'Original',
    ini: 'BE',
    g: 'g1',
    tier: 'master',
    genres: ['Dark fantasy', 'Action', 'Adventure', 'Drama'],
    synopsis: "Kentaro Miura's dark fantasy epic. See where the community lands, then add your own verdict.",
    verdictCount: 2410,
    breakdown: { goated: 34, master: 42, solid: 15, once: 5, notme: 3, skip: 1 },
    circleRatings: [
      { user: 'lin', tier: 'master' },
      { user: 'jail', tier: 'goated' },
      { user: 'aoi', tier: 'master' }
    ],
    reviews: [
      { id: 'r-be-1', user: 'lin', tier: 'master', when: '3 days ago', helpful: 42, text: 'The Golden Age arc remains one of the best-constructed tragedies in manga.' },
      { id: 'r-be-2', user: 'kai', tier: 'goated', when: '1 week ago', helpful: 31, text: 'Every panel feels hand-carved. Nothing else matches its weight.' }
    ],
    similarIds: ['vinland-saga', 'monster', 'chainsaw-man', 'pluto', 'frieren', 'attack-on-titan']
  },
  {
    id: 'vinland-saga',
    title: 'Vinland Saga',
    nativeTitle: 'ヴィンランド・サガ',
    type: 'Anime',
    format: 'TV',
    year: 2019,
    meta: '2019 · Historical',
    heroMeta: '2019 · 24 episodes (season 1) · Finished',
    episodesLabel: '24 (season 1)',
    totalUnits: 24,
    unitName: 'Episodes watched',
    status: 'Finished',
    studio: 'Wit Studio',
    source: 'Manga',
    ini: 'VS',
    g: 'g5',
    tier: 'master',
    genres: ['Action', 'Adventure', 'Drama', 'Historical'],
    synopsis: "A warrior's coming-of-age story set in the Viking age, following a young man pulled into war and revenge. Sample description written for this mockup. Real synopses will come from our own catalog with their sources shown.",
    verdictCount: 1280,
    breakdown: { goated: 18, master: 41, solid: 27, once: 9, notme: 3, skip: 2 },
    circleRatings: [
      { user: 'lin', tier: 'master' },
      { user: 'jail', tier: 'goated' },
      { user: 'aoi', tier: 'solid' }
    ],
    reviews: [
      { id: 'r-vs-1', user: 'lin', tier: 'master', when: '2 days ago', helpful: 29, text: 'Season two changes what the story is about, and it earns every minute. Slow on purpose, and worth it.' },
      { id: 'r-vs-2', user: 'jail', tier: 'goated', when: '1 week ago', helpful: 18, text: 'The first season hooked me with the fights, and the story kept growing after that. Sample review text.' }
    ],
    similarIds: ['berserk', 'monster', 'dungeon-meshi', 'frieren', 'chainsaw-man', 'solo-leveling']
  },
  {
    id: 'frieren',
    title: "Frieren: Beyond Journey's End",
    shortTitle: 'Frieren',
    nativeTitle: '葬送のフリーレン',
    type: 'Anime',
    format: 'TV',
    year: 2023,
    meta: '2023 · Fantasy',
    heroMeta: '2023 · 28 episodes · Finished',
    episodesLabel: '28',
    totalUnits: 28,
    unitName: 'Episodes watched',
    status: 'Finished',
    studio: 'Madhouse',
    source: 'Manga',
    ini: 'FR',
    g: 'g2',
    tier: 'goated',
    genres: ['Fantasy', 'Adventure', 'Drama'],
    synopsis: 'After a ten-year quest to defeat the Demon King, an elven mage outlives her companions and sets out to understand the people she traveled with.',
    verdictCount: 1940,
    breakdown: { goated: 44, master: 36, solid: 14, once: 4, notme: 1, skip: 1 },
    circleRatings: [
      { user: 'lin', tier: 'goated' },
      { user: 'jail', tier: 'goated' },
      { user: 'aoi', tier: 'goated' }
    ],
    reviews: [
      { id: 'r-fr-1', user: 'aoi', tier: 'goated', when: '1 day ago', helpful: 54, text: 'The quiet payoff is the point. Every small detour matters.' }
    ],
    similarIds: ['mushishi', 'dungeon-meshi', 'vinland-saga', 'fullmetal-alchemist', 'pluto']
  },
  {
    id: 'solo-leveling',
    title: 'Solo Leveling',
    nativeTitle: '나 혼자만 레벨업',
    type: 'Manhwa',
    format: 'Webtoon',
    year: 2018,
    meta: '2018 · Action',
    heroMeta: '2018 · 179 chapters · Finished',
    episodesLabel: '179 chapters',
    totalUnits: 179,
    unitName: 'Chapters read',
    status: 'Finished',
    studio: 'REDICE Studio',
    source: 'Web Novel',
    ini: 'SL',
    g: 'g1',
    tier: 'solid',
    genres: ['Action', 'Fantasy', 'Adventure'],
    synopsis: 'The weakest hunter of all mankind discovers a hidden system that lets him level up alone.',
    verdictCount: 1620,
    breakdown: { goated: 14, master: 22, solid: 41, once: 16, notme: 5, skip: 2 },
    circleRatings: [
      { user: 'lin', tier: 'solid' },
      { user: 'jail', tier: 'once' },
      { user: 'ren', tier: 'goated' }
    ],
    reviews: [
      { id: 'r-sl-1', user: 'jail', tier: 'once', when: '4 days ago', helpful: 15, text: 'Great fights and a quick pace, but I would not read it twice.' }
    ],
    similarIds: ['tower-of-god', 'chainsaw-man', 'attack-on-titan', 'naruto']
  },
  {
    id: 'monster',
    title: 'Monster',
    nativeTitle: 'モンスター',
    type: 'Manga',
    format: 'Manga',
    year: 1994,
    meta: '1994 · Thriller',
    heroMeta: '1994 · 162 chapters · Finished',
    episodesLabel: '162 chapters',
    totalUnits: 162,
    unitName: 'Chapters read',
    status: 'Finished',
    studio: 'Big Comic Original',
    source: 'Original',
    ini: 'MO',
    g: 'g3',
    tier: 'master',
    genres: ['Thriller', 'Mystery', 'Drama'],
    synopsis: 'A brilliant neurosurgeon chooses to save a young boy over a politician, only to spend years hunting the monster that boy becomes.',
    verdictCount: 1120,
    breakdown: { goated: 26, master: 48, solid: 19, once: 4, notme: 2, skip: 1 },
    circleRatings: [
      { user: 'lin', tier: 'master' },
      { user: 'kai', tier: 'master' },
      { user: 'aoi', tier: 'master' }
    ],
    reviews: [
      { id: 'r-mo-1', user: 'lin', tier: 'master', when: '1 day ago', helpful: 37, text: 'A long chase that rewards patience.' }
    ],
    similarIds: ['pluto', 'vinland-saga', 'berserk', 'lord-of-the-mysteries']
  },
  {
    id: 'dungeon-meshi',
    title: 'Dungeon Meshi',
    nativeTitle: 'ダンジョン飯',
    type: 'Manga',
    format: 'Manga',
    year: 2014,
    meta: '2014 · Fantasy',
    heroMeta: '2014 · 97 chapters · Finished',
    episodesLabel: '97 chapters',
    totalUnits: 97,
    unitName: 'Chapters read',
    status: 'Finished',
    studio: 'Harta',
    source: 'Original',
    ini: 'DM',
    g: 'g4',
    tier: 'solid',
    genres: ['Fantasy', 'Comedy', 'Adventure'],
    synopsis: 'To rescue his sister from a dragon without running out of supplies, Laios and his party decide to cook and eat the monsters of the dungeon.',
    verdictCount: 890,
    breakdown: { goated: 19, master: 31, solid: 39, once: 8, notme: 2, skip: 1 },
    circleRatings: [
      { user: 'mei', tier: 'master' },
      { user: 'jail', tier: 'solid' },
      { user: 'aoi', tier: 'solid' }
    ],
    reviews: [],
    similarIds: ['frieren', 'mushishi', 'fullmetal-alchemist']
  },
  {
    id: 'chainsaw-man',
    title: 'Chainsaw Man',
    nativeTitle: 'チェンソーマン',
    type: 'Manga',
    format: 'Manga',
    year: 2018,
    meta: '2018 · Action',
    heroMeta: '2018 · Part 1 & 2 · Ongoing',
    episodesLabel: '180+ chapters',
    totalUnits: 180,
    unitName: 'Chapters read',
    status: 'Ongoing',
    studio: 'Shonen Jump+',
    source: 'Original',
    ini: 'CM',
    g: 'g3',
    tier: 'once',
    genres: ['Action', 'Dark fantasy', 'Drama'],
    synopsis: 'Denji merges with his chainsaw devil Pochita to pay off his debts and chase a normal life.',
    verdictCount: 1510,
    breakdown: { goated: 16, master: 28, solid: 34, once: 15, notme: 5, skip: 2 },
    circleRatings: [
      { user: 'lin', tier: 'once' },
      { user: 'kai', tier: 'master' }
    ],
    reviews: [],
    similarIds: ['berserk', 'attack-on-titan', 'solo-leveling']
  },
  {
    id: 'fullmetal-alchemist',
    title: 'Fullmetal Alchemist: Brotherhood',
    nativeTitle: '鋼の錬金術師 FULLMETAL ALCHEMIST',
    type: 'Anime',
    format: 'TV',
    year: 2009,
    meta: '2009 · Adventure',
    heroMeta: '2009 · 64 episodes · Finished',
    episodesLabel: '64',
    totalUnits: 64,
    unitName: 'Episodes watched',
    status: 'Finished',
    studio: 'Bones',
    source: 'Manga',
    ini: 'FA',
    g: 'g6',
    tier: 'goated',
    genres: ['Adventure', 'Fantasy', 'Drama', 'Action'],
    synopsis: 'Two brothers search for the Philosopher’s Stone to restore their bodies after a forbidden alchemy ritual goes wrong.',
    verdictCount: 2890,
    breakdown: { goated: 48, master: 36, solid: 12, once: 3, notme: 1, skip: 0 },
    circleRatings: [
      { user: 'lin', tier: 'goated' },
      { user: 'jail', tier: 'goated' },
      { user: 'mei', tier: 'goated' }
    ],
    reviews: [],
    similarIds: ['frieren', 'attack-on-titan', 'vinland-saga']
  },
  {
    id: 'mushishi',
    title: 'Mushishi',
    nativeTitle: '蟲師',
    type: 'Manga',
    format: 'Manga',
    year: 1999,
    meta: '1999 · Slice of life',
    heroMeta: '1999 · 50 chapters · Finished',
    episodesLabel: '50 chapters',
    totalUnits: 50,
    unitName: 'Chapters read',
    status: 'Finished',
    studio: 'Afternoon',
    source: 'Original',
    ini: 'MU',
    g: 'g4',
    tier: 'solid',
    genres: ['Slice of life', 'Mystery', 'Fantasy'],
    synopsis: 'Ginko wanders the countryside studying Mushi—primitive lifeforms that quietly disrupt human lives.',
    verdictCount: 640,
    breakdown: { goated: 21, master: 34, solid: 33, once: 8, notme: 3, skip: 1 },
    circleRatings: [{ user: 'lin', tier: 'solid' }, { user: 'aoi', tier: 'master' }],
    reviews: [],
    similarIds: ['frieren', 'planetes', 'dungeon-meshi']
  },
  {
    id: 'planetes',
    title: 'Planetes',
    nativeTitle: 'プラネテス',
    type: 'Manga',
    format: 'Manga',
    year: 1999,
    meta: '1999 · Sci-fi',
    heroMeta: '1999 · 26 chapters · Finished',
    episodesLabel: '26 chapters',
    totalUnits: 26,
    unitName: 'Chapters read',
    status: 'Finished',
    studio: 'Morning',
    source: 'Original',
    ini: 'PL',
    g: 'g1',
    tier: 'solid',
    genres: ['Sci-fi', 'Drama', 'Slice of life'],
    synopsis: 'In 2075, an orbital debris collection crew cleans up space junk while dreaming of deeper exploration.',
    verdictCount: 410,
    breakdown: { goated: 14, master: 35, solid: 39, once: 9, notme: 2, skip: 1 },
    circleRatings: [{ user: 'lin', tier: 'solid' }, { user: 'yuki', tier: 'master' }],
    reviews: [],
    similarIds: ['vinland-saga', 'mushishi', 'pluto']
  },
  {
    id: 'pluto',
    title: 'Pluto',
    nativeTitle: 'プルートゥ',
    type: 'Manga',
    format: 'Manga',
    year: 2003,
    meta: '2003 · Mystery',
    heroMeta: '2003 · 65 chapters · Finished',
    episodesLabel: '65 chapters',
    totalUnits: 65,
    unitName: 'Chapters read',
    status: 'Finished',
    studio: 'Big Comic Original',
    source: 'Original',
    ini: 'PU',
    g: 'g3',
    tier: 'master',
    genres: ['Mystery', 'Sci-fi', 'Thriller'],
    synopsis: 'A Europol robot detective investigates a series of murders targeting the world’s seven greatest robots.',
    verdictCount: 730,
    breakdown: { goated: 22, master: 45, solid: 25, once: 6, notme: 1, skip: 1 },
    circleRatings: [{ user: 'lin', tier: 'master' }, { user: 'aoi', tier: 'master' }],
    reviews: [],
    similarIds: ['monster', 'planetes', 'vinland-saga']
  },
  {
    id: 'tower-of-god',
    title: 'Tower of God',
    nativeTitle: '신의 탑',
    type: 'Manhwa',
    format: 'Webtoon',
    year: 2010,
    meta: '2010 · Fantasy',
    heroMeta: '2010 · 600+ chapters · Ongoing',
    episodesLabel: '600+ chapters',
    totalUnits: 600,
    unitName: 'Chapters read',
    status: 'Ongoing',
    studio: 'Naver Webtoon',
    source: 'Original',
    ini: 'TG',
    g: 'g6',
    tier: 'once',
    genres: ['Fantasy', 'Action', 'Adventure'],
    synopsis: 'Bam enters a mysterious tower to chase Rachel, facing deadly tests on every floor.',
    verdictCount: 950,
    breakdown: { goated: 12, master: 21, solid: 36, once: 20, notme: 8, skip: 3 },
    circleRatings: [{ user: 'sora', tier: 'solid' }, { user: 'lin', tier: 'solid' }],
    reviews: [],
    similarIds: ['solo-leveling', 'naruto', 'lord-of-the-mysteries']
  },
  {
    id: 'lord-of-the-mysteries',
    title: 'Lord of the Mysteries',
    nativeTitle: '诡秘之主',
    type: 'Novel',
    format: 'Web Novel',
    year: 2018,
    meta: '2018 · Mystery',
    heroMeta: '2018 · 1,432 chapters · Finished',
    episodesLabel: '1,432 chapters',
    totalUnits: 1432,
    unitName: 'Chapters read',
    status: 'Finished',
    studio: 'Qidian',
    source: 'Original',
    ini: 'LM',
    g: 'g5',
    tier: 'solid',
    genres: ['Mystery', 'Fantasy', 'Thriller'],
    synopsis: 'Waking up in a Victorian world of steam, occultism, and ancient gods, Klein Moretti steps into the Beyonders’ hidden world.',
    verdictCount: 520,
    breakdown: { goated: 29, master: 36, solid: 24, once: 7, notme: 3, skip: 1 },
    circleRatings: [{ user: 'jail', tier: 'master' }],
    reviews: [],
    similarIds: ['monster', 'pluto', 'tower-of-god']
  },
  {
    id: 'naruto',
    title: 'Naruto',
    nativeTitle: 'ナルト',
    type: 'Anime',
    format: 'TV',
    year: 2002,
    meta: '2002 · Action',
    heroMeta: '2002 · 220 episodes · Finished',
    episodesLabel: '220',
    totalUnits: 220,
    unitName: 'Episodes watched',
    status: 'Finished',
    studio: 'Pierrot',
    source: 'Manga',
    ini: 'NA',
    g: 'g1',
    tier: 'solid',
    genres: ['Action', 'Adventure', 'Fantasy'],
    synopsis: 'An outcast ninja boy with a sealed fox spirit dreams of becoming Hokage and earning his village’s respect.',
    verdictCount: 3420,
    breakdown: { goated: 24, master: 22, solid: 35, once: 12, notme: 5, skip: 2 },
    circleRatings: [{ user: 'jail', tier: 'solid' }, { user: 'kai', tier: 'solid' }],
    reviews: [],
    similarIds: ['bleach', 'fullmetal-alchemist', 'tower-of-god']
  },
  {
    id: 'bleach',
    title: 'Bleach',
    nativeTitle: 'ブリーチ',
    type: 'Anime',
    format: 'TV',
    year: 2004,
    meta: '2004 · Action',
    heroMeta: '2004 · 366 episodes · Finished',
    episodesLabel: '366',
    totalUnits: 366,
    unitName: 'Episodes watched',
    status: 'Finished',
    studio: 'Pierrot',
    source: 'Manga',
    ini: 'BL',
    g: 'g5',
    tier: 'solid',
    genres: ['Action', 'Fantasy', 'Adventure'],
    synopsis: 'Ichigo Kurosaki inherits the powers of a Soul Reaper and defends the living world from Hollows.',
    verdictCount: 2780,
    breakdown: { goated: 18, master: 21, solid: 39, once: 14, notme: 5, skip: 3 },
    circleRatings: [{ user: 'kai', tier: 'solid' }],
    reviews: [],
    similarIds: ['naruto', 'chainsaw-man', 'solo-leveling']
  },
  {
    id: 'attack-on-titan',
    title: 'Attack on Titan',
    nativeTitle: '進撃の巨人',
    type: 'Anime',
    format: 'TV',
    year: 2013,
    meta: '2013 · Action',
    heroMeta: '2013 · 89 episodes · Finished',
    episodesLabel: '89',
    totalUnits: 89,
    unitName: 'Episodes watched',
    status: 'Finished',
    studio: 'Wit Studio / MAPPA',
    source: 'Manga',
    ini: 'AT',
    g: 'g5',
    tier: 'master',
    genres: ['Action', 'Drama', 'Mystery', 'Dark fantasy'],
    synopsis: 'Humanity lives behind colossal walls to survive giant man-eating Titans, until the outer wall falls.',
    verdictCount: 3890,
    breakdown: { goated: 35, master: 39, solid: 17, once: 5, notme: 3, skip: 1 },
    circleRatings: [{ user: 'kai', tier: 'goated' }, { user: 'lin', tier: 'master' }],
    reviews: [],
    similarIds: ['vinland-saga', 'fullmetal-alchemist', 'chainsaw-man']
  }
];

export const USERS = [
  {
    username: 'lin',
    initial: 'L',
    g: 'g1',
    joined: 'November 2026',
    bio: 'Slow burns, quiet dramas and long manga. Sample bio for this mockup.',
    badge: 'Founding member',
    tasteTitle: 'The Slow Burner',
    tastePct: 96,
    shared: 48,
    agreeCount: 46,
    agreeTitles: 'Vinland Saga, Monster',
    ang: -80,
    verdictsCount: 128,
    reviewsCount: 24,
    collectionsCount: 6,
    followers: '1.2k',
    followingCount: 210,
    vibe: { act: 'Watching', title: 'Frieren', area: 'Pune area', mood: 'cozy' },
    topPicks: [
      { titleId: 'frieren', tier: 'goated' },
      { titleId: 'vinland-saga', tier: 'master' },
      { titleId: 'monster', tier: 'master' },
      { titleId: 'mushishi', tier: 'solid' },
      { titleId: 'pluto', tier: 'master' }
    ],
    breakdown: [
      { label: 'GOATED', count: 12, pct: 9.4, color: '#FFD166' },
      { label: 'Masterpiece', count: 38, pct: 29.7, color: '#B7A2FF' },
      { label: 'Solid', count: 41, pct: 32, color: '#6DB9FF' },
      { label: 'One-time watch', count: 22, pct: 17.2, color: '#A9B2C2' },
      { label: 'Not for me', count: 9, pct: 7, color: '#F1965C' },
      { label: 'Skip', count: 6, pct: 4.7, color: '#E5565B' }
    ],
    dna: [{ g: 'Fantasy', p: 76 }, { g: 'Drama', p: 80 }, { g: 'Thriller', p: 52 }, { g: 'Slice of life', p: 63 }],
    compareAgree: [
      { titleId: 'vinland-saga', tier: 'master' },
      { titleId: 'monster', tier: 'master' },
      { titleId: 'frieren', tier: 'goated' },
      { titleId: 'mushishi', tier: 'solid' }
    ],
    compareSplit: [
      { titleId: 'chainsaw-man', you: 'goated', them: 'once' },
      { titleId: 'solo-leveling', you: 'notme', them: 'solid' }
    ],
    compareTryNext: [
      { titleId: 'pluto', tier: 'master' },
      { titleId: 'planetes', tier: 'solid' },
      { titleId: 'tower-of-god', tier: 'solid' }
    ]
  },
  {
    username: 'jail',
    initial: 'J',
    g: 'g5',
    joined: 'November 2026',
    bio: 'Action, fantasy, and cozy dungeon cooking. Tracking every anime and manhwa I finish.',
    badge: 'Founding member',
    tasteTitle: 'The Worldbuilder',
    tastePct: 94,
    shared: 41,
    agreeCount: 38,
    agreeTitles: 'Frieren, Berserk',
    ang: -20,
    verdictsCount: 118,
    reviewsCount: 19,
    collectionsCount: 4,
    followers: '840',
    followingCount: 165,
    vibe: { act: 'Watching', title: 'Naruto', area: 'Mumbai area', mood: 'hyped' },
    topPicks: [
      { titleId: 'fullmetal-alchemist', tier: 'goated' },
      { titleId: 'frieren', tier: 'goated' },
      { titleId: 'berserk', tier: 'goated' },
      { titleId: 'vinland-saga', tier: 'goated' },
      { titleId: 'lord-of-the-mysteries', tier: 'master' }
    ],
    breakdown: [
      { label: 'GOATED', count: 16, pct: 13.6, color: '#FFD166' },
      { label: 'Masterpiece', count: 34, pct: 28.8, color: '#B7A2FF' },
      { label: 'Solid', count: 40, pct: 33.9, color: '#6DB9FF' },
      { label: 'One-time watch', count: 18, pct: 15.2, color: '#A9B2C2' },
      { label: 'Not for me', count: 7, pct: 5.9, color: '#F1965C' },
      { label: 'Skip', count: 3, pct: 2.6, color: '#E5565B' }
    ],
    dna: [{ g: 'Fantasy', p: 82 }, { g: 'Drama', p: 71 }, { g: 'Thriller', p: 58 }, { g: 'Slice of life', p: 44 }],
    compareAgree: [
      { titleId: 'frieren', tier: 'goated' },
      { titleId: 'berserk', tier: 'goated' },
      { titleId: 'fullmetal-alchemist', tier: 'goated' }
    ],
    compareSplit: [
      { titleId: 'solo-leveling', you: 'solid', them: 'once' }
    ],
    compareTryNext: [
      { titleId: 'lord-of-the-mysteries', tier: 'master' },
      { titleId: 'dungeon-meshi', tier: 'solid' }
    ]
  },
  {
    username: 'aoi',
    initial: 'A',
    g: 'g2',
    joined: 'November 2026',
    bio: 'Rainy-day anime, quiet slice of life, and thoughtful mysteries.',
    badge: 'Critic',
    tasteTitle: 'The Quiet Observer',
    tastePct: 91,
    shared: 37,
    agreeCount: 33,
    agreeTitles: 'Mushishi, Pluto',
    ang: 35,
    verdictsCount: 94,
    reviewsCount: 31,
    collectionsCount: 5,
    followers: '690',
    followingCount: 142,
    vibe: { act: 'Watching', title: 'Frieren', area: 'London area', mood: 'cozy' },
    topPicks: [
      { titleId: 'mushishi', tier: 'master' },
      { titleId: 'pluto', tier: 'master' },
      { titleId: 'frieren', tier: 'goated' },
      { titleId: 'monster', tier: 'master' },
      { titleId: 'vinland-saga', tier: 'solid' }
    ],
    breakdown: [
      { label: 'GOATED', count: 9, pct: 9.6, color: '#FFD166' },
      { label: 'Masterpiece', count: 31, pct: 33, color: '#B7A2FF' },
      { label: 'Solid', count: 32, pct: 34, color: '#6DB9FF' },
      { label: 'One-time watch', count: 14, pct: 14.9, color: '#A9B2C2' },
      { label: 'Not for me', count: 6, pct: 6.4, color: '#F1965C' },
      { label: 'Skip', count: 2, pct: 2.1, color: '#E5565B' }
    ],
    dna: [{ g: 'Fantasy', p: 70 }, { g: 'Drama', p: 78 }, { g: 'Thriller', p: 64 }, { g: 'Slice of life', p: 84 }],
    compareAgree: [
      { titleId: 'mushishi', tier: 'master' },
      { titleId: 'pluto', tier: 'master' },
      { titleId: 'frieren', tier: 'goated' }
    ],
    compareSplit: [
      { titleId: 'vinland-saga', you: 'master', them: 'solid' }
    ],
    compareTryNext: [
      { titleId: 'planetes', tier: 'solid' }
    ]
  },
  { username: 'mei', initial: 'M', g: 'g3', joined: 'November 2026', bio: 'Stories that end well and club threads.', badge: 'Mod', tasteTitle: 'The Completionist', tastePct: 88, shared: 33, agreeCount: 29, agreeTitles: 'Dungeon Meshi', ang: 95, verdictsCount: 86, reviewsCount: 16, collectionsCount: 7, followers: '510', followingCount: 120, vibe: { act: 'Reading', title: 'Dungeon Meshi', area: 'Tokyo area', mood: 'cozy' }, topPicks: [{ titleId: 'dungeon-meshi', tier: 'master' }, { titleId: 'fullmetal-alchemist', tier: 'goated' }], breakdown: [], dna: [{ g: 'Fantasy', p: 80 }, { g: 'Drama', p: 65 }, { g: 'Thriller', p: 45 }, { g: 'Slice of life', p: 72 }], compareAgree: [{ titleId: 'fullmetal-alchemist', tier: 'goated' }], compareSplit: [], compareTryNext: [{ titleId: 'dungeon-meshi', tier: 'master' }] },
  { username: 'kai', initial: 'K', g: 'g4', joined: 'November 2026', bio: 'Arena regular. High-stakes action and complex villains.', badge: 'Critic', tasteTitle: 'The Duelist', tastePct: 84, shared: 29, agreeCount: 24, agreeTitles: 'Attack on Titan', ang: 150, verdictsCount: 102, reviewsCount: 21, collectionsCount: 3, followers: '430', followingCount: 98, vibe: { act: 'Rewatching', title: 'Monster', area: 'Tokyo area', mood: 'chilling' }, topPicks: [{ titleId: 'attack-on-titan', tier: 'goated' }, { titleId: 'berserk', tier: 'goated' }], breakdown: [], dna: [{ g: 'Fantasy', p: 68 }, { g: 'Drama', p: 74 }, { g: 'Thriller', p: 82 }, { g: 'Slice of life', p: 28 }], compareAgree: [{ titleId: 'attack-on-titan', tier: 'goated' }], compareSplit: [], compareTryNext: [{ titleId: 'berserk', tier: 'goated' }] },
  { username: 'sora', initial: 'S', g: 'g6', joined: 'November 2026', bio: 'Fantasy with great food and long climbs.', badge: 'Member', tasteTitle: 'The Explorer', tastePct: 79, shared: 26, agreeCount: 20, agreeTitles: 'Tower of God', ang: 205, verdictsCount: 64, reviewsCount: 11, collectionsCount: 4, followers: '280', followingCount: 90, vibe: { act: 'Watching', title: 'Frieren', area: 'Mumbai area', mood: 'cozy' }, topPicks: [{ titleId: 'tower-of-god', tier: 'solid' }, { titleId: 'dungeon-meshi', tier: 'solid' }], breakdown: [], dna: [{ g: 'Fantasy', p: 88 }, { g: 'Drama', p: 52 }, { g: 'Thriller', p: 40 }, { g: 'Slice of life', p: 60 }], compareAgree: [], compareSplit: [], compareTryNext: [{ titleId: 'tower-of-god', tier: 'solid' }] },
  { username: 'yuki', initial: 'Y', g: 'g1', joined: 'November 2026', bio: 'Hard sci-fi and grounded space stories.', badge: 'Member', tasteTitle: 'The Astronaut', tastePct: 74, shared: 22, agreeCount: 16, agreeTitles: 'Planetes', ang: 255, verdictsCount: 51, reviewsCount: 9, collectionsCount: 2, followers: '190', followingCount: 74, vibe: { act: 'Watching', title: 'Dungeon Meshi', area: 'Tokyo area', mood: 'cozy' }, topPicks: [{ titleId: 'planetes', tier: 'master' }], breakdown: [], dna: [{ g: 'Fantasy', p: 44 }, { g: 'Drama', p: 69 }, { g: 'Thriller', p: 62 }, { g: 'Slice of life', p: 58 }], compareAgree: [], compareSplit: [], compareTryNext: [{ titleId: 'planetes', tier: 'master' }] },
  { username: 'ren', initial: 'R', g: 'g3', joined: 'November 2026', bio: 'Fast-paced manhwa and shonen fights.', badge: 'Member', tasteTitle: 'The Sprinter', tastePct: 68, shared: 18, agreeCount: 12, agreeTitles: 'Solo Leveling', ang: 305, verdictsCount: 43, reviewsCount: 6, collectionsCount: 2, followers: '150', followingCount: 82, vibe: { act: 'Reading', title: 'Berserk', area: 'Mumbai area', mood: 'emotional' }, topPicks: [{ titleId: 'solo-leveling', tier: 'goated' }], breakdown: [], dna: [{ g: 'Fantasy', p: 79 }, { g: 'Drama', p: 41 }, { g: 'Thriller', p: 48 }, { g: 'Slice of life', p: 20 }], compareAgree: [], compareSplit: [], compareTryNext: [{ titleId: 'solo-leveling', tier: 'goated' }] }
];

export const COLLECTIONS = [
  {
    id: 'slow-burns',
    title: 'Slow burns worth the wait',
    by: 'lin',
    likes: 214,
    updated: '3 days ago',
    desc: 'Stories that take their time and pay it all back. Sample description for this mockup.',
    mosaic: ['g5', 'g3', 'g2', 'g4'],
    mosaicIni: ['VS', 'MO', 'FR', 'MU'],
    mood: [
      { label: 'GOATED', pct: 17, color: '#FFD166' },
      { label: 'Masterpiece', pct: 42, color: '#B7A2FF' },
      { label: 'Solid', pct: 25, color: '#6DB9FF' },
      { label: 'One-time watch', pct: 8, color: '#A9B2C2' },
      { label: 'Not for me', pct: 8, color: '#F1965C' }
    ],
    items: [
      { titleId: 'vinland-saga', note: 'Revenge story that becomes something else.' },
      { titleId: 'monster', note: 'A long chase that rewards patience.' },
      { titleId: 'frieren', note: 'The quiet payoff is the point.' },
      { titleId: 'mushishi', note: 'One calm story at a time.' },
      { titleId: 'planetes', note: 'Space work, grounded and human.' },
      { titleId: 'pluto', note: 'Slow dread, great last third.' },
      { titleId: 'tower-of-god', note: 'Start now, enjoy the long climb.' },
      { titleId: 'lord-of-the-mysteries', note: 'A slow reveal of the world.' }
    ]
  },
  {
    id: 'manhwa-beginners',
    title: 'Manhwa for beginners',
    by: 'jail',
    likes: 168,
    updated: '5 days ago',
    desc: 'Clean pacing, strong hooks, and easy entry points into webtoons and manhwa.',
    mosaic: ['g5', 'g6', 'g1', 'g3'],
    mosaicIni: ['SL', 'TG', 'VS', 'CM'],
    mood: [
      { label: 'GOATED', pct: 15, color: '#FFD166' },
      { label: 'Masterpiece', pct: 25, color: '#B7A2FF' },
      { label: 'Solid', pct: 45, color: '#6DB9FF' },
      { label: 'One-time watch', pct: 15, color: '#A9B2C2' }
    ],
    items: [
      { titleId: 'solo-leveling', note: 'Fastest hook in the catalog.' },
      { titleId: 'tower-of-god', note: 'Huge world with a classic first test.' }
    ]
  },
  {
    id: 'stories-end-well',
    title: 'Stories that end well',
    by: 'mei',
    likes: 151,
    updated: '1 week ago',
    desc: 'Complete arcs that stick the landing without dragging on.',
    mosaic: ['g4', 'g3', 'g2', 'g5'],
    mosaicIni: ['FA', 'MO', 'PU', 'PL'],
    mood: [
      { label: 'GOATED', pct: 32, color: '#FFD166' },
      { label: 'Masterpiece', pct: 48, color: '#B7A2FF' },
      { label: 'Solid', pct: 20, color: '#6DB9FF' }
    ],
    items: [
      { titleId: 'fullmetal-alchemist', note: 'Still the gold standard for an ending.' },
      { titleId: 'monster', note: 'Every thread ties back together.' },
      { titleId: 'pluto', note: 'Compact, complete, unforgettable.' },
      { titleId: 'planetes', note: 'Quietly sticks the landing.' }
    ]
  },
  {
    id: 'quiet-rainy-days',
    title: 'Quiet anime for rainy days',
    by: 'aoi',
    likes: 133,
    updated: '2 weeks ago',
    desc: 'Gentle pacing, warm atmosphere, and zero rush.',
    mosaic: ['g2', 'g1', 'g6', 'g5'],
    mosaicIni: ['FR', 'MU', 'DM', 'VS'],
    mood: [
      { label: 'GOATED', pct: 30, color: '#FFD166' },
      { label: 'Masterpiece', pct: 40, color: '#B7A2FF' },
      { label: 'Solid', pct: 30, color: '#6DB9FF' }
    ],
    items: [
      { titleId: 'frieren', note: 'Made for a quiet evening.' },
      { titleId: 'mushishi', note: 'Every episode feels like mist over cedar trees.' }
    ]
  },
  {
    id: 'villains-understanding',
    title: 'Villains worth understanding',
    by: 'kai',
    likes: 122,
    updated: '2 weeks ago',
    desc: 'Antagonists whose worldview forces you to think twice.',
    mosaic: ['g3', 'g4', 'g5', 'g1'],
    mosaicIni: ['MO', 'VS', 'BE', 'AT'],
    mood: [
      { label: 'GOATED', pct: 25, color: '#FFD166' },
      { label: 'Masterpiece', pct: 50, color: '#B7A2FF' },
      { label: 'Solid', pct: 25, color: '#6DB9FF' }
    ],
    items: [
      { titleId: 'monster', note: 'Johan Liebert lingers long after the last page.' },
      { titleId: 'vinland-saga', note: 'Askeladd carries the entire first arc.' },
      { titleId: 'berserk', note: 'Complex ambition and betrayal.' }
    ]
  },
  {
    id: 'fantasy-great-food',
    title: 'Fantasy with great food',
    by: 'sora',
    likes: 98,
    updated: '3 weeks ago',
    desc: 'Worldbuilding told through what characters cook and share.',
    mosaic: ['g6', 'g5', 'g4', 'g2'],
    mosaicIni: ['DM', 'FR', 'FA', 'MU'],
    mood: [
      { label: 'GOATED', pct: 20, color: '#FFD166' },
      { label: 'Masterpiece', pct: 35, color: '#B7A2FF' },
      { label: 'Solid', pct: 45, color: '#6DB9FF' }
    ],
    items: [
      { titleId: 'dungeon-meshi', note: 'Monster ecology via recipes.' },
      { titleId: 'frieren', note: 'Giant hamburg steaks and birthday cakes.' }
    ]
  },
  {
    id: 'short-manga-big-impact',
    title: 'Short manga, big impact',
    by: 'lin',
    likes: 91,
    updated: '1 month ago',
    desc: 'Reads you can finish in a weekend that stay with you for years.',
    mosaic: ['g1', 'g3', 'g6', 'g4'],
    mosaicIni: ['PL', 'PU', 'MU', 'CM'],
    mood: [
      { label: 'GOATED', pct: 22, color: '#FFD166' },
      { label: 'Masterpiece', pct: 44, color: '#B7A2FF' },
      { label: 'Solid', pct: 34, color: '#6DB9FF' }
    ],
    items: [
      { titleId: 'planetes', note: 'Only 26 chapters.' },
      { titleId: 'pluto', note: 'Eight volumes of pure tension.' }
    ]
  },
  {
    id: 'novels-deserve-anime',
    title: 'Novels that deserve an anime',
    by: 'jail',
    likes: 77,
    updated: '1 month ago',
    desc: 'Web novels and light novels begging for a proper adaptation.',
    mosaic: ['g5', 'g2', 'g3', 'g6'],
    mosaicIni: ['LM', 'TG', 'SL', 'FR'],
    mood: [
      { label: 'GOATED', pct: 28, color: '#FFD166' },
      { label: 'Masterpiece', pct: 38, color: '#B7A2FF' },
      { label: 'Solid', pct: 34, color: '#6DB9FF' }
    ],
    items: [
      { titleId: 'lord-of-the-mysteries', note: 'Victorian mystery with incredible power progression.' }
    ]
  },
  {
    id: 'comfort-rewatches',
    title: 'Comfort rewatches',
    by: 'mei',
    likes: 64,
    updated: '1 month ago',
    desc: 'Series you can put on any night of the week.',
    mosaic: ['g4', 'g1', 'g2', 'g3'],
    mosaicIni: ['FA', 'FR', 'NA', 'DM'],
    mood: [
      { label: 'GOATED', pct: 35, color: '#FFD166' },
      { label: 'Masterpiece', pct: 30, color: '#B7A2FF' },
      { label: 'Solid', pct: 35, color: '#6DB9FF' }
    ],
    items: [
      { titleId: 'fullmetal-alchemist', note: 'Always hits the right notes.' },
      { titleId: 'frieren', note: 'Warm and restorative.' },
      { titleId: 'naruto', note: 'Classic comfort arcs.' }
    ]
  }
];

export const CLUBS = [
  {
    id: 'naruto-fan-club',
    name: 'Naruto Fan Club',
    ini: 'NA',
    g: 'g1',
    members: '12.4k',
    online: 214,
    category: 'Anime',
    owner: 'lin',
    mods: ['lin', 'mei'],
    badgeNew: '3 new',
    about: 'Everything Naruto: rewatches, theories and spoiler-free recs. Sample text.',
    rules: ['Tag spoilers.', 'No harassment.', 'Text and title cards only.'],
    relatedTitles: ['naruto', 'bleach', 'tower-of-god'],
    pinned: { title: 'Welcome! Read this before posting', text: 'Use the spoiler tag for anything past the episode or chapter you mention. Be kind. Sample text for this mockup.' },
    threads: [
      { id: 'th-1', user: 'jail', title: 'Is the Pain arc the best stretch of the whole series?', tag: 'Spoilers', cls: 't-warn', when: '1h ago', replies: 48, body: 'Rewatching the Pain invasion and the emotional weight still hits harder than almost any other shonen arc.' },
      { id: 'th-2', user: 'aoi', title: 'Where should a first-time watcher stop before the filler?', tag: 'Question', cls: 't-ok', when: '3h ago', replies: 27, body: 'Helping a friend start Naruto—which episode is the cleanest cutoff in Part 1?' },
      { id: 'th-3', user: 'kai', title: 'Spoiler-free: your favorite fight animation, no names', tag: 'Spoiler-free', cls: 't-ok', when: '5h ago', replies: 63, body: 'Drop your favorite episode number for pure hand-to-hand choreography without spoiling who is fighting.' },
      { id: 'th-4', user: 'mei', title: 'Theory: why the village keeps its secrets', tag: 'Theories', cls: 't-th', when: '1d ago', replies: 112, body: 'Looking back at early Part 1, the political tension between clans was foreshadowed way earlier than people remember.' },
      { id: 'th-5', user: 'sora', title: 'Recs if you liked the training arcs', tag: 'Recs', cls: 't-ok', when: '2d ago', replies: 19, body: 'If the Chunin Exams and Rasengan training were your favorite parts, try Tower of God or Fullmetal Alchemist.' }
    ]
  },
  { id: 'frieren-fans', name: 'Frieren Fans', ini: 'FR', g: 'g2', members: '8.1k', online: 188, category: 'Anime', owner: 'aoi', mods: ['aoi'], about: 'Quiet discussions, favorite episodes, and magic system notes.', rules: ['Tag manga spoilers.', 'Be kind.'], relatedTitles: ['frieren', 'mushishi'], pinned: { title: 'Weekly rewatch thread', text: 'Pick up at episode 14 this week.' }, threads: [] },
  { id: 'slow-burn-club', name: 'Slow Burn Club', ini: 'SB', g: 'g4', members: '5.6k', online: 94, category: 'All', owner: 'lin', mods: ['lin'], about: 'For stories that take their time and pay it back.', rules: ['No untagged endings.'], relatedTitles: ['vinland-saga', 'monster'], pinned: { title: 'Monthly spotlight: Monster', text: 'Share your first-time impressions here.' }, threads: [] },
  { id: 'manhwa-readers', name: 'Manhwa Readers', ini: 'MH', g: 'g6', members: '9.3k', online: 142, category: 'Manhwa', owner: 'mei', mods: ['mei', 'jail'], about: 'Webtoons, manhwa recs, and weekly chapter talks.', rules: ['Tag fast-pass chapters.'], relatedTitles: ['solo-leveling', 'tower-of-god'], pinned: { title: 'Beginner recs megathread', text: 'Ask for your next read below.' }, threads: [] },
  { id: 'vinland-saga-club', name: 'Vinland Saga Club', ini: 'VS', g: 'g3', members: '4.2k', online: 76, category: 'Anime', owner: 'kai', mods: ['kai'], about: 'Historical notes, character studies, and Farmland arc appreciation.', rules: ['Tag manga spoilers.'], relatedTitles: ['vinland-saga', 'planetes'], pinned: { title: 'Season 2 discussion hub', text: 'Keep manga-only arcs tagged.' }, threads: [] },
  { id: 'dungeon-meshi-cooks', name: 'Dungeon Meshi Cooks', ini: 'DM', g: 'g5', members: '3.7k', online: 61, category: 'Manga', owner: 'sora', mods: ['sora'], about: 'Recipes, monster biology, and favorite party moments.', rules: ['Text and title cards only.'], relatedTitles: ['dungeon-meshi', 'frieren'], pinned: { title: 'Favorite dish in the series?', text: 'Vote and discuss below.' }, threads: [] },
  { id: 'berserk-readers', name: 'Berserk Readers', ini: 'BE', g: 'g1', members: '6.4k', online: 109, category: 'Manga', owner: 'lin', mods: ['lin', 'kai'], about: 'Dark fantasy art studies and chapter discussions.', rules: ['Respect content warnings and tag spoilers.'], relatedTitles: ['berserk', 'vinland-saga'], pinned: { title: 'Reading order guide', text: 'Start at volume 1, Black Swordsman arc.' }, threads: [] }
];

export const ARENA_VERSUS = [
  { id: 'vs-naruto-bleach', aId: 'naruto', bId: 'bleach', aVotes: 2140, bVotes: 1960, end: 'in 2d 4h', comments: 128, featured: true },
  { id: 'vs-aot-vinland', aId: 'attack-on-titan', bId: 'vinland-saga', aVotes: 1856, bVotes: 1344, end: 'in 1 day', comments: 94 },
  { id: 'vs-sl-tog', aId: 'solo-leveling', bId: 'tower-of-god', aVotes: 1269, bVotes: 1431, end: 'in 3 days', comments: 67 },
  { id: 'vs-berserk-monster', aId: 'berserk', bId: 'monster', aVotes: 969, bVotes: 931, end: 'in 5 days', comments: 82 },
  { id: 'vs-frieren-dm', aId: 'frieren', bId: 'dungeon-meshi', aVotes: 930, bVotes: 570, end: 'in 6 days', comments: 53 }
];

export const ARENA_POLLS = [
  {
    id: 'poll-csm',
    user: 'aoi',
    ends: 'ends in 2 days',
    question: 'Which tier would you give Chainsaw Man?',
    totalVotes: 312,
    closed: false,
    options: [
      { label: 'Masterpiece', pct: 34 },
      { label: 'Solid', pct: 41 },
      { label: 'One-time watch', pct: 20 },
      { label: 'Not for me', pct: 5 }
    ]
  },
  {
    id: 'poll-subdub',
    user: 'kai',
    ends: 'ended',
    question: 'Sub or dub for a first watch?',
    totalVotes: 1420,
    closed: true,
    options: [
      { label: 'Sub', pct: 64 },
      { label: 'Dub', pct: 36 }
    ]
  }
];

export const INITIAL_FEED = [
  {
    id: 'post-1',
    kind: 'Verdict',
    tab: 'following',
    user: 'lin',
    when: '2h',
    titleId: 'vinland-saga',
    tier: 'master',
    text: 'Season two changes what the story is about. Slow on purpose.',
    likes: 24,
    comments: [{ user: 'jail', text: 'The farmland arc completely redefines the first season.' }]
  },
  {
    id: 'post-2',
    kind: 'Vibe',
    tab: 'foryou',
    user: 'jail',
    when: '3h',
    titleId: 'dungeon-meshi',
    vibeText: 'Watching Dungeon Meshi',
    vibeSub: 'Pune area · cozy mood',
    likes: 9,
    comments: []
  },
  {
    id: 'post-3',
    kind: 'Poll',
    tab: 'foryou',
    user: 'aoi',
    when: '5h',
    pollId: 'poll-csm',
    likes: 14,
    comments: []
  },
  {
    id: 'post-4',
    kind: 'Versus',
    tab: 'foryou',
    user: 'kai',
    when: '7h',
    versusId: 'vs-aot-vinland',
    likes: 19,
    comments: []
  },
  {
    id: 'post-5',
    kind: 'Club',
    tab: 'clubs',
    user: 'mei',
    clubId: 'manhwa-readers',
    clubName: 'Manhwa Readers',
    when: '9h',
    text: 'Spoiler-free thread: which long manhwa is actually worth starting this year?',
    likes: 31,
    comments: [{ user: 'sora', text: 'Tower of God if you want a huge world.' }]
  }
];

export const INITIAL_CHATS = [
  {
    id: 'chat-lin',
    kind: 'dm',
    user: 'lin',
    online: true,
    unread: 2,
    preview: 'Sent you Vinland Saga',
    sharedTitles: ['vinland-saga', 'naruto'],
    typing: true,
    messages: [
      { from: 'them', text: 'Did you finish season two yet?' },
      { from: 'me', text: "Last night. I think it's a Masterpiece." },
      { from: 'them', titleId: 'vinland-saga', tier: 'master' },
      { from: 'them', text: 'Same. The pacing is the point. Want to put it in a collection together?' },
      { from: 'me', text: "Yes, let's call it Slow burns worth the wait." }
    ]
  },
  {
    id: 'chat-jail',
    kind: 'dm',
    user: 'jail',
    online: true,
    unread: 0,
    preview: 'See you in the Arena',
    sharedTitles: ['naruto'],
    typing: false,
    messages: [
      { from: 'them', text: 'Did you vote in Naruto vs Bleach yet?' },
      { from: 'me', text: 'Just voted! Curious where the split ends.' }
    ]
  },
  {
    id: 'chat-aoi',
    kind: 'dm',
    user: 'aoi',
    online: false,
    unread: 0,
    preview: 'Thanks for the rec!',
    sharedTitles: ['frieren'],
    typing: false,
    messages: [
      { from: 'them', text: 'Thanks for the rec! Starting Mushishi tonight.' }
    ]
  },
  {
    id: 'chat-club-naruto',
    kind: 'club',
    clubId: 'naruto-fan-club',
    name: 'Naruto Fan Club',
    ini: 'NA',
    g: 'g1',
    unread: 0,
    preview: 'mei: new thread is up',
    sharedTitles: ['naruto'],
    typing: false,
    messages: [
      { from: 'them', sender: 'mei', text: 'New theory thread is up! Keep spoilers tagged.' },
      { from: 'me', text: 'On my way to read it.' }
    ]
  },
  {
    id: 'chat-club-vs',
    kind: 'club',
    clubId: 'vinland-saga-club',
    name: 'Vinland Saga Club',
    ini: 'VS',
    g: 'g3',
    unread: 0,
    preview: 'kai: episode talk?',
    sharedTitles: ['vinland-saga'],
    typing: false,
    messages: [
      { from: 'them', sender: 'kai', text: 'Anyone around for an episode 17 rewatch talk?' }
    ]
  }
];

export const WORLD_VIBES = [
  { city: 'Mumbai area', n: 38, rows: [['J', 'Watching Naruto', 'hyped'], ['R', 'Reading Berserk', 'emotional'], ['S', 'Watching Frieren', 'cozy']] },
  { city: 'Tokyo area', n: 61, rows: [['K', 'Rewatching Monster', 'chilling'], ['Y', 'Watching Dungeon Meshi', 'cozy'], ['H', 'Reading Pluto', 'hyped']] },
  { city: 'São Paulo area', n: 27, rows: [['L', 'Watching Vinland Saga', 'emotional'], ['M', 'Hyped for Chainsaw Man', 'hyped'], ['T', 'Reading Solo Leveling', 'chilling']] },
  { city: 'London area', n: 24, rows: [['A', 'Watching Frieren', 'cozy'], ['D', 'Reading Tower of God', 'hyped'], ['E', 'Watching Naruto', 'chilling']] }
];

export const ACADEMY_EXAMS = [
  {
    id: 'exam-historical',
    title: 'Historical & Seinen Storytelling',
    level: 'Intermediate',
    duration: '5 questions · ~3 min',
    passScore: 4,
    g: 'g5',
    badgeName: 'Seinen Scholar',
    desc: 'Test your eye for pacing, character arcs, and themes in Vinland Saga, Monster, and Berserk.',
    questions: [
      { q: 'In Vinland Saga, what major shift defines Season 2 compared to Season 1?', opts: ['A focus on quiet farming and atonement over battle', 'A time skip to modern day', 'Replacing Thorfinn as protagonist', 'Turning into a tournament arc'], ans: 0 },
      { q: 'Who is the neurosurgeon protagonist of Naoki Urasawa’s Monster?', opts: ['Inspector Lunge', 'Dr. Kenzo Tenma', 'Johan Liebert', 'Wolfgang Grimmer'], ans: 1 },
      { q: 'Which studio animated Vinland Saga Season 1?', opts: ['Bones', 'Kyoto Animation', 'Wit Studio', 'ufotable'], ans: 2 },
      { q: 'Which manga follows an orbital debris collection crew in 2075?', opts: ['Pluto', 'Mushishi', 'Dungeon Meshi', 'Planetes'], ans: 3 },
      { q: 'In Kanon Light, which tier sits directly below GOATED?', opts: ['Masterpiece', 'Solid', 'One-time watch', 'Not for me'], ans: 0 }
    ]
  },
  {
    id: 'exam-fantasy',
    title: 'Modern Fantasy & Worldbuilding',
    level: 'Beginner',
    duration: '5 questions · ~3 min',
    passScore: 4,
    g: 'g2',
    badgeName: 'Fantasy Lorekeeper',
    desc: 'From Frieren and Dungeon Meshi to Fullmetal Alchemist and Lord of the Mysteries.',
    questions: [
      { q: 'What is Frieren’s race in Frieren: Beyond Journey’s End?', opts: ['Dwarf', 'Elf', 'Human', 'Demon'], ans: 1 },
      { q: 'Why does Laios’s party cook monsters in Dungeon Meshi?', opts: ['To win a royal cooking contest', 'Because magic is banned', 'To survive without money or supplies in the dungeon', 'To tame a dragon'], ans: 2 },
      { q: 'Which studio produced Fullmetal Alchemist: Brotherhood?', opts: ['Madhouse', 'Pierrot', 'A-1 Pictures', 'Bones'], ans: 3 },
      { q: 'What is the main setting of Lord of the Mysteries?', opts: ['A Victorian-inspired world of steam and occultism', 'A feudal samurai island', 'A cyberpunk Mars colony', 'A high school alchemy academy'], ans: 0 },
      { q: 'Who travels the countryside studying primitive lifeforms called Mushi?', opts: ['Klein', 'Ginko', 'Himmel', 'Askeladd'], ans: 1 }
    ]
  }
];

export const PLAYGROUND_POSTS = [
  {
    id: 'pg-whatif-1',
    type: 'whatif',
    title: 'What if Itachi had never joined the Akatsuki?',
    anime: 'Naruto',
    description: 'If Itachi had exposed Danzo to the Third Hokage before the coup escalated, the Uchiha clan might have been integrated into Konoha leadership instead of wiped out. Sasuke grows up without vengeance, and the Akatsuki loses one of its strongest deterrents.',
    author: 'lin',
    createdAt: '2h ago',
    timestamp: 1733500000000,
    likes: 48,
    spoiler: false,
    tags: ['Konoha', 'Uchiha', 'Alternate Timeline'],
    featured: true,
    comments: [
      { id: 'c1', user: 'jail', when: '1h ago', text: 'Without Itachi in the Akatsuki, Pain probably moves on Konoha much earlier.' },
      { id: 'c2', user: 'kai', when: '45m ago', text: 'Naruto and Sasuke’s rivalry would be completely different—more like friendly prodigies than trauma-bonded rivals.' }
    ]
  },
  {
    id: 'pg-battle-1',
    type: 'battle',
    title: 'Gojo vs Madara',
    anime: 'Jujutsu Kaisen · Naruto',
    charA: { name: 'Satoru Gojo', universe: 'Jujutsu Kaisen', ini: 'SG', g: 'g5' },
    charB: { name: 'Madara Uchiha', universe: 'Naruto', ini: 'MU', g: 'g3' },
    conditions: 'No Edo Tensei · Standard intel · Neutral terrain',
    description: 'Can Madara’s Truth-Seeking Orbs or Limbo clones bypass Limitless, or does Unlimited Void end the fight before Madara adapts?',
    author: 'kai',
    createdAt: '3h ago',
    timestamp: 1733496000000,
    votesA: 142,
    votesB: 118,
    likes: 64,
    spoiler: true,
    tags: ['Domain Expansion', 'Six Paths', 'High-Tier'],
    featured: false,
    comments: [
      { id: 'c3', user: 'lin', when: '2h ago', text: 'If Limbo exists on a separate plane, bypassing Infinity is at least debatable.' },
      { id: 'c4', user: 'sora', when: '1h ago', text: 'Unlimited Void information overload is an instant win condition if it lands.' }
    ]
  },
  {
    id: 'pg-theory-1',
    type: 'theory',
    classification: 'Lore',
    title: 'Is the One Piece directly connected to the Void Century’s erased kingdom?',
    anime: 'One Piece',
    description: 'Every Poneglyph points toward a single historical truth rather than gold. Roger laughed at Laugh Tale because Joy Boy left behind a story—and a literal mechanism—meant to reunite the seas after the Red Line falls.',
    author: 'aoi',
    createdAt: '5h ago',
    timestamp: 1733489000000,
    likes: 91,
    spoiler: true,
    tags: ['Void Century', 'Joy Boy', 'Laugh Tale'],
    featured: true,
    comments: [
      { id: 'c5', user: 'mei', when: '4h ago', text: 'This also explains why Whitebeard said the whole world will turn upside down once it is found.' }
    ]
  },
  {
    id: 'pg-whatif-2',
    type: 'whatif',
    title: 'What if L had successfully exposed Light in the Yotsuba arc?',
    anime: 'Death Note',
    description: 'Suppose L bugged the notebook handoff cleanly and proved the 13-day rule was fake before Rem intervened. Light faces trial, Near and Mello never enter the picture, and the cat-and-mouse game ends at its sharpest peak.',
    author: 'mei',
    createdAt: '8h ago',
    timestamp: 1733478000000,
    likes: 37,
    spoiler: true,
    tags: ['Yotsuba', 'Mind Games', 'Alternate Ending'],
    featured: false,
    comments: [
      { id: 'c6', user: 'aoi', when: '6h ago', text: 'Rem was always the wild card—L only lost because shinigami rules were stacked against him.' }
    ]
  },
  {
    id: 'pg-battle-2',
    type: 'battle',
    title: 'Itachi vs Aizen',
    anime: 'Naruto · Bleach',
    charA: { name: 'Itachi Uchiha', universe: 'Naruto', ini: 'IU', g: 'g1' },
    charB: { name: 'Sosuke Aizen', universe: 'Bleach', ini: 'SA', g: 'g2' },
    conditions: 'Hueco Mundo Aizen · Healthy Itachi · Illusion interaction allowed',
    description: 'Two masters of perception and illusion clash. Does Tsukuyomi break Kyoka Suigetsu, or does Aizen’s reiatsu and hypnosis overwhelm Itachi before Susanoo can seal him?',
    author: 'jail',
    createdAt: '1d ago',
    timestamp: 1733420000000,
    votesA: 84,
    votesB: 159,
    likes: 52,
    spoiler: false,
    tags: ['Genjutsu', 'Kyoka Suigetsu', 'Tactics'],
    featured: false,
    comments: [
      { id: 'c7', user: 'kai', when: '20h ago', text: 'Kyoka Suigetsu’s activation condition is way too easy to trigger in a blind matchup.' }
    ]
  },
  {
    id: 'pg-theory-2',
    type: 'theory',
    classification: 'Foreshadowing',
    title: 'Was Vinland Saga’s Farmland shift planned from Chapter 1?',
    anime: 'Vinland Saga',
    description: 'Thors’s line—"You have no enemies"—isn’t just a prologue speech; it’s the thesis statement the entire prologue exists to earn. Every violent victory in Season 1 leaves Thorfinn emptier, making the Season 2 farm arc inevitable.',
    author: 'lin',
    createdAt: '2d ago',
    timestamp: 1733340000000,
    likes: 73,
    spoiler: false,
    tags: ['Character Arc', 'Themes', 'Seinen'],
    featured: false,
    comments: [
      { id: 'c8', user: 'jail', when: '1d ago', text: 'Rewatching episode 1 after Season 2 makes Thors’s scenes hit twice as hard.' }
    ]
  }
];

export const PROGRESSION_CONFIG = {
  aura: {
    balance: 1420,
    identityLabel: 'Luminary Presence',
    subtitle: 'Community standing & recognition',
    symbol: '✦'
  },
  xp: {
    total: 4850,
    level: 12,
    levelTitle: 'Seasoned Archivist',
    nextLevel: 13,
    currentLevelFloor: 4000,
    nextLevelTarget: 5500,
    symbol: 'XP'
  }
};

export const AWARDS_DATA = [
  {
    id: 'aw-founding',
    name: 'Founding Member',
    rarity: 'Legacy',
    emblem: 'F',
    tone: 'gold',
    earned: true,
    date: 'Nov 2026',
    shortDesc: 'Joined Kanon Light during its founding chapter.',
    fullDesc: 'Recognizes early members who helped shape Kanon Light’s community culture, verdicts, and discussions from the beginning.'
  },
  {
    id: 'aw-pioneer',
    name: 'Discussion Pioneer',
    rarity: 'Prestigious',
    emblem: 'D',
    tone: 'mint',
    earned: true,
    date: 'Nov 2026',
    shortDesc: 'Sparked memorable conversations across Kanongram and Fan Playground.',
    fullDesc: 'Awarded for thoughtful threads, respectful debate, and discussions that brought multiple corners of the community together.'
  },
  {
    id: 'aw-explorer',
    name: 'Anime Explorer',
    rarity: 'Notable',
    emblem: 'E',
    tone: 'lavender',
    earned: true,
    date: 'Dec 2026',
    shortDesc: 'Ventured across diverse formats, eras, and storytelling styles.',
    fullDesc: 'Celebrates curiosity across anime, manga, manhwa, and novels beyond a single genre.'
  },
  {
    id: 'aw-reviewer',
    name: 'Legendary Reviewer',
    rarity: 'Rare',
    emblem: 'R',
    tone: 'lavender',
    earned: false,
    date: null,
    shortDesc: 'Recognized for deeply crafted, helpful reviews.',
    fullDesc: 'Reserved for members whose written verdicts consistently help others decide what to watch or read next.'
  },
  {
    id: 'aw-contributor',
    name: 'Community Contributor',
    rarity: 'Prestigious',
    emblem: 'C',
    tone: 'mint',
    earned: false,
    date: null,
    shortDesc: 'Sustained positive impact across collections and clubs.',
    fullDesc: 'Honors members who curate welcoming spaces, mentor newcomers, and keep clubs active.'
  },
  {
    id: 'aw-milestone',
    name: 'Milestone Achiever',
    rarity: 'Special',
    emblem: 'M',
    tone: 'gold',
    earned: false,
    date: null,
    shortDesc: 'Reached a major long-term Kanon Light journey milestone.',
    fullDesc: 'Granted upon completing a multi-season progression milestone. Exact criteria remain configurable.'
  }
];

export const BADGES_DATA = [
  { id: 'bg-early', name: 'Early Supporter', category: 'Special', emblem: 'ES', tone: 'gold', earned: true, date: 'Nov 2026', desc: 'Verified mobile account during Kanon Light’s opening season.' },
  { id: 'bg-manga', name: 'Manga Enthusiast', category: 'Discovery', emblem: 'ME', tone: 'lavender', earned: true, date: 'Nov 2026', desc: 'Logged verdicts and reading progress across classic manga.' },
  { id: 'bg-curator', name: 'Collection Curator', category: 'Collection', emblem: 'CC', tone: 'mint', earned: true, date: 'Nov 2026', desc: 'Built and shared curated collections with the community.' },
  { id: 'bg-theory', name: 'Theory Master', category: 'Community', emblem: 'TM', tone: 'lavender', earned: true, date: 'Dec 2026', desc: 'Contributed deep-dive interpretations in Theory Hub.' },
  { id: 'bg-regular', name: 'Community Regular', category: 'Community', emblem: 'CR', tone: 'sky', earned: true, date: 'Dec 2026', desc: 'Active participant across Kanongram feeds and clubs.' },
  { id: 'bg-battle', name: 'Battle Analyst', category: 'Community', emblem: 'BA', tone: 'mint', earned: false, date: null, desc: 'Participate in Battle Lab matchups and reasoned debates.' },
  { id: 'bg-explorer', name: 'Explorer Badge', category: 'Discovery', emblem: 'EX', tone: 'sky', earned: false, date: null, desc: 'Discover titles across anime, manga, manhwa, and novels.' },
  { id: 'bg-veteran', name: 'Anime Veteran', category: 'Special', emblem: 'AV', tone: 'gold', earned: false, date: null, desc: 'Long-standing member milestone across multiple seasons.' }
];

export const ACHIEVEMENTS_DATA = [
  { id: 'ach-col', title: 'Complete your first collection', desc: 'Create a public collection and curate titles with personal notes.', current: 1, target: 1, completed: true, rewardPreview: 'Badge + XP (TBD)' },
  { id: 'ach-pg', title: 'Participate in Fan Playground', desc: 'Join discussions across What If, Battle Lab, and Theory Hub.', current: 3, target: 5, completed: false, rewardPreview: 'XP + Aura (TBD)' },
  { id: 'ach-genres', title: 'Explore multiple anime genres', desc: 'Log verdicts across distinct genres from Fantasy to Seinen Thriller.', current: 4, target: 6, completed: false, rewardPreview: 'Discovery Badge' },
  { id: 'ach-disc', title: 'Reach a discussion milestone', desc: 'Contribute helpful reviews and comments across Kanon Light.', current: 12, target: 20, completed: false, rewardPreview: 'Community Recognition' },
  { id: 'ach-prof', title: 'Reach a profile milestone', desc: 'Complete your Taste Circle profile and verify your account.', current: 5, target: 5, completed: true, rewardPreview: 'Profile Milestone' }
];

export const POINT_HISTORY_DATA = [
  { id: 'ph-1', type: 'aura', txType: 'Earned', amount: '+120', desc: 'Featured Theory Hub post in Fan Playground (sample)', date: 'Today · 18:40' },
  { id: 'ph-2', type: 'xp', txType: 'Earned', amount: '+250', desc: 'Completed Modern Fantasy & Worldbuilding exam (sample)', date: 'Today · 14:15' },
  { id: 'ph-3', type: 'xp', txType: 'Earned', amount: '+80', desc: 'Logged 4 title verdicts in your Library (sample)', date: 'Yesterday · 21:10' },
  { id: 'ph-4', type: 'aura', txType: 'Earned', amount: '+150', desc: 'Community recognition on "Slow burns worth the wait" (sample)', date: '2 days ago · 19:05' },
  { id: 'ph-5', type: 'xp', txType: 'Adjusted', amount: '+100', desc: 'Seasonal activity sync adjustment (sample)', date: '4 days ago · 11:30' },
  { id: 'ph-6', type: 'aura', txType: 'Earned', amount: '+200', desc: 'Founding Member standing recognition (sample)', date: 'Nov 2026 · 09:00' }
];

export const CARDVERSE_ELEMENTS = [
  { id: 'ember', name: 'Ember', tag: 'Placeholder', symbol: '▲', color: '#F5AA74' },
  { id: 'tide', name: 'Tide', tag: 'Placeholder', symbol: '≈', color: '#86CBFF' },
  { id: 'gale', name: 'Gale', tag: 'Placeholder', symbol: '◎', color: '#2EF2A8' },
  { id: 'terra', name: 'Terra', tag: 'Placeholder', symbol: '⬡', color: '#D4B483' },
  { id: 'umbra', name: 'Umbra', tag: 'Placeholder', symbol: '☾', color: '#C9B8FF' },
  { id: 'prism', name: 'Prism', tag: 'Placeholder', symbol: '✦', color: '#7CFFD0' }
];

export const CARDVERSE_COLLECTIONS = [
  { id: 'first-genesis', name: 'First Genesis', season: 'Season One', totalInSet: 4, g: 'g1', desc: 'The opening chapter of Cardverse, introducing the original wanderers and keepers.' },
  { id: 'elemental-origins', name: 'Elemental Origins', season: 'Season One', totalInSet: 3, g: 'g2', desc: 'Characters shaped by the six foundational elemental currents.' },
  { id: 'forgotten-legends', name: 'The Forgotten Legends', season: 'Season Two', totalInSet: 2, g: 'g3', desc: 'Mythic figures recovered from the outer archives of the universe.' },
  { id: 'celestial-order', name: 'Celestial Order', season: 'Season Two', totalInSet: 2, g: 'g5', desc: 'Observers and wardens of the upper astral meridian.' }
];

export const CARDVERSE_CARDS = [
  {
    id: 'cv-lyra-solis',
    name: 'Lyra Solis',
    number: '001',
    rarity: 'Diamond',
    element: 'prism',
    collectionId: 'celestial-order',
    season: 'Season Two',
    edition: 'Founder Edition',
    title: 'Warden of the Meridian',
    lore: 'Lyra charts the shifting constellations above the Obsidian Spire, keeping balance between the six elemental currents.',
    history: 'First issued in the Celestial Order preview set. Notable for its crystalline prism framing.',
    motif: 'prism'
  },
  {
    id: 'cv-kaelen-vey',
    name: 'Kaelen Vey',
    number: '002',
    rarity: 'Gold',
    element: 'ember',
    collectionId: 'first-genesis',
    season: 'Season One',
    edition: '1st Edition',
    title: 'Ashen Vanguard',
    lore: 'A former forge-keeper who carries a lantern lit by the first ember of Genesis.',
    history: 'One of the earliest Season One Gold cards discovered by collectors.',
    motif: 'ember'
  },
  {
    id: 'cv-vespera-nox',
    name: 'Vespera Nox',
    number: '003',
    rarity: 'Diamond',
    element: 'umbra',
    collectionId: 'forgotten-legends',
    season: 'Season Two',
    edition: 'Limited Edition',
    title: 'Archivist of Dusk',
    lore: 'She preserves memories erased from living history inside obsidian mirrors.',
    history: 'Released in limited Season Two packs with a distinct eclipse motif.',
    motif: 'umbra'
  },
  {
    id: 'cv-soren-kael',
    name: 'Soren Kael',
    number: '004',
    rarity: 'Silver',
    element: 'tide',
    collectionId: 'elemental-origins',
    season: 'Season One',
    edition: 'Standard Edition',
    title: 'Tidecaller',
    lore: 'Soren navigates the mist-seas using acoustic bells that calm sudden storms.',
    history: 'Widely collected Silver card from Elemental Origins.',
    motif: 'tide'
  },
  {
    id: 'cv-nyxia-thorne',
    name: 'Nyxia Thorne',
    number: '005',
    rarity: 'Gold',
    element: 'umbra',
    collectionId: 'forgotten-legends',
    season: 'Season Two',
    edition: '1st Edition',
    title: 'Velvet Sentinel',
    lore: 'Guards the silent crossings between forgotten ruins and the waking cities.',
    history: 'Featured Gold centerpiece of The Forgotten Legends.',
    motif: 'umbra'
  },
  {
    id: 'cv-orin-valen',
    name: 'Orin Valen',
    number: '006',
    rarity: 'Bronze',
    element: 'terra',
    collectionId: 'first-genesis',
    season: 'Season One',
    edition: 'Standard Edition',
    title: 'Stonewright',
    lore: 'Carves boundary markers that keep wandering spirits from straying into settlements.',
    history: 'Foundational Bronze card in First Genesis.',
    motif: 'terra'
  },
  {
    id: 'cv-mira-ash',
    name: 'Mira Ash',
    number: '007',
    rarity: 'Silver',
    element: 'gale',
    collectionId: 'elemental-origins',
    season: 'Season One',
    edition: 'Standard Edition',
    title: 'Sky Courier',
    lore: 'Delivers sealed letters across canyon updrafts faster than any signal tower.',
    history: 'Part of the Elemental Origins core release.',
    motif: 'gale'
  },
  {
    id: 'cv-dorian-vance',
    name: 'Dorian Vance',
    number: '008',
    rarity: 'Gold',
    element: 'terra',
    collectionId: 'elemental-origins',
    season: 'Season One',
    edition: '1st Edition',
    title: 'Bastion Keeper',
    lore: 'Holds the ancient gate of Basalt Reach with unyielding patience.',
    history: 'Season One Gold release.',
    motif: 'terra'
  },
  {
    id: 'cv-caelum-ryn',
    name: 'Caelum Ryn',
    number: '009',
    rarity: 'Bronze',
    element: 'gale',
    collectionId: 'first-genesis',
    season: 'Season One',
    edition: 'Standard Edition',
    title: 'Windwatcher',
    lore: 'Reads weather patterns in the upper cloud layer before dawn.',
    history: 'Starter Bronze card from First Genesis.',
    motif: 'gale'
  },
  {
    id: 'cv-talia-wren',
    name: 'Talia Wren',
    number: '010',
    rarity: 'Silver',
    element: 'prism',
    collectionId: 'celestial-order',
    season: 'Season Two',
    edition: 'Standard Edition',
    title: 'Glass Weaver',
    lore: 'Refracts starlight into maps for travelers crossing the Astral Sea.',
    history: 'Season Two Silver card.',
    motif: 'prism'
  }
];

export const CARDVERSE_INITIAL_VAULT = [
  { instanceId: 'inst-1', cardId: 'cv-lyra-solis', serial: '#014/100', edition: 'Founder Edition', acquiredAt: '2 days ago', showcased: true },
  { instanceId: 'inst-2', cardId: 'cv-kaelen-vey', serial: '#048/250', edition: '1st Edition', acquiredAt: '4 days ago', showcased: true },
  { instanceId: 'inst-3', cardId: 'cv-soren-kael', serial: '#112/500', edition: 'Standard Edition', acquiredAt: '5 days ago', showcased: true },
  { instanceId: 'inst-4', cardId: 'cv-soren-kael', serial: '#287/500', edition: 'Standard Edition', acquiredAt: '1 week ago', showcased: false },
  { instanceId: 'inst-5', cardId: 'cv-orin-valen', serial: '#409/999', edition: 'Standard Edition', acquiredAt: '1 week ago', showcased: false },
  { instanceId: 'inst-6', cardId: 'cv-mira-ash', serial: '#076/500', edition: 'Standard Edition', acquiredAt: '2 weeks ago', showcased: true },
  { instanceId: 'inst-7', cardId: 'cv-caelum-ryn', serial: '#512/999', edition: 'Standard Edition', acquiredAt: '2 weeks ago', showcased: false }
];

export const CARDVERSE_PACKS = [
  {
    id: 'pack-genesis-std',
    name: 'Genesis Standard Pack',
    category: 'Standard Pack',
    collectionId: 'first-genesis',
    cardCount: 3,
    rarityLabel: 'Bronze – Gold',
    availability: 'Available (Prototype)',
    g: 'g1',
    desc: 'A balanced three-card pack featuring characters from First Genesis and Elemental Origins.',
    odds: [
      { rarity: 'Bronze', pct: '60%' },
      { rarity: 'Silver', pct: '28%' },
      { rarity: 'Gold', pct: '10%' },
      { rarity: 'Diamond', pct: '2%' }
    ],
    mockPullIds: ['cv-orin-valen', 'cv-mira-ash', 'cv-kaelen-vey']
  },
  {
    id: 'pack-elemental-prem',
    name: 'Elemental Origins Premium',
    category: 'Premium Pack',
    collectionId: 'elemental-origins',
    cardCount: 4,
    rarityLabel: 'Silver – Diamond',
    availability: 'Available (Prototype)',
    g: 'g2',
    desc: 'Four-card premium pack curated around the six elemental currents.',
    odds: [
      { rarity: 'Bronze', pct: '25%' },
      { rarity: 'Silver', pct: '45%' },
      { rarity: 'Gold', pct: '22%' },
      { rarity: 'Diamond', pct: '8%' }
    ],
    mockPullIds: ['cv-soren-kael', 'cv-mira-ash', 'cv-dorian-vance', 'cv-lyra-solis']
  },
  {
    id: 'pack-legends-ltd',
    name: 'Forgotten Legends Limited',
    category: 'Limited Edition Pack',
    collectionId: 'forgotten-legends',
    cardCount: 3,
    rarityLabel: 'Gold & Diamond Focus',
    availability: 'Limited Preview',
    g: 'g3',
    desc: 'Limited Edition showcase pack highlighting Season Two mythic archivists.',
    odds: [
      { rarity: 'Bronze', pct: '15%' },
      { rarity: 'Silver', pct: '40%' },
      { rarity: 'Gold', pct: '33%' },
      { rarity: 'Diamond', pct: '12%' }
    ],
    mockPullIds: ['cv-talia-wren', 'cv-nyxia-thorne', 'cv-vespera-nox']
  },
  {
    id: 'pack-season-one',
    name: 'Season One Collector Pack',
    category: 'Seasonal Pack',
    collectionId: 'first-genesis',
    cardCount: 3,
    rarityLabel: 'Season One Edition',
    availability: 'Seasonal Preview',
    g: 'g5',
    desc: 'Celebrate Season One with guaranteed First Genesis and Elemental Origins pulls.',
    odds: [
      { rarity: 'Bronze', pct: '50%' },
      { rarity: 'Silver', pct: '32%' },
      { rarity: 'Gold', pct: '14%' },
      { rarity: 'Diamond', pct: '4%' }
    ],
    mockPullIds: ['cv-caelum-ryn', 'cv-soren-kael', 'cv-dorian-vance']
  }
];

export const CARDVERSE_MARKETPLACE = [
  { id: 'mk-1', cardId: 'cv-vespera-nox', serial: '#019/100', seller: 'lin', priceMock: '2,400 KP', priceNum: 2400, status: 'Listed (Preview)' },
  { id: 'mk-2', cardId: 'cv-nyxia-thorne', serial: '#084/250', seller: 'aoi', priceMock: '1,150 KP', priceNum: 1150, status: 'Listed (Preview)' },
  { id: 'mk-3', cardId: 'cv-dorian-vance', serial: '#103/250', seller: 'kai', priceMock: '980 KP', priceNum: 980, status: 'Listed (Preview)' },
  { id: 'mk-4', cardId: 'cv-talia-wren', serial: '#211/500', seller: 'mei', priceMock: '450 KP', priceNum: 450, status: 'Listed (Preview)' },
  { id: 'mk-5', cardId: 'cv-kaelen-vey', serial: '#067/250', seller: 'sora', priceMock: '1,280 KP', priceNum: 1280, status: 'Listed (Preview)' },
  { id: 'mk-6', cardId: 'cv-orin-valen', serial: '#304/999', seller: 'ren', priceMock: '180 KP', priceNum: 180, status: 'Listed (Preview)' }
];

export const CARDVERSE_TRADES = [
  {
    id: 'tr-1',
    direction: 'incoming',
    peer: 'lin',
    status: 'Pending',
    when: '2h ago',
    yourOffer: [{ cardId: 'cv-soren-kael', serial: '#287/500' }],
    theirOffer: [{ cardId: 'cv-talia-wren', serial: '#211/500' }],
    note: 'Offering Talia Wren for your duplicate Soren Kael!'
  },
  {
    id: 'tr-2',
    direction: 'outgoing',
    peer: 'kai',
    status: 'Pending',
    when: '6h ago',
    yourOffer: [{ cardId: 'cv-orin-valen', serial: '#409/999' }, { cardId: 'cv-caelum-ryn', serial: '#512/999' }],
    theirOffer: [{ cardId: 'cv-dorian-vance', serial: '#103/250' }],
    note: 'Two Season One Bronze cards toward Dorian Vance.'
  },
  {
    id: 'tr-3',
    direction: 'completed',
    peer: 'aoi',
    status: 'Completed',
    when: '3 days ago',
    yourOffer: [{ cardId: 'cv-caelum-ryn', serial: '#490/999' }],
    theirOffer: [{ cardId: 'cv-mira-ash', serial: '#076/500' }],
    note: 'Smooth swap — thanks!'
  },
  {
    id: 'tr-4',
    direction: 'history',
    peer: 'mei',
    status: 'Declined',
    when: '1 week ago',
    yourOffer: [{ cardId: 'cv-orin-valen', serial: '#409/999' }],
    theirOffer: [{ cardId: 'cv-nyxia-thorne', serial: '#084/250' }],
    note: 'Closed trade proposal.'
  }
];

export const CONTRIBUTION_MEDIA_TYPES = [
  { id: 'Anime', label: 'Anime', desc: 'TV series, movies, OVAs, ONAs, and specials.' },
  { id: 'Manga', label: 'Manga', desc: 'Japanese serialized print or digital comics.' },
  { id: 'Manhwa', label: 'Manhwa', desc: 'Korean webtoons and print comics.' },
  { id: 'Manhua', label: 'Manhua', desc: 'Chinese comics and digital serials.' },
  { id: 'Light Novel', label: 'Light Novel', desc: 'Illustrated serialized novels.' },
  { id: 'Web Novel', label: 'Web Novel', desc: 'Online serialized prose fiction.' },
  { id: 'Novel', label: 'Novel', desc: 'Standalone or multi-volume prose.' }
];

export const CONTRIBUTION_STATS = {
  total: 1284,
  approved: 942,
  pending: 68,
  contributors: 314
};

export const CONTRIBUTION_SUBMISSIONS = [
  {
    id: 'SUB-1042',
    title: 'Orb: On the Movements of the Earth',
    nativeTitle: 'チ。―地球の運動について―',
    englishTitle: 'Orb: On the Movements of the Earth',
    romanizedTitle: 'Chi. Chikyuu no Undou ni Tsuite',
    altTitles: ['Chi.', 'About the Movement of the Earth'],
    mediaType: 'Anime',
    country: 'Japan',
    language: 'Japanese',
    status: 'PENDING',
    contributor: 'jail',
    submittedAt: '2h ago',
    updatedAt: '2h ago',
    timestamp: 1733505000000,
    details: {
      format: 'TV',
      releaseDate: '2024-10-05',
      endDate: 'TBA',
      releaseStatus: 'Currently Airing',
      episodes: '25',
      duration: '24 min',
      seasons: '1',
      studio: 'Madhouse',
      producer: 'NHK Enterprises',
      sourceMaterial: 'Manga'
    },
    genres: ['Historical', 'Drama', 'Mystery'],
    themes: ['Philosophy', 'Astronomy'],
    demographic: 'Seinen',
    synopsis: '15th-century Europe: scholars risk heresy trials to prove heliocentrism across generations.',
    relatedWorks: [],
    artwork: { name: 'orb_key_visual.jpg', sourceUrl: 'https://anime-orb.example/visual', attribution: 'Madhouse / Official Site', confirmed: true },
    sources: [{ title: 'Official Anime Website', url: 'https://anime-orb.example', type: 'Official production website', supports: 'Format, studio, episode count' }],
    notes: 'Confirmed 25 episodes on official broadcast schedule.',
    adminFeedback: [],
    history: [
      { label: 'Draft created', when: '3h ago', note: 'Started anime submission.' },
      { label: 'Submitted for review', when: '2h ago', note: 'Entered moderation queue.' }
    ]
  },
  {
    id: 'SUB-1039',
    title: 'Omniscient Reader’s Viewpoint',
    nativeTitle: '전지적 독자 시점',
    englishTitle: 'Omniscient Reader',
    romanizedTitle: 'Jeonjijeok Dokja Sijeom',
    altTitles: ['ORV'],
    mediaType: 'Manhwa',
    country: 'South Korea',
    language: 'Korean',
    status: 'CHANGES REQUESTED',
    contributor: 'jail',
    submittedAt: '2d ago',
    updatedAt: '5h ago',
    timestamp: 1733390000000,
    details: {
      author: 'singNsong (adapted by UMI)',
      artist: 'Sleepy-C',
      publisher: 'Naver Webtoon',
      platform: 'Naver Webtoon / WEBTOON',
      releaseDate: '2020-05-26',
      pubStatus: 'Ongoing',
      chapters: '235+',
      volumes: 'Unknown',
      readingFormat: 'Webtoon'
    },
    genres: ['Action', 'Fantasy', 'Adventure'],
    themes: ['Survival', 'Meta-fiction'],
    demographic: 'Shonen',
    synopsis: 'Kim Dokja’s favorite web novel suddenly becomes reality, and only he knows how the world ends.',
    relatedWorks: [{ titleId: 'solo-leveling', relation: 'Other' }],
    artwork: { name: 'orv_cover.png', sourceUrl: 'https://webtoon.example/orv', attribution: 'REDICE Studio / Naver Webtoon', confirmed: true },
    sources: [{ title: 'Naver Webtoon Series Page', url: 'https://comic.naver.example/orv', type: 'Official serialization platform', supports: 'Author, artist, release date' }],
    notes: '',
    adminFeedback: [
      { by: 'mei (Mod)', when: '5h ago', note: 'Please provide an official English publisher reference for the print volume count, or mark volumes as Unknown with the original webtoon source.' }
    ],
    history: [
      { label: 'Submitted for review', when: '2d ago', note: 'Initial submission.' },
      { label: 'Review started', when: '1d ago', note: 'Assigned to moderation.' },
      { label: 'Changes requested', when: '5h ago', note: 'Moderator requested volume reference.' }
    ]
  },
  {
    id: 'SUB-1031',
    title: 'Witch Hat Atelier',
    nativeTitle: 'とんがり帽子のアトリエ',
    englishTitle: 'Witch Hat Atelier',
    romanizedTitle: 'Tongari Boushi no Atelier',
    altTitles: [],
    mediaType: 'Manga',
    country: 'Japan',
    language: 'Japanese',
    status: 'APPROVED',
    contributor: 'jail',
    submittedAt: '1w ago',
    updatedAt: '3d ago',
    timestamp: 1732980000000,
    details: {
      author: 'Kamome Shirahama',
      artist: 'Kamome Shirahama',
      startDate: '2016-07-22',
      endDate: 'Ongoing',
      pubStatus: 'Ongoing',
      volumes: '13',
      chapters: '82',
      publisher: 'Kodansha',
      magazine: 'Monthly Morning Two'
    },
    genres: ['Fantasy', 'Adventure', 'Drama'],
    themes: ['Magic', 'Craft'],
    demographic: 'Seinen',
    synopsis: 'Coco discovers that magic is drawn with ink, not born in blood, and becomes an apprentice witch.',
    relatedWorks: [],
    artwork: { name: 'wha_vol1.jpg', sourceUrl: 'https://kodansha.example/wha', attribution: 'Kodansha', confirmed: true },
    sources: [{ title: 'Kodansha Official Page', url: 'https://kodansha.example/wha', type: 'Official publisher website', supports: 'All publication metadata' }],
    notes: '',
    adminFeedback: [{ by: 'lin (Admin)', when: '3d ago', note: 'Verified against Kodansha catalog. Approved and added.' }],
    history: [
      { label: 'Submitted for review', when: '1w ago', note: 'Initial submission.' },
      { label: 'Review started', when: '5d ago', note: 'Checked publisher sources.' },
      { label: 'Approved', when: '3d ago', note: 'Added to the official Kanon Light catalog.' }
    ]
  },
  {
    id: 'SUB-1040',
    title: 'The Apothecary Diaries',
    nativeTitle: '薬屋のひとりごと',
    englishTitle: 'The Apothecary Diaries',
    romanizedTitle: 'Kusuriya no Hitorigoto',
    altTitles: [],
    mediaType: 'Light Novel',
    country: 'Japan',
    language: 'Japanese',
    status: 'IN REVIEW',
    contributor: 'aoi',
    submittedAt: '1d ago',
    updatedAt: '12h ago',
    timestamp: 1733450000000,
    details: {
      author: 'Natsu Hyuga',
      illustrator: 'Touko Shino',
      publisher: 'Shufunotomo (Hero Bunko)',
      startDate: '2014-08-29',
      pubStatus: 'Ongoing',
      volumes: '15',
      chapters: 'Unknown'
    },
    genres: ['Mystery', 'Historical', 'Drama'],
    themes: ['Medicine', 'Court Intrigue'],
    demographic: 'Seinen',
    synopsis: 'Maomao, a sharp-witted apothecary, solves poisonings and mysteries inside the imperial rear palace.',
    relatedWorks: [],
    artwork: { name: 'kusuriya_ln.jpg', sourceUrl: 'https://herobunko.example/kusuriya', attribution: 'Hero Bunko', confirmed: true },
    sources: [{ title: 'Hero Bunko Catalog', url: 'https://herobunko.example/kusuriya', type: 'Publisher catalog', supports: 'Author, illustrator, volumes' }],
    notes: '',
    adminFeedback: [],
    history: [
      { label: 'Submitted for review', when: '1d ago', note: 'Submitted by @aoi.' },
      { label: 'Review started', when: '12h ago', note: 'Currently under moderator review.' }
    ]
  },
  {
    id: 'SUB-1025',
    title: 'Vinland Saga (Season 1)',
    nativeTitle: 'ヴィンランド・サガ',
    englishTitle: 'Vinland Saga',
    romanizedTitle: 'Vinland Saga',
    altTitles: [],
    mediaType: 'Anime',
    country: 'Japan',
    language: 'Japanese',
    status: 'DUPLICATE',
    contributor: 'ren',
    submittedAt: '2w ago',
    updatedAt: '1w ago',
    timestamp: 1732500000000,
    details: { format: 'TV', releaseDate: '2019-07-08', releaseStatus: 'Finished', episodes: '24', studio: 'Wit Studio' },
    genres: ['Action', 'Historical', 'Drama'],
    themes: ['Revenge'],
    demographic: 'Seinen',
    synopsis: 'Duplicate entry test.',
    relatedWorks: [],
    artwork: { name: 'vs.jpg', sourceUrl: 'https://vinlandsaga.example', attribution: 'Wit Studio', confirmed: true },
    sources: [{ title: 'Official Site', url: 'https://vinlandsaga.example', type: 'Official production website', supports: 'Metadata' }],
    notes: '',
    adminFeedback: [{ by: 'lin (Admin)', when: '1w ago', note: 'This entry already exists in the catalog as Vinland Saga (2019).' }],
    history: [
      { label: 'Submitted for review', when: '2w ago', note: 'Submitted by @ren.' },
      { label: 'Marked as Duplicate', when: '1w ago', note: 'Matched existing catalog entry.' }
    ]
  }
];

export const CANONVERSE_CREATORS = [
  {
    username: 'lin',
    displayName: 'lin',
    tagline: 'Atmospheric manga & slow-burn sci-fi',
    bio: 'Independent writer and illustrator building quiet, character-first worlds in Kanon Studio.',
    joined: 'Nov 2026',
    followers: 420,
    g: 'g1',
    announcement: 'Chapter 3 of "Ashen Meridian" is now live in Canonverse!'
  },
  {
    username: 'aoi',
    displayName: 'aoi',
    tagline: 'Mystery light novels & folklore',
    bio: 'Writing serialized mystery novels and short-form folklore from Kyoto.',
    joined: 'Nov 2026',
    followers: 315,
    g: 'g2',
    announcement: 'Working on Volume 2 of "The Clockmaker’s Ledger".'
  },
  {
    username: 'kai',
    displayName: 'kai',
    tagline: 'Indie animated shorts & action webtoons',
    bio: 'Directing short-form animated episodes and storyboarded action series.',
    joined: 'Nov 2026',
    followers: 280,
    g: 'g5',
    announcement: 'Episode 2 of "Starlight Relay" storyboard is finalized.'
  },
  {
    username: 'jail',
    displayName: 'jail',
    tagline: 'Worldbuilder & creator',
    bio: 'Building original fantasy worlds and experimenting across comics and novels in Kanon Studio.',
    joined: 'Nov 2026',
    followers: 190,
    g: 'g4',
    announcement: 'Welcome to my creator space!'
  }
];

export const CANONVERSE_WORKS = [
  {
    id: 'cw-ashen-meridian',
    title: 'Ashen Meridian',
    altTitle: '灰の子午線',
    tagline: 'A cartographer maps a sky that forgets its own stars.',
    synopsis: 'In a city suspended above an endless cloud sea, young cartographer Elia discovers a brass astrolabe that points toward vanished islands.',
    format: 'Manga',
    category: 'comic',
    creationType: 'Original Creation',
    sourceUniverse: '',
    language: 'English',
    country: 'Japan',
    genres: ['Fantasy', 'Adventure', 'Mystery'],
    themes: ['Exploration', 'Memory'],
    tags: ['Original IP', 'Steampunk', 'Slow Burn'],
    pubStatus: 'Ongoing',
    workStatus: 'Published',
    creator: 'lin',
    credits: [{ role: 'Author & Artist', name: 'lin' }],
    g: 'g1',
    ini: 'AM',
    reads: 18420,
    followers: 612,
    updatedAt: '2h ago',
    featured: true,
    editorsPick: true,
    chapters: [
      { id: 'ch-1', num: 1, title: 'The Brass Astrolabe', status: 'Published', date: '2w ago', pages: ['Page 1 — Cloud Harbor at Dawn', 'Page 2 — The Guild Archive', 'Page 3 — A Compass Without North', 'Page 4 — First Departure'] },
      { id: 'ch-2', num: 2, title: 'Above the Mist Line', status: 'Published', date: '1w ago', pages: ['Page 1 — Crossing the Rim', 'Page 2 — The Silent Lighthouse', 'Page 3 — Signals in the Fog'] },
      { id: 'ch-3', num: 3, title: 'Island of Glass', status: 'Published', date: '2h ago', pages: ['Page 1 — Shards of Yesterday', 'Page 2 — The Keeper’s Warning', 'Page 3 — Meridian Shift'] }
    ],
    comments: [
      { id: 'cc-1', user: 'aoi', when: '1h ago', text: 'The pacing in Chapter 3 is incredible—love the lighthouse motif.' }
    ]
  },
  {
    id: 'cw-clockmaker-ledger',
    title: 'The Clockmaker’s Ledger',
    altTitle: 'Clockwork Chronicles',
    tagline: 'Every debt in the city is paid in borrowed hours.',
    synopsis: 'An apprentice horologist inherits a ledger containing the exact remaining minutes of every citizen in the capital.',
    format: 'Light Novel',
    category: 'novel',
    creationType: 'Original Creation',
    sourceUniverse: '',
    language: 'English',
    country: 'Japan',
    genres: ['Mystery', 'Drama', 'Fantasy'],
    themes: ['Time', 'Ethics'],
    tags: ['Serialized', 'Mystery'],
    pubStatus: 'Ongoing',
    workStatus: 'Published',
    creator: 'aoi',
    credits: [{ role: 'Author', name: 'aoi' }, { role: 'Illustrator', name: 'mei' }],
    g: 'g2',
    ini: 'CL',
    reads: 12950,
    followers: 448,
    updatedAt: '1d ago',
    featured: true,
    editorsPick: false,
    chapters: [
      {
        id: 'nch-1',
        num: 1,
        title: 'Chapter 1: Thirteen Ticks Past Midnight',
        status: 'Published',
        date: '1w ago',
        body: 'The shop smelled of cedar oil and cold brass.\n\nRen opened the ironbound ledger on the workbench, careful not to smudge the ink that still glistened along the margin. Beside each name sat a neat column of figures—not silver, not gold, but hours.\n\nHe turned to the final page and froze. His own name was written at the very top.'
      },
      {
        id: 'nch-2',
        num: 2,
        title: 'Chapter 2: The Quiet Bell',
        status: 'Published',
        date: '1d ago',
        body: 'At dawn the bell tower did not ring.\n\nShopkeepers stepped onto the cobbles looking upward, waiting for the familiar chime that marked the opening of the market gates. Only Ren knew why the pendulum had stopped.'
      }
    ],
    comments: []
  },
  {
    id: 'cw-starlight-relay',
    title: 'Starlight Relay',
    altTitle: '',
    tagline: 'An orbital courier crew races solar storms between moons.',
    synopsis: 'An original 3-episode animated miniseries following a ragtag relay team maintaining deep-space beacon stations.',
    format: 'Animated Series',
    category: 'animated',
    creationType: 'Original Creation',
    sourceUniverse: '',
    language: 'English',
    country: 'Japan',
    genres: ['Sci-fi', 'Adventure'],
    themes: ['Space', 'Teamwork'],
    tags: ['Indie Animation', 'Sci-fi'],
    pubStatus: 'Ongoing',
    workStatus: 'Published',
    creator: 'kai',
    credits: [{ role: 'Director & Animator', name: 'kai' }],
    g: 'g5',
    ini: 'SR',
    reads: 9840,
    followers: 390,
    updatedAt: '3d ago',
    featured: true,
    editorsPick: true,
    seasons: [
      {
        num: 1,
        title: 'Season 1',
        episodes: [
          { id: 'ep-1', num: 1, title: 'Beacon Seven', duration: '11:40', status: 'Published', date: '2w ago', synopsis: 'Kira and Toma dock at a drifting relay buoy during a magnetic flare.' },
          { id: 'ep-2', num: 2, title: 'Echoes on Channel Nine', duration: '13:15', status: 'Published', date: '3d ago', synopsis: 'An unscheduled transmission leads the crew into an abandoned orbital dock.' }
        ]
      }
    ],
    comments: []
  },
  {
    id: 'cw-konoha-chronicles',
    title: 'Leaves Before the Storm',
    altTitle: '',
    tagline: 'A fan-created side story exploring Konoha’s peaceful reconstruction years.',
    synopsis: 'A respectful fan comic imagining the quiet diplomatic missions between major villages after the Fourth War.',
    format: 'Manhwa',
    category: 'comic',
    creationType: 'Fan Creation',
    sourceUniverse: 'Naruto',
    language: 'English',
    country: 'South Korea',
    genres: ['Action', 'Drama'],
    themes: ['Diplomacy', 'Legacy'],
    tags: ['Fan Creation', 'Naruto Universe'],
    pubStatus: 'Ongoing',
    workStatus: 'Published',
    creator: 'jail',
    credits: [{ role: 'Author & Artist', name: 'jail' }],
    g: 'g4',
    ini: 'LB',
    reads: 5410,
    followers: 205,
    updatedAt: '5h ago',
    featured: false,
    editorsPick: false,
    chapters: [
      { id: 'fch-1', num: 1, title: 'Envoy at Dusk', status: 'Published', date: '5h ago', pages: ['Page 1 — Gate at Sundown', 'Page 2 — Old Rivals Meet', 'Page 3 — Sealed Scroll'] },
      { id: 'fch-2', num: 2, title: 'The Northern Pass (Draft)', status: 'Draft', date: 'Draft', pages: ['Page 1 — Sketch'] }
    ],
    comments: []
  },
  {
    id: 'cw-jade-pavilion',
    title: 'Ink of the Jade Pavilion',
    altTitle: '翠玉閣墨跡',
    tagline: 'Calligraphy that summons spirits from ancient scrolls.',
    synopsis: 'A young scholar in an imperial archive discovers that certain inkstones can rewrite forgotten treaties.',
    format: 'Manhua',
    category: 'comic',
    creationType: 'Original Creation',
    sourceUniverse: '',
    language: 'Chinese',
    country: 'China',
    genres: ['Historical', 'Fantasy'],
    themes: ['Art', 'Lore'],
    tags: ['Manhua', 'Original IP'],
    pubStatus: 'Ongoing',
    workStatus: 'Published',
    creator: 'lin',
    credits: [{ role: 'Author & Artist', name: 'lin' }],
    g: 'g3',
    ini: 'JP',
    reads: 4320,
    followers: 174,
    updatedAt: '4d ago',
    featured: false,
    editorsPick: true,
    chapters: [
      { id: 'jch-1', num: 1, title: 'The Vermilion Seal', status: 'Published', date: '4d ago', pages: ['Page 1 — Archive Courtyard', 'Page 2 — The Awakening Ink'] }
    ],
    comments: []
  },
  {
    id: 'cw-ember-draft',
    title: 'Glass Horizon (Working Draft)',
    altTitle: '',
    tagline: 'Unpublished sci-fi web novel draft.',
    synopsis: 'A colony ship navigator wakes fifty years early to find the ship orbiting an uncharted ocean world.',
    format: 'Web Novel',
    category: 'novel',
    creationType: 'Original Creation',
    sourceUniverse: '',
    language: 'English',
    country: 'Other',
    genres: ['Sci-fi', 'Mystery'],
    themes: ['Survival'],
    tags: ['Draft'],
    pubStatus: 'Coming Soon',
    workStatus: 'Draft',
    creator: 'jail',
    credits: [{ role: 'Author', name: 'jail' }],
    g: 'g6',
    ini: 'GH',
    reads: 0,
    followers: 0,
    updatedAt: 'Today',
    featured: false,
    editorsPick: false,
    chapters: [
      { id: 'dch-1', num: 1, title: 'Prologue: Cold Deck', status: 'Draft', date: 'Draft', body: 'The cryo-bay hummed at forty hertz, a steady pulse that meant the reactor was still awake.' }
    ],
    comments: []
  }
];

export const MEDIA_TRAILERS = [
  {
    id: 'tr-frieren-s2',
    title: 'Frieren: Beyond Journey’s End — Official Teaser PV (Sample)',
    relatedTitleId: 'frieren',
    relatedName: "Frieren: Beyond Journey's End",
    type: 'Teaser',
    studio: 'Madhouse',
    date: '2h ago',
    timestamp: 1733510000000,
    duration: '1:32',
    platform: 'YouTube',
    embeddable: true,
    official: true,
    sourceType: 'Kanon Light Editorial',
    featured: true,
    trending: true,
    categorySection: 'Upcoming',
    g: 'g2',
    ini: 'FR',
    desc: 'First teaser preview highlighting the northern plateau journey and returning staff.'
  },
  {
    id: 'tr-vinland-pv',
    title: 'Vinland Saga — Legacy Retrospective Trailer (Sample)',
    relatedTitleId: 'vinland-saga',
    relatedName: 'Vinland Saga',
    type: 'Promotional Video',
    studio: 'Wit Studio / MAPPA',
    date: '1d ago',
    timestamp: 1733440000000,
    duration: '2:14',
    platform: 'YouTube',
    embeddable: true,
    official: true,
    sourceType: 'External Source',
    featured: false,
    trending: true,
    categorySection: 'Latest',
    g: 'g5',
    ini: 'VS',
    desc: 'A promotional recap spanning the prologue and farmland chapters.'
  },
  {
    id: 'tr-orb-movie',
    title: 'Orb: On the Movements of the Earth — Main Trailer (Sample)',
    relatedTitleId: 'berserk',
    relatedName: 'Orb: On the Movements of the Earth',
    type: 'Official Trailer',
    studio: 'Madhouse',
    date: '2d ago',
    timestamp: 1733350000000,
    duration: '1:48',
    platform: 'Official Site',
    embeddable: false,
    official: true,
    sourceType: 'Community Submitted',
    featured: false,
    trending: false,
    categorySection: 'Recently Announced',
    g: 'g1',
    ini: 'OR',
    desc: 'Official broadcast trailer hosted on the external production site (external link fallback).'
  },
  {
    id: 'tr-csm-movie',
    title: 'Chainsaw Man: Reze Arc — Theatrical Teaser (Sample)',
    relatedTitleId: 'chainsaw-man',
    relatedName: 'Chainsaw Man',
    type: 'Movie Trailer',
    studio: 'MAPPA',
    date: '4d ago',
    timestamp: 1733180000000,
    duration: '1:15',
    platform: 'YouTube',
    embeddable: true,
    official: true,
    sourceType: 'External Source',
    featured: false,
    trending: true,
    categorySection: 'Movies',
    g: 'g3',
    ini: 'CM',
    desc: 'Theatrical teaser trailer for the upcoming feature film adaptation.'
  }
];

export const MEDIA_NEWS = [
  {
    id: 'nw-1',
    headline: 'Why Slow-Burn Seinen Adaptations Are Dominating 2026 Viewing Lists (Sample)',
    summary: 'An editorial look at how patient pacing and character-driven storytelling are reshaping modern anime seasons.',
    category: 'Anime Industry',
    sourceName: 'Kanon Light Editorial',
    author: 'lin',
    date: '3h ago',
    timestamp: 1733508000000,
    readTime: '4 min read',
    sourceType: 'Kanon Light Editorial',
    isExternal: false,
    externalUrl: '',
    relatedTitleId: 'vinland-saga',
    featured: true,
    trending: true,
    g: 'g5',
    ini: 'KL',
    body: 'Over the past few years, viewers have increasingly rewarded series willing to slow down. Instead of rushing from cliffhanger to cliffhanger, shows like Frieren and Vinland Saga Season 2 trust quiet dialogue and atmosphere.\n\nIn this sample editorial, we examine how community verdicts on Kanon Light reflect a shift toward long-form character payoffs.'
  },
  {
    id: 'nw-2',
    headline: 'Kodansha Announces New Print Omnibus Editions for Classic Sci-Fi Manga (Sample)',
    summary: 'External publisher announcement covering restored hardcover releases scheduled for next year.',
    category: 'Manga Industry',
    sourceName: 'Anime News Wire (External)',
    author: 'External Staff',
    date: '6h ago',
    timestamp: 1733495000000,
    readTime: '2 min summary',
    sourceType: 'External Source',
    isExternal: true,
    externalUrl: 'https://publisher-news.example/omnibus',
    relatedTitleId: 'planetes',
    featured: false,
    trending: true,
    g: 'g1',
    ini: 'MN',
    body: 'Summary: The external publisher announced restored omnibus volumes with new cover illustrations. Read the full report on the original publisher news site.'
  },
  {
    id: 'nw-3',
    headline: 'Madhouse & Young Creators Panel Announced for Tokyo Animation Forum (Sample)',
    summary: 'Studio directors will discuss storyboarding workflows and original TV production schedules.',
    category: 'Studios & Creators',
    sourceName: 'Forum Press Release',
    author: 'Community Tip by @aoi',
    date: '1d ago',
    timestamp: 1733420000000,
    readTime: '3 min read',
    sourceType: 'Community Submitted',
    isExternal: true,
    externalUrl: 'https://tokyo-forum.example/panel',
    relatedTitleId: 'frieren',
    featured: false,
    trending: false,
    g: 'g2',
    ini: 'ST',
    body: 'Summary: Submitted by community contributor @aoi. The panel focuses on multi-cour TV scheduling and training new key animators.'
  },
  {
    id: 'nw-4',
    headline: 'Spring Simulcast Licensing & Regional Subtitles Guide (Sample)',
    summary: 'Overview of distribution announcements across major streaming platforms.',
    category: 'Events & Announcements',
    sourceName: 'Kanon Light Editorial',
    author: 'mei',
    date: '2d ago',
    timestamp: 1733340000000,
    readTime: '5 min read',
    sourceType: 'Kanon Light Editorial',
    isExternal: false,
    externalUrl: '',
    relatedTitleId: 'dungeon-meshi',
    featured: false,
    trending: false,
    g: 'g4',
    ini: 'EV',
    body: 'A structured overview of upcoming simulcast windows and subtitle availability.'
  }
];

export const MEDIA_PODCAST_SHOWS = [
  {
    id: 'show-kanon-originals',
    title: 'Kanon Light: Off the Record (Sample Original)',
    host: 'lin & jail',
    desc: 'Sample Kanon Light Original podcast exploring storytelling craft, verdicts, and creator interviews.',
    episodeCount: 12,
    platform: 'Kanon Light Originals',
    isOriginal: true,
    g: 'g1',
    ini: 'KO'
  },
  {
    id: 'show-seinen-cast',
    title: 'Frame by Frame',
    host: 'aoi & kai',
    desc: 'Weekly deep dives into animation direction, sound design, and manga-to-anime pacing.',
    episodeCount: 48,
    platform: 'Spotify / YouTube',
    isOriginal: false,
    g: 'g5',
    ini: 'FF'
  },
  {
    id: 'show-ink-talk',
    title: 'Ink & Panels',
    host: 'mei',
    desc: 'Conversations with manga translators, letterers, and independent webtoon artists.',
    episodeCount: 29,
    platform: 'Apple Podcasts',
    isOriginal: false,
    g: 'g3',
    ini: 'IP'
  }
];

export const MEDIA_PODCAST_EPISODES = [
  {
    id: 'ep-ko-12',
    showId: 'show-kanon-originals',
    showName: 'Kanon Light: Off the Record (Sample Original)',
    epNum: 'Ep. 12',
    title: 'Why the 6-Tier Verdict System Changed How We Talk About Anime (Sample)',
    duration: '38:15',
    date: '4h ago',
    timestamp: 1733504000000,
    mediaFormat: 'Audio & Video',
    platform: 'Kanon Light Originals',
    sourceType: 'Kanon Light Editorial',
    isOriginal: true,
    featured: true,
    g: 'g1',
    ini: 'KO',
    desc: 'Hosts lin and jail break down the difference between Masterpiece, Solid, and Not for me—plus listener picks.'
  },
  {
    id: 'ep-ff-48',
    showId: 'show-seinen-cast',
    showName: 'Frame by Frame',
    epNum: 'Ep. 48',
    title: 'Scoring Quiet Moments: Evan Call’s Soundtrack Work on Frieren (Sample)',
    duration: '44:50',
    date: '1d ago',
    timestamp: 1733430000000,
    mediaFormat: 'Audio',
    platform: 'Spotify',
    sourceType: 'External Source',
    isOriginal: false,
    featured: false,
    g: 'g5',
    ini: 'FF',
    desc: 'Analyzing how acoustic instrumentation carries emotional weight between dialogue scenes.'
  },
  {
    id: 'ep-ip-29',
    showId: 'show-ink-talk',
    showName: 'Ink & Panels',
    epNum: 'Ep. 29',
    title: 'Translating Historical Drama: From Vinland Saga to Monster (Sample)',
    duration: '51:10',
    date: '3d ago',
    timestamp: 1733260000000,
    mediaFormat: 'Video Podcast',
    platform: 'YouTube',
    sourceType: 'Community Submitted',
    isOriginal: false,
    featured: false,
    g: 'g3',
    ini: 'IP',
    desc: 'An interview on preserving tone, register, and cultural context in long-running manga translations.'
  }
];

export const MEDIA_RELEASES = [
  {
    id: 'rel-1',
    title: 'Frieren: Beyond Journey’s End — Episode 29 (Sample)',
    format: 'Anime',
    releaseType: 'New Episode',
    date: '2026-12-06',
    dateLabel: 'Today · Dec 6',
    window: 'Today',
    status: 'Released (Sample)',
    unit: 'Episode 29',
    publisher: 'Madhouse',
    genre: 'Fantasy',
    region: 'Global · JP/EN',
    sourceType: 'External Source',
    relatedTitleId: 'frieren',
    featured: true,
    g: 'g2',
    ini: 'FR',
    synopsis: 'Sample release entry for calendar and tracking demonstration.'
  },
  {
    id: 'rel-2',
    title: 'Dungeon Meshi — Complete Box Set Vol. 1–14 (Sample)',
    format: 'Manga',
    releaseType: 'Print Collection',
    date: '2026-12-07',
    dateLabel: 'Tomorrow · Dec 7',
    window: 'This Week',
    status: 'Upcoming (Sample)',
    unit: 'Volumes 1–14',
    publisher: 'Yen Press',
    genre: 'Fantasy',
    region: 'North America · EN',
    sourceType: 'Kanon Light Editorial',
    relatedTitleId: 'dungeon-meshi',
    featured: false,
    g: 'g4',
    ini: 'DM',
    synopsis: 'Sample English print box set release entry.'
  },
  {
    id: 'rel-3',
    title: 'Solo Leveling: Arise — Chapter 201 (Sample)',
    format: 'Manhwa',
    releaseType: 'New Chapter',
    date: '2026-12-09',
    dateLabel: 'Dec 9',
    window: 'This Week',
    status: 'Upcoming (Sample)',
    unit: 'Chapter 201',
    publisher: 'KakaoPage',
    genre: 'Action',
    region: 'Global · KR/EN',
    sourceType: 'Community Submitted',
    relatedTitleId: 'solo-leveling',
    featured: false,
    g: 'g1',
    ini: 'SL',
    synopsis: 'Community-submitted sample chapter schedule entry.'
  },
  {
    id: 'rel-4',
    title: 'Lord of the Mysteries — Donghua Premiere (Sample)',
    format: 'Anime',
    releaseType: 'Series Premiere',
    date: '2026-12-18',
    dateLabel: 'Dec 18 (Tentative)',
    window: 'Upcoming',
    status: 'Tentative (Sample)',
    unit: 'Episode 1',
    publisher: 'B.CMAY PICTURES',
    genre: 'Mystery',
    region: 'CN / Global',
    sourceType: 'External Source',
    relatedTitleId: 'lord-of-the-mysteries',
    featured: false,
    g: 'g5',
    ini: 'LM',
    synopsis: 'Sample upcoming adaptation release entry.'
  },
  {
    id: 'rel-5',
    title: 'Pluto — Collector Blu-ray Edition (Sample)',
    format: 'Anime',
    releaseType: 'Home Video',
    date: '2026-12-02',
    dateLabel: 'Dec 2',
    window: 'Recently Released',
    status: 'Released (Sample)',
    unit: 'Episodes 1–8',
    publisher: 'Studio M2',
    genre: 'Mystery',
    region: 'JP / EN',
    sourceType: 'External Source',
    relatedTitleId: 'pluto',
    featured: false,
    g: 'g3',
    ini: 'PU',
    synopsis: 'Sample recently released physical edition.'
  }
];
