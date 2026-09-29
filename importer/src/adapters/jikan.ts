import { fetchWithRetry } from "./base";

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

export class JikanAdapter {
  private baseUrl = "https://api.jikan.moe/v4";

  public async fetchAnimePage(
    page = 1,
    limit = 25
  ): Promise<JikanResponse<JikanAnimeItem>> {
    const url = `${this.baseUrl}/anime?page=${page}&limit=${limit}&order_by=popularity&sort=asc&sfw=true`;
    return fetchWithRetry<JikanResponse<JikanAnimeItem>>(url);
  }

  public async fetchMangaPage(
    page = 1,
    limit = 25
  ): Promise<JikanResponse<JikanMangaItem>> {
    const url = `${this.baseUrl}/manga?page=${page}&limit=${limit}&order_by=popularity&sort=asc&sfw=true`;
    return fetchWithRetry<JikanResponse<JikanMangaItem>>(url);
  }

  public async fetchManhwaPage(
    page = 1,
    limit = 25
  ): Promise<JikanResponse<JikanMangaItem>> {
    const url = `${this.baseUrl}/manga?type=manhwa&page=${page}&limit=${limit}&order_by=popularity&sort=asc&sfw=true`;
    return fetchWithRetry<JikanResponse<JikanMangaItem>>(url);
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
}
