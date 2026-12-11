import { fetchWithRetry } from "./base";
import { fetchRelationGroups } from "./relations";
import type { SourceRelationGroup } from "../../../src/features/franchise/relations";

export interface JikanPagination {
  last_visible_page: number;
  has_next_page: boolean;
  current_page: number;
  items: {
    count: number;
    total: number;
    per_page: number;
  };
}

export interface JikanTitleEntry {
  type: string;
  title: string;
}

export interface JikanNamedEntity {
  mal_id: number;
  type: string;
  name: string;
  url: string;
  role?: string;
}

export interface JikanAnimeItem {
  mal_id: number;
  url: string;
  images: {
    jpg: {
      image_url: string;
      small_image_url: string;
      large_image_url: string;
    };
    webp?: {
      image_url: string;
      small_image_url: string;
      large_image_url: string;
    };
  };
  title: string;
  title_english: string | null;
  title_japanese: string | null;
  title_synonyms: string[];
  titles: JikanTitleEntry[];
  type: string | null; // "TV", "Movie", "OVA", "ONA", "Special"
  source: string | null;
  episodes: number | null;
  status: string | null; // "Finished Airing", "Currently Airing", "Not yet aired"
  airing: boolean;
  aired: {
    from: string | null;
    to: string | null;
    prop: {
      from: { year: number | null; month: number | null; day: number | null };
    };
    string: string;
  };
  duration: string | null;
  broadcast?: {
    day?: string | null;
    time?: string | null;
    timezone?: string | null;
  } | null;
  rating: string | null; // e.g. "PG-13", "R - 17+", "Rx - Hentai"
  score: number | null;
  scored_by: number | null;
  rank: number | null;
  popularity: number | null;
  synopsis: string | null;
  background: string | null;
  season: string | null;
  year: number | null;
  studios: JikanNamedEntity[];
  genres: JikanNamedEntity[];
  explicit_genres: JikanNamedEntity[];
  themes: JikanNamedEntity[];
  demographics: JikanNamedEntity[];
  streaming?: Array<{
    name: string;
    url: string;
  }>;
}

export interface JikanMangaItem {
  mal_id: number;
  url: string;
  images: {
    jpg: {
      image_url: string;
      small_image_url: string;
      large_image_url: string;
    };
    webp?: {
      image_url: string;
      small_image_url: string;
      large_image_url: string;
    };
  };
  title: string;
  title_english: string | null;
  title_japanese: string | null;
  title_synonyms: string[];
  titles: JikanTitleEntry[];
  type: string | null; // "Manga", "Novel", "Light Novel", "One-shot", "Doujinshi", "Manhwa", "Manhua"
  chapters: number | null;
  volumes: number | null;
  status: string | null; // "Finished", "Publishing", "On Hiatus", "Discontinued", "Not yet published"
  publishing: boolean;
  published: {
    from: string | null;
    to: string | null;
    prop: {
      from: { year: number | null; month: number | null; day: number | null };
    };
    string: string;
  };
  score: number | null;
  scored_by: number | null;
  rank: number | null;
  popularity: number | null;
  synopsis: string | null;
  background: string | null;
  authors: JikanNamedEntity[];
  genres: JikanNamedEntity[];
  explicit_genres: JikanNamedEntity[];
  themes: JikanNamedEntity[];
  demographics: JikanNamedEntity[];
}

export type JikanRawItem = JikanAnimeItem | JikanMangaItem;

export interface JikanResponse<T> {
  pagination: JikanPagination;
  data: T[];
}

const TOP_ANIME_IDS = [
  52991, // Sousou no Frieren
  5114, // Fullmetal Alchemist: Brotherhood
  9253, // Steins;Gate
  28851, // Koe no Katachi
  11061, // Hunter x Hunter (2011)
  16498, // Attack on Titan
  1535, // Death Note
  30276, // One Punch Man
  1, // Cowboy Bebop
  21, // One Piece
];

const TOP_MANGA_IDS = [
  2, // Berserk
  13, // One Piece
  1706, // JoJo's Bizarre Adventure
  25, // Fullmetal Alchemist
  656, // Vagabond
];

const TOP_MANHWA_IDS = [
  121496, // Solo Leveling
  122663, // Tower of God
  130836, // The Beginning After the End
  121495, // Omniscient Reader's Viewpoint
  125867, // Bastard
];

export type ExtractionErrorHandler = (data: {
  externalId: string;
  mediaType: string;
  error: Error;
}) => Promise<void> | void;

export class JikanAdapter {
  private baseUrl = "https://api.jikan.moe/v4";
  private onExtractionError?: ExtractionErrorHandler;

  constructor(options?: { onExtractionError?: ExtractionErrorHandler }) {
    this.onExtractionError = options?.onExtractionError;
  }

  public async fetchAnimeById(id: number): Promise<JikanAnimeItem> {
    const url = `${this.baseUrl}/anime/${id}/full`;
    try {
      const res = await fetchWithRetry<{ data: JikanAnimeItem }>(url, {
        maxRetries: 3,
        timeoutMs: 25000,
      });
      if (res && res.data) {
        return res.data;
      }
      throw new Error(`Empty or invalid response from ${url}`);
    } catch (err: unknown) {
      const error = err instanceof Error ? err : new Error(String(err));
      console.warn(
        `[Jikan Fetch Error] Anime ID ${id} failed: ${error.message}`
      );
      if (this.onExtractionError) {
        await this.onExtractionError({
          externalId: String(id),
          mediaType: "anime",
          error,
        });
      }
      throw error;
    }
  }

  /** Relation list (Sequel, Prequel, Adaptation, ...) for one title. */
  public async fetchRelations(
    kind: "anime" | "manga",
    id: number
  ): Promise<SourceRelationGroup[]> {
    return fetchRelationGroups(this.baseUrl, kind, id, {
      maxRetries: 3,
      timeoutMs: 25000,
    });
  }

  public async fetchMangaById(id: number): Promise<JikanMangaItem> {
    const url = `${this.baseUrl}/manga/${id}`;
    try {
      const res = await fetchWithRetry<{ data: JikanMangaItem }>(url, {
        maxRetries: 3,
        timeoutMs: 25000,
      });
      if (res && res.data) {
        return res.data;
      }
      throw new Error(`Empty or invalid response from ${url}`);
    } catch (err: unknown) {
      const error = err instanceof Error ? err : new Error(String(err));
      console.warn(
        `[Jikan Fetch Error] Manga/Manhwa ID ${id} failed: ${error.message}`
      );
      if (this.onExtractionError) {
        await this.onExtractionError({
          externalId: String(id),
          mediaType: "manga",
          error,
        });
      }
      throw error;
    }
  }

  public async fetchAnimePage(
    page = 1,
    limit = 25
  ): Promise<JikanResponse<JikanAnimeItem>> {
    try {
      const url = `${this.baseUrl}/top/anime?filter=bypopularity&page=${page}&limit=${limit}&sfw=true`;
      return await fetchWithRetry<JikanResponse<JikanAnimeItem>>(url, {
        maxRetries: 1,
        timeoutMs: 15000,
      });
    } catch (err) {
      console.warn(
        `[Jikan Fallback] List endpoint timed out on Jikan API (${err instanceof Error ? err.message : err}). Fetching canonical titles by ID...`
      );
      const data: JikanAnimeItem[] = [];
      const ids = TOP_ANIME_IDS.slice((page - 1) * limit, page * limit);
      for (const id of ids) {
        try {
          const item = await this.fetchAnimeById(id);
          if (item) data.push(item);
        } catch (fetchErr) {
          console.warn(`Failed to fetch anime ID ${id}:`, fetchErr);
        }
      }
      return {
        pagination: {
          last_visible_page: Math.ceil(TOP_ANIME_IDS.length / limit),
          has_next_page: page * limit < TOP_ANIME_IDS.length,
          current_page: page,
          items: {
            count: data.length,
            total: TOP_ANIME_IDS.length,
            per_page: limit,
          },
        },
        data,
      };
    }
  }

  public async fetchMangaPage(
    page = 1,
    limit = 25
  ): Promise<JikanResponse<JikanMangaItem>> {
    try {
      const url = `${this.baseUrl}/top/manga?filter=bypopularity&page=${page}&limit=${limit}&sfw=true`;
      return await fetchWithRetry<JikanResponse<JikanMangaItem>>(url, {
        maxRetries: 1,
        timeoutMs: 15000,
      });
    } catch (err) {
      console.warn(
        `[Jikan Fallback] List endpoint timed out on Jikan API (${err instanceof Error ? err.message : err}). Fetching canonical titles by ID...`
      );
      const data: JikanMangaItem[] = [];
      const ids = TOP_MANGA_IDS.slice((page - 1) * limit, page * limit);
      for (const id of ids) {
        try {
          const item = await this.fetchMangaById(id);
          if (item) data.push(item);
        } catch (fetchErr) {
          console.warn(`Failed to fetch manga ID ${id}:`, fetchErr);
        }
      }
      return {
        pagination: {
          last_visible_page: Math.ceil(TOP_MANGA_IDS.length / limit),
          has_next_page: page * limit < TOP_MANGA_IDS.length,
          current_page: page,
          items: {
            count: data.length,
            total: TOP_MANGA_IDS.length,
            per_page: limit,
          },
        },
        data,
      };
    }
  }

  public async fetchManhwaPage(
    page = 1,
    limit = 25
  ): Promise<JikanResponse<JikanMangaItem>> {
    try {
      const url = `${this.baseUrl}/top/manga?type=manhwa&page=${page}&limit=${limit}&sfw=true`;
      return await fetchWithRetry<JikanResponse<JikanMangaItem>>(url, {
        maxRetries: 1,
        timeoutMs: 15000,
      });
    } catch (err) {
      console.warn(
        `[Jikan Fallback] List endpoint timed out on Jikan API (${err instanceof Error ? err.message : err}). Fetching canonical manhwa by ID...`
      );
      const data: JikanMangaItem[] = [];
      const ids = TOP_MANHWA_IDS.slice((page - 1) * limit, page * limit);
      for (const id of ids) {
        try {
          const item = await this.fetchMangaById(id);
          if (item) data.push(item);
        } catch (fetchErr) {
          console.warn(`Failed to fetch manhwa ID ${id}:`, fetchErr);
        }
      }
      return {
        pagination: {
          last_visible_page: Math.ceil(TOP_MANHWA_IDS.length / limit),
          has_next_page: page * limit < TOP_MANHWA_IDS.length,
          current_page: page,
          items: {
            count: data.length,
            total: TOP_MANHWA_IDS.length,
            per_page: limit,
          },
        },
        data,
      };
    }
  }

  public async fetchAnime(
    page = 1,
    limit = 25
  ): Promise<JikanResponse<JikanAnimeItem>> {
    return this.fetchAnimePage(page, limit);
  }

  public async fetchManga(
    page = 1,
    limit = 25
  ): Promise<JikanResponse<JikanMangaItem>> {
    return this.fetchMangaPage(page, limit);
  }

  public async fetchManhwa(
    page = 1,
    limit = 25
  ): Promise<JikanResponse<JikanMangaItem>> {
    return this.fetchManhwaPage(page, limit);
  }

  public async fetchNovelPage(
    page = 1,
    limit = 25,
    subtype: "lightnovel" | "novel" = "lightnovel"
  ): Promise<JikanResponse<JikanMangaItem>> {
    const url = `${this.baseUrl}/top/manga?type=${subtype}&page=${page}&limit=${limit}&sfw=true`;
    return fetchWithRetry<JikanResponse<JikanMangaItem>>(url, {
      maxRetries: 1,
      timeoutMs: 15000,
    });
  }

  public async fetchNovel(
    page = 1,
    limit = 25,
    subtype: "lightnovel" | "novel" = "lightnovel"
  ): Promise<JikanResponse<JikanMangaItem>> {
    return this.fetchNovelPage(page, limit, subtype);
  }
}
