import { VerdictLevel } from "@/lib/verdict-config";

export type MediaType = "anime" | "manga" | "manhwa" | "novel";

export type LibraryStatus =
  "watching" | "reading" | "completed" | "plan_to" | "on_hold" | "dropped";

export interface StreamingLink {
  id: string;
  platformName: string;
  url: string;
}

export interface Title {
  id: string;
  slug: string;
  type: MediaType;
  title: string;
  nativeTitle: string;
  englishTitle?: string;
  altNames?: string[];
  year: number | null;
  format: string; // e.g., "TV (28 eps)", "Webtoon (200 ch)"
  season?: string;
  status: "releasing" | "completed" | "upcoming";
  synopsis: string;
  genres: string[];
  episodesOrChapters: string; // e.g., "28 eps" or "200 ch"
  studiosOrAuthors: string[];
  studios?: string[];
  /** Studios with slugs, for links to /studio/[slug]. */
  studioLinks?: { slug: string; name: string }[];
  authors?: string[];
  /** Community score 0-10 from member verdicts; null below MIN_SCORE_RATINGS. */
  score: number | null;
  rank: number | null;
  popularity: number | null;
  coverImageUrl?: string | null;
  episodes?: number | null;
  chapters?: number | null;
  volumes?: number | null;
  durationMinutes?: number | null;
  countryOfOrigin?: string | null;
  ageRating?: string | null;
  rawStatus?: string | null;
  externalIds?: Array<{ provider: string; externalId: string }>;
  streamingLinks?: StreamingLink[];
  trailerYoutubeId?: string | null;
  trailerFirstSeenAt?: string | null;
  coverGradient: string;
  backdropGradient: string;
  verdictDistribution: {
    1: number; // Skip
    2: number; // Pass
    3: number; // Decent
    4: number; // Solid
    5: number; // Peak
    6: number; // GOAT
  };
  totalReviews: number;
  totalTracking: number;
}

export interface Review {
  id: string;
  titleSlug: string;
  titleName: string;
  titleType: MediaType;
  username: string;
  displayName: string;
  userInitials: string;
  userColor: string;
  verdict: VerdictLevel;
  content: string;
  isSpoiler: boolean;
  createdAt: string;
  /** Exact time for sorting (createdAt is a "3d ago" label). */
  createdAtIso?: string;
  likes: number;
  replies: number;
  userId?: string;
  commentCount?: number;
  commentsDisabled?: boolean;
  commentsAdminLocked?: boolean;
}

export interface LibraryEntry {
  title: Title;
  status: LibraryStatus;
  userVerdict?: VerdictLevel;
  progress: string;
  updatedAt: string;
}

export interface SessionUser {
  id: string;
  username: string;
  displayName: string;
  initials: string;
  avatarColor: string;
  isPrivate?: boolean;
  shareLikesWithFollowers?: boolean;
  searchIndexingOptOut?: boolean;
  tasteCircleOptOut?: boolean;
  tasteMatchNotifications?: boolean;
  tasteLastNotifiedAt?: string | Date | null;
  role?: string;
}

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  initials: string;
  color: string;
  bio: string;
  joinedDate: string;
  isPrivate?: boolean;
  role?: string;
  isSuspended?: boolean;
  searchIndexingOptOut?: boolean;
  tasteCircleOptOut?: boolean;
  tasteMatchNotifications?: boolean;
  tasteLastNotifiedAt?: string | Date | null;
  stats: {
    animeWatched: number;
    mangaRead: number;
    manhwaRead: number;
    novelCompleted?: number;
    totalReviews: number;
    meanScore: number;
  };
  verdictCounts: Record<VerdictLevel, number>;
  favorites: Title[];
  libraryItems: LibraryEntry[];
  recentReviews: Review[];
}
