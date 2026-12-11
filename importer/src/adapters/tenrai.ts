import { fetchWithRetry, TokenBucketRateLimiter } from "./base";
import type {
  ExtractionErrorHandler,
  JikanAnimeItem,
  JikanMangaItem,
  JikanResponse,
} from "./jikan";
import { fetchRelationGroups } from "./relations";
import type { SourceRelationGroup } from "../../../src/features/franchise/relations";

export interface TenraiConfig {
  baseUrl?: string;
  rateLimitMs?: number;
  maxConcurrent?: number;
  maxPerMinute?: number;
  maxRetries?: number;
  timeoutMs?: number;
  onExtractionError?: ExtractionErrorHandler;
  /** "popular" (default) walks the top lists; "newest" sorts by start date, newest first. */
  order?: ImportOrder;
}

export type ImportOrder = "popular" | "newest";

const NEWEST = "order_by=start_date&sort=desc";

/**
 * Tenrai Adapter
 * Connects to Tenrai REST API (https://api.tenrai.org) for MyAnimeList catalog data.
 * Adheres strictly to <= 1 request/sec rate limiting with 1 concurrent request,
 * honoring the Retry-After header on HTTP 429.
 */
export class TenraiAdapter {
  private baseUrl: string;
  private order: ImportOrder;
  private rateLimiter: TokenBucketRateLimiter;
  private maxRetries: number;
  private timeoutMs: number;
  private onExtractionError?: ExtractionErrorHandler;

  constructor(options?: TenraiConfig) {
    this.order = options?.order ?? "popular";
    this.baseUrl =
      options?.baseUrl ||
      process.env.TENRAI_BASE_URL ||
      "https://api.tenrai.org/v4";

    const rateLimitMs =
      options?.rateLimitMs ?? Number(process.env.IMPORT_RATE_LIMIT_MS || 1000);
    const maxConcurrent =
      options?.maxConcurrent ?? Number(process.env.IMPORT_MAX_CONCURRENT || 1);
    const maxPerMinute =
      options?.maxPerMinute ?? Number(process.env.IMPORT_MAX_PER_MINUTE || 60);

    this.rateLimiter = new TokenBucketRateLimiter({
      maxTokens: maxConcurrent,
      refillIntervalMs: rateLimitMs,
      maxPerMinute: maxPerMinute,
    });

    this.maxRetries =
      options?.maxRetries ?? Number(process.env.IMPORT_MAX_RETRIES || 3);
    this.timeoutMs =
      options?.timeoutMs ?? Number(process.env.IMPORT_TIMEOUT_MS || 25000);
    this.onExtractionError = options?.onExtractionError;
  }

  public getOrder(): ImportOrder {
    return this.order;
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public getRateLimiter(): TokenBucketRateLimiter {
    return this.rateLimiter;
  }

  public async fetchAnimeById(id: number): Promise<JikanAnimeItem> {
    const url = `${this.baseUrl}/anime/${id}/full`;
    try {
      const res = await fetchWithRetry<{ data: JikanAnimeItem }>(url, {
        maxRetries: this.maxRetries,
        timeoutMs: this.timeoutMs,
        rateLimiter: this.rateLimiter,
      });
      if (res && res.data) {
        return res.data;
      }
      throw new Error(`Empty or invalid response from ${url}`);
    } catch (err: unknown) {
      const error = err instanceof Error ? err : new Error(String(err));
      console.warn(
        `[Tenrai Fetch Error] Anime ID ${id} failed: ${error.message}`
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
      maxRetries: this.maxRetries,
      timeoutMs: this.timeoutMs,
      rateLimiter: this.rateLimiter,
    });
  }

  public async fetchMangaById(id: number): Promise<JikanMangaItem> {
    const url = `${this.baseUrl}/manga/${id}`;
    try {
      const res = await fetchWithRetry<{ data: JikanMangaItem }>(url, {
        maxRetries: this.maxRetries,
        timeoutMs: this.timeoutMs,
        rateLimiter: this.rateLimiter,
      });
      if (res && res.data) {
        return res.data;
      }
      throw new Error(`Empty or invalid response from ${url}`);
    } catch (err: unknown) {
      const error = err instanceof Error ? err : new Error(String(err));
      console.warn(
        `[Tenrai Fetch Error] Manga/Manhwa ID ${id} failed: ${error.message}`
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
    const url =
      this.order === "newest"
        ? `${this.baseUrl}/anime?${NEWEST}&page=${page}&limit=${limit}&sfw=true`
        : `${this.baseUrl}/top/anime?filter=bypopularity&page=${page}&limit=${limit}&sfw=true`;
    return fetchWithRetry<JikanResponse<JikanAnimeItem>>(url, {
      maxRetries: this.maxRetries,
      timeoutMs: this.timeoutMs,
      rateLimiter: this.rateLimiter,
    });
  }

  public async fetchMangaPage(
    page = 1,
    limit = 25
  ): Promise<JikanResponse<JikanMangaItem>> {
    const url =
      this.order === "newest"
        ? `${this.baseUrl}/manga?type=manga&${NEWEST}&page=${page}&limit=${limit}&sfw=true`
        : `${this.baseUrl}/top/manga?filter=bypopularity&page=${page}&limit=${limit}&sfw=true`;
    return fetchWithRetry<JikanResponse<JikanMangaItem>>(url, {
      maxRetries: this.maxRetries,
      timeoutMs: this.timeoutMs,
      rateLimiter: this.rateLimiter,
    });
  }

  public async fetchManhwaPage(
    page = 1,
    limit = 25
  ): Promise<JikanResponse<JikanMangaItem>> {
    const url =
      this.order === "newest"
        ? `${this.baseUrl}/manga?type=manhwa&${NEWEST}&page=${page}&limit=${limit}&sfw=true`
        : `${this.baseUrl}/top/manga?type=manhwa&page=${page}&limit=${limit}&sfw=true`;
    return fetchWithRetry<JikanResponse<JikanMangaItem>>(url, {
      maxRetries: this.maxRetries,
      timeoutMs: this.timeoutMs,
      rateLimiter: this.rateLimiter,
    });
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
    const url =
      this.order === "newest"
        ? `${this.baseUrl}/manga?type=${subtype}&${NEWEST}&page=${page}&limit=${limit}&sfw=true`
        : `${this.baseUrl}/top/manga?type=${subtype}&page=${page}&limit=${limit}&sfw=true`;
    return fetchWithRetry<JikanResponse<JikanMangaItem>>(url, {
      maxRetries: this.maxRetries,
      timeoutMs: this.timeoutMs,
      rateLimiter: this.rateLimiter,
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
