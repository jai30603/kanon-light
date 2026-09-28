import { VerdictLevel } from "@/lib/verdict-config";

export type MediaType = "anime" | "manga" | "manhwa";

export type LibraryStatus =
  "watching" | "reading" | "completed" | "plan_to" | "on_hold" | "dropped";

export interface MockTitle {
  id: string;
  slug: string;
  title: string;
  nativeTitle: string;
  type: MediaType;
  format: string; // "TV (24 eps)", "Manga (ongoing)", "Webtoon (150+ ch)"
  releaseYear: number;
  season?: string;
  status: "releasing" | "completed" | "upcoming";
  synopsis: string;
  genres: string[];
  studiosOrAuthors: string[];
  score: number; // e.g., 9.2
  rank: number;
  popularity: number;
  coverGradient: string;
  backdropGradient: string;
  verdictDistribution: {
    1: number; // Skip
    2: number; // Decent
    3: number; // Recommended
    4: number; // Masterpiece
  };
  totalReviews: number;
  totalTracking: number;
}

export interface MockReview {
  id: string;
  titleSlug: string;
  titleName: string;
  titleType: MediaType;
  username: string;
  displayName: string;
  userInitials: string;
  userColor: string; // Token-based color utility
  verdict: VerdictLevel;
  content: string;
  isSpoiler: boolean;
  createdAt: string;
  likes: number;
  replies: number;
}

export interface MockUserProfile {
  username: string;
  displayName: string;
  initials: string;
  color: string;
  bio: string;
  joinedDate: string;
  stats: {
    animeWatched: number;
    mangaRead: number;
    manhwaRead: number;
    totalReviews: number;
    meanScore: number;
  };
  verdictCounts: Record<VerdictLevel, number>;
  favorites: MockTitle[];
  libraryItems: {
    title: MockTitle;
    status: LibraryStatus;
    userVerdict?: VerdictLevel;
    progress: string;
    updatedAt: string;
  }[];
  recentReviews: MockReview[];
}

export const MOCK_TITLES: MockTitle[] = [
  {
    id: "t-1",
    slug: "frieren-beyond-journeys-end",
    title: "Sousou no Frieren",
    nativeTitle: "葬送のフリーレン",
    type: "anime",
    format: "TV (28 eps)",
    releaseYear: 2023,
    season: "Fall 2023",
    status: "completed",
    synopsis:
      "The demon king has been defeated, and the victorious hero party returns home before disbanding. The four—mage Frieren, hero Himmel, priest Heiter, and warrior Eisen—reminisce about their decade-long journey as the moment to bid each other farewell arrives. But the passing of time is different for elves...",
    genres: ["Fantasy", "Adventure", "Drama", "Slice of Life"],
    studiosOrAuthors: ["Madhouse", "Kanehito Yamada"],
    score: 9.38,
    rank: 1,
    popularity: 142000,
    coverGradient: "from-purple-900/60 via-slate-900 to-background",
    backdropGradient: "from-purple-950/40 via-background to-background",
    verdictDistribution: {
      1: 42,
      2: 380,
      3: 3200,
      4: 8900,
    },
    totalReviews: 12522,
    totalTracking: 165000,
  },
  {
    id: "t-2",
    slug: "solo-leveling",
    title: "Solo Leveling",
    nativeTitle: "나 혼자만 레벨업",
    type: "manhwa",
    format: "Webtoon (200 ch)",
    releaseYear: 2018,
    status: "completed",
    synopsis:
      "In a world where hunters—humans who possess magical abilities—must battle deadly monsters to protect the human race from certain annihilation, a notoriously weak hunter named Sung Jinwoo finds himself in a struggle for survival...",
    genres: ["Action", "Fantasy", "Supernatural"],
    studiosOrAuthors: ["Chugong", "DUBU (REDICE STUDIO)"],
    score: 8.84,
    rank: 2,
    popularity: 210000,
    coverGradient: "from-cyan-950/70 via-slate-900 to-background",
    backdropGradient: "from-cyan-950/50 via-background to-background",
    verdictDistribution: {
      1: 320,
      2: 1200,
      3: 4500,
      4: 7800,
    },
    totalReviews: 13820,
    totalTracking: 230000,
  },
  {
    id: "t-3",
    slug: "vinland-saga",
    title: "Vinland Saga",
    nativeTitle: "ヴィンランド・サガ",
    type: "anime",
    format: "TV (48 eps across 2 seasons)",
    releaseYear: 2019,
    season: "Summer 2019",
    status: "completed",
    synopsis:
      "Young Thorfinn grew up listening to the stories of old sailors that had traveled the ocean and reached the place of legend, Vinland. It's said to be warm and fertile, a place where there would be no need for fighting. That is not at all like the frozen village in Iceland where he was born...",
    genres: ["Action", "Adventure", "Drama", "Historical"],
    studiosOrAuthors: ["WIT Studio", "MAPPA", "Makoto Yukimura"],
    score: 9.15,
    rank: 3,
    popularity: 135000,
    coverGradient: "from-amber-950/70 via-slate-900 to-background",
    backdropGradient: "from-amber-950/40 via-background to-background",
    verdictDistribution: {
      1: 80,
      2: 450,
      3: 2800,
      4: 6900,
    },
    totalReviews: 10230,
    totalTracking: 148000,
  },
  {
    id: "t-4",
    slug: "omniscient-readers-viewpoint",
    title: "Omniscient Reader's Viewpoint",
    nativeTitle: "전지적 독자 시점",
    type: "manhwa",
    format: "Webtoon (220+ ch)",
    releaseYear: 2020,
    status: "releasing",
    synopsis:
      "Dokja was an average office worker whose sole interest was reading his favorite web novel 'Three Ways to Survive the Apocalypse'. But when the novel suddenly becomes reality, he is the only person who knows how the world will end.",
    genres: ["Action", "Fantasy", "Psychological", "Supernatural"],
    studiosOrAuthors: ["sing N song", "Sleepy-C (REDICE STUDIO)"],
    score: 9.04,
    rank: 4,
    popularity: 185000,
    coverGradient: "from-purple-950/80 via-surface to-background",
    backdropGradient: "from-purple-950/50 via-background to-background",
    verdictDistribution: {
      1: 54,
      2: 310,
      3: 3100,
      4: 8400,
    },
    totalReviews: 11864,
    totalTracking: 195000,
  },
  {
    id: "t-5",
    slug: "berserk",
    title: "Berserk",
    nativeTitle: "ベルセルク",
    type: "manga",
    format: "Manga (370+ ch)",
    releaseYear: 1989,
    status: "releasing",
    synopsis:
      "Guts, a former mercenary now known as the 'Black Swordsman', is out for revenge. Born from a corpse and forged in blood, he wields a massive blade in a grim, unforgiving dark fantasy world where apostles roam and destiny is written in sacrifice.",
    genres: ["Action", "Dark Fantasy", "Horror", "Psychological"],
    studiosOrAuthors: ["Kentarou Miura", "Studio Gaga"],
    score: 9.47,
    rank: 5,
    popularity: 280000,
    coverGradient: "from-rose-950/80 via-surface to-background",
    backdropGradient: "from-rose-950/40 via-background to-background",
    verdictDistribution: {
      1: 120,
      2: 430,
      3: 2100,
      4: 15400,
    },
    totalReviews: 18050,
    totalTracking: 290000,
  },
  {
    id: "t-6",
    slug: "the-greatest-estate-developer",
    title: "The Greatest Estate Developer",
    nativeTitle: "역대급 영지 설계사",
    type: "manhwa",
    format: "Webtoon (140+ ch)",
    releaseYear: 2021,
    status: "releasing",
    synopsis:
      "When civil engineering student Suho Kim falls asleep reading a fantasy novel, he wakes up as Lloyd Frontera—a lazy, debt-ridden noble doomed to ruin. Armed with his modern engineering degree and unhinged facial expressions, he turns the estate around.",
    genres: ["Comedy", "Fantasy", "Isekai"],
    studiosOrAuthors: ["BK_Moon", "Kim Hyunsoo"],
    score: 8.92,
    rank: 6,
    popularity: 115000,
    coverGradient: "from-amber-950/60 via-slate-900 to-background",
    backdropGradient: "from-amber-950/30 via-background to-background",
    verdictDistribution: {
      1: 30,
      2: 240,
      3: 2600,
      4: 5100,
    },
    totalReviews: 7970,
    totalTracking: 120000,
  },
  {
    id: "t-7",
    slug: "monster",
    title: "Monster",
    nativeTitle: "モンスター",
    type: "manga",
    format: "Manga (162 ch)",
    releaseYear: 1994,
    status: "completed",
    synopsis:
      "Kenzou Tenma, an elite neurosurgeon in Germany, defies his director to operate on a critically injured boy rather than the city mayor. Nine years later, that boy reappears as a calculated, charismatic sociopath creating murders in the shadows.",
    genres: ["Drama", "Mystery", "Psychological", "Thriller"],
    studiosOrAuthors: ["Naoki Urasawa"],
    score: 9.18,
    rank: 7,
    popularity: 98000,
    coverGradient: "from-slate-900 via-surface-2 to-background",
    backdropGradient: "from-slate-900/50 via-background to-background",
    verdictDistribution: {
      1: 65,
      2: 320,
      3: 1950,
      4: 7200,
    },
    totalReviews: 9535,
    totalTracking: 110000,
  },
  {
    id: "t-8",
    slug: "cyberpunk-edgerunners",
    title: "Cyberpunk: Edgerunners",
    nativeTitle: "サイバーパンク エッジランナーズ",
    type: "anime",
    format: "ONA (10 eps)",
    releaseYear: 2022,
    season: "Fall 2022",
    status: "completed",
    synopsis:
      "A street kid trying to survive in a technology and body modification-obsessed city of the future. Having everything to lose, he chooses to stay alive by becoming an edgerunner: a mercenary outlaw also known as a cyberpunk.",
    genres: ["Action", "Sci-Fi", "Cyberpunk", "Tragedy"],
    studiosOrAuthors: ["Trigger", "CD PROJEKT RED", "Hiroyuki Imaishi"],
    score: 8.62,
    rank: 8,
    popularity: 165000,
    coverGradient: "from-cyan-950/80 via-slate-900 to-background",
    backdropGradient: "from-cyan-950/40 via-background to-background",
    verdictDistribution: {
      1: 180,
      2: 890,
      3: 3900,
      4: 5800,
    },
    totalReviews: 10770,
    totalTracking: 180000,
  },
  {
    id: "t-9",
    slug: "s-classes-that-i-raised",
    title: "The S-Classes That I Raised",
    nativeTitle: "내가 키운 S급들",
    type: "manhwa",
    format: "Webtoon (130+ ch)",
    releaseYear: 2021,
    status: "releasing",
    synopsis:
      "An F-class hunter whose younger brother is an esteemed S-rank sacrifices himself in a deadly dungeon. Given a second chance with a regression skill and the unique ability to nurture others into S-class powerhouses, he sets out to live quietly.",
    genres: ["Action", "Fantasy", "Supernatural"],
    studiosOrAuthors: ["Geunseo", "Biwan"],
    score: 8.35,
    rank: 9,
    popularity: 82000,
    coverGradient: "from-purple-950/60 via-slate-900 to-background",
    backdropGradient: "from-purple-950/30 via-background to-background",
    verdictDistribution: {
      1: 120,
      2: 740,
      3: 2100,
      4: 2400,
    },
    totalReviews: 5360,
    totalTracking: 91000,
  },
  {
    id: "t-10",
    slug: "dungeon-meshi",
    title: "Delicious in Dungeon",
    nativeTitle: "ダンジョン飯",
    type: "anime",
    format: "TV (24 eps)",
    releaseYear: 2024,
    season: "Winter 2024",
    status: "completed",
    synopsis:
      "When young adventurer Laios and his company are attacked and soundly thrashed by a red dragon deep in a dungeon, the party loses all its money and provisions. They're determined to get back and save their companion—by eating monsters along the way!",
    genres: ["Comedy", "Fantasy", "Gourmet", "Adventure"],
    studiosOrAuthors: ["Trigger", "Ryoko Kui"],
    score: 8.76,
    rank: 10,
    popularity: 110000,
    coverGradient: "from-amber-950/60 via-slate-900 to-background",
    backdropGradient: "from-amber-950/40 via-background to-background",
    verdictDistribution: {
      1: 60,
      2: 420,
      3: 3100,
      4: 4900,
    },
    totalReviews: 8480,
    totalTracking: 125000,
  },
];

export const MOCK_REVIEWS: MockReview[] = [
  {
    id: "r-1",
    titleSlug: "frieren-beyond-journeys-end",
    titleName: "Sousou no Frieren",
    titleType: "anime",
    username: "cinematic_weeb",
    displayName: "Elena Vance",
    userInitials: "EV",
    userColor: "text-primary",
    verdict: 4,
    content:
      "A masterclass in restraint, melancholy, and cinematic pacing. Frieren understands the weight of passing time better than almost any story in modern fantasy. The score by Evan Call elevates every breath.",
    isSpoiler: false,
    createdAt: "2 days ago",
    likes: 342,
    replies: 28,
  },
  {
    id: "r-2",
    titleSlug: "frieren-beyond-journeys-end",
    titleName: "Sousou no Frieren",
    titleType: "anime",
    username: "kurogane",
    displayName: "Marcus Ray",
    userInitials: "MR",
    userColor: "text-cyan",
    verdict: 4,
    content:
      "The second-class mage exam arc could have fallen into generic battle-shonen tropes, but Madhouse maintained the poetic atmosphere and delivered breathtaking combat choreography without losing heart.",
    isSpoiler: false,
    createdAt: "1 week ago",
    likes: 189,
    replies: 12,
  },
  {
    id: "r-3",
    titleSlug: "solo-leveling",
    titleName: "Solo Leveling",
    titleType: "manhwa",
    username: "shadow_monarch",
    displayName: "Jin Woo Fan",
    userInitials: "JW",
    userColor: "text-cyan",
    verdict: 3,
    content:
      "Unmatched visual spectacle and kinetic pacing. While the supporting cast takes a backseat in the second half, the sheer power fantasy and legendary DUBU art makes it an essential read.",
    isSpoiler: false,
    createdAt: "3 days ago",
    likes: 512,
    replies: 45,
  },
  {
    id: "r-4",
    titleSlug: "vinland-saga",
    titleName: "Vinland Saga",
    titleType: "anime",
    username: "norse_reader",
    displayName: "Astrid Lind",
    userInitials: "AL",
    userColor: "text-amber",
    verdict: 4,
    content:
      "Season 2 / Farmland Arc proves why Makoto Yukimura is a titan of character study. The thematic progression from blind vengeance to 'I have no enemies' is one of the greatest character transformations in fiction.",
    isSpoiler: true,
    createdAt: "5 days ago",
    likes: 620,
    replies: 54,
  },
  {
    id: "r-5",
    titleSlug: "berserk",
    titleName: "Berserk",
    titleType: "manga",
    username: "skull_knight",
    displayName: "Guts Enthusiast",
    userInitials: "GE",
    userColor: "text-rose",
    verdict: 4,
    content:
      "Kentarou Miura's artwork is unmatched in detail and emotional resonance. The Golden Age arc remains the gold standard for tragedy and betrayal. A pinnacle work of dark fantasy.",
    isSpoiler: false,
    createdAt: "2 weeks ago",
    likes: 980,
    replies: 88,
  },
  {
    id: "r-6",
    titleSlug: "the-greatest-estate-developer",
    titleName: "The Greatest Estate Developer",
    titleType: "manhwa",
    username: "civil_eng",
    displayName: "Lloyd's Banker",
    userInitials: "LB",
    userColor: "text-amber",
    verdict: 3,
    content:
      "Pure comedy gold. The expressions alone carry 70% of the manhwa, and the actual engineering solutions feel surprisingly satisfying. Don't skip if you need a hearty laugh.",
    isSpoiler: false,
    createdAt: "3 weeks ago",
    likes: 215,
    replies: 16,
  },
];

export const MOCK_CURRENT_USER: MockUserProfile = {
  username: "kanon_pilot",
  displayName: "Aoi Kisaragi",
  initials: "AK",
  color: "text-primary",
  bio: "Curating cinematic anime, dark fantasy manga, and top-tier manhwa. 100% verdict based.",
  joinedDate: "Joined October 2024",
  stats: {
    animeWatched: 184,
    mangaRead: 92,
    manhwaRead: 114,
    totalReviews: 48,
    meanScore: 8.4,
  },
  verdictCounts: {
    1: 4, // Skip
    2: 26, // Decent
    3: 78, // Recommended
    4: 42, // Masterpiece
  },
  favorites: [
    MOCK_TITLES[0], // Frieren
    MOCK_TITLES[4], // Berserk
    MOCK_TITLES[2], // Vinland Saga
    MOCK_TITLES[3], // Omniscient Reader
  ],
  libraryItems: [
    {
      title: MOCK_TITLES[0],
      status: "completed",
      userVerdict: 4,
      progress: "28 / 28 eps",
      updatedAt: "Oct 12, 2024",
    },
    {
      title: MOCK_TITLES[1],
      status: "completed",
      userVerdict: 3,
      progress: "200 / 200 ch",
      updatedAt: "Nov 04, 2024",
    },
    {
      title: MOCK_TITLES[2],
      status: "completed",
      userVerdict: 4,
      progress: "48 / 48 eps",
      updatedAt: "Sep 20, 2024",
    },
    {
      title: MOCK_TITLES[3],
      status: "reading",
      userVerdict: 4,
      progress: "218 / 225 ch",
      updatedAt: "Yesterday",
    },
    {
      title: MOCK_TITLES[5],
      status: "reading",
      userVerdict: 3,
      progress: "135 / 142 ch",
      updatedAt: "3 days ago",
    },
    {
      title: MOCK_TITLES[7],
      status: "completed",
      userVerdict: 3,
      progress: "10 / 10 eps",
      updatedAt: "Aug 15, 2024",
    },
    {
      title: MOCK_TITLES[9],
      status: "plan_to",
      progress: "0 / 24 eps",
      updatedAt: "Oct 01, 2024",
    },
  ],
  recentReviews: [MOCK_REVIEWS[0], MOCK_REVIEWS[2], MOCK_REVIEWS[3]],
};

// Helper query functions
export function getTitleBySlug(slug: string): MockTitle | undefined {
  return MOCK_TITLES.find((t) => t.slug === slug);
}

export function getReviewsByTitleSlug(slug: string): MockReview[] {
  return MOCK_REVIEWS.filter((r) => r.titleSlug === slug);
}

export function getTrendingTitles(): MockTitle[] {
  return [
    MOCK_TITLES[0],
    MOCK_TITLES[1],
    MOCK_TITLES[2],
    MOCK_TITLES[3],
    MOCK_TITLES[7],
  ];
}

export function getRecentlyAddedTitles(): MockTitle[] {
  return [
    MOCK_TITLES[9],
    MOCK_TITLES[5],
    MOCK_TITLES[8],
    MOCK_TITLES[6],
    MOCK_TITLES[4],
  ];
}

export function getTopManhwaTitles(): MockTitle[] {
  return MOCK_TITLES.filter((t) => t.type === "manhwa");
}

export function getMostInterestedThisWeek(): {
  rank: number;
  title: MockTitle;
  interestDelta: string;
}[] {
  return [
    { rank: 1, title: MOCK_TITLES[0], interestDelta: "+18.4%" },
    { rank: 2, title: MOCK_TITLES[3], interestDelta: "+12.1%" },
    { rank: 3, title: MOCK_TITLES[1], interestDelta: "+9.8%" },
    { rank: 4, title: MOCK_TITLES[9], interestDelta: "+7.5%" },
    { rank: 5, title: MOCK_TITLES[5], interestDelta: "+5.2%" },
  ];
}
