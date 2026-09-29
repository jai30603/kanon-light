/**
 * Token Bucket Rate Limiter
 * Implements smooth request throttling conforming to upstream API rate limits:
 * - Rate: 1 token every 1.5 seconds (~40 requests/minute)
 * - Max burst capacity: 3 tokens
 * - Strict hard cap: maximum 60 requests per minute
 */
export class TokenBucketRateLimiter {
  private tokens: number;
  private maxTokens: number;
  private refillRatePerMs: number;
  private lastRefill: number;
  private requestTimestamps: number[] = [];
  private maxPerMinute: number;

  constructor(options?: {
    maxTokens?: number;
    refillIntervalMs?: number;
    maxPerMinute?: number;
  }) {
    this.maxTokens = options?.maxTokens ?? 3;
    const refillIntervalMs = options?.refillIntervalMs ?? 1500;
    this.refillRatePerMs = 1 / refillIntervalMs;
    this.tokens = this.maxTokens;
    this.lastRefill = Date.now();
    this.maxPerMinute = options?.maxPerMinute ?? 60;
  }

  private refill(): void {
    const now = Date.now();
    const elapsed = now - this.lastRefill;
    this.tokens = Math.min(
      this.maxTokens,
      this.tokens + elapsed * this.refillRatePerMs
    );
    this.lastRefill = now;

    // Prune requests older than 1 minute
    const oneMinuteAgo = now - 60000;
    this.requestTimestamps = this.requestTimestamps.filter(
      (ts) => ts > oneMinuteAgo
    );
  }

  public async acquire(): Promise<void> {
    while (true) {
      this.refill();

      // Check 1-minute window hard cap
      if (this.requestTimestamps.length >= this.maxPerMinute) {
        const oldestTimestamp = this.requestTimestamps[0];
        const waitMs = 60000 - (Date.now() - oldestTimestamp) + 50;
        if (waitMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, waitMs));
          continue;
        }
      }

      // Check token bucket
      if (this.tokens >= 1) {
        this.tokens -= 1;
        this.requestTimestamps.push(Date.now());
        return;
      }

      // Wait until at least 1 token is refilled
      const requiredMs = Math.ceil((1 - this.tokens) / this.refillRatePerMs);
      await new Promise((resolve) =>
        setTimeout(resolve, Math.max(requiredMs, 100))
      );
    }
  }
}

export interface FetchOptions {
  maxRetries?: number;
  timeoutMs?: number;
  rateLimiter?: TokenBucketRateLimiter;
}

export const defaultRateLimiter = new TokenBucketRateLimiter({
  maxTokens: 3,
  refillIntervalMs: 1500,
  maxPerMinute: 60,
});

export const RateLimiter = TokenBucketRateLimiter;

/**
 * Resilient HTTP client with rate-limiting, exponential backoff, and retry handling.
 */
export async function fetchWithRetry<T>(
  url: string,
  options?: FetchOptions
): Promise<T> {
  const maxRetries = options?.maxRetries ?? 3;
  const timeoutMs = options?.timeoutMs ?? 15000;
  const limiter = options?.rateLimiter ?? defaultRateLimiter;

  const userAgent = "KanonLight-Importer/1.0 (+https://kanon.app; dev-catalog)";

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    await limiter.acquire();

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": userAgent,
          Accept: "application/json",
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Handle 429 Rate Limiting
      if (response.status === 429) {
        const retryAfterHeader = response.headers.get("Retry-After");
        let waitMs = 3000;
        if (retryAfterHeader) {
          const parsed = parseInt(retryAfterHeader, 10);
          if (!isNaN(parsed)) {
            waitMs = parsed * 1000;
          }
        } else {
          waitMs = Math.min(
            1500 * Math.pow(2, attempt) + Math.random() * 1000,
            15000
          );
        }

        console.warn(
          `[Rate Limited] Received 429 on ${url}. Waiting ${waitMs}ms before retry ${attempt + 1}/${maxRetries}...`
        );
        if (attempt === maxRetries) {
          throw new Error(
            `Rate limit exceeded (429) after ${maxRetries} retries on ${url}`
          );
        }
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }

      // Handle 504 Gateway Timeouts specifically with dedicated progressive backoff
      if (response.status === 504) {
        const waitMs = Math.min(
          2000 * Math.pow(1.8, attempt) + Math.random() * 1500,
          20000
        );
        console.warn(
          `[Gateway Timeout 504] Received 504 on ${url} (upstream MAL timeout). Retrying in ${Math.round(waitMs)}ms (attempt ${attempt + 1}/${maxRetries})...`
        );
        if (attempt === maxRetries) {
          throw new Error(
            `Gateway timeout (504) on ${url} after ${maxRetries} retries`
          );
        }
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }

      // Handle other 5xx Server Errors (500, 502, 503)
      if (response.status >= 500 && response.status <= 599) {
        const waitMs = Math.min(
          1500 * Math.pow(2, attempt) + Math.random() * 500,
          12000
        );
        console.warn(
          `[Server Error] Received ${response.status} on ${url}. Retrying in ${Math.round(waitMs)}ms (attempt ${attempt + 1}/${maxRetries})...`
        );
        if (attempt === maxRetries) {
          throw new Error(
            `Server error ${response.status} on ${url} after ${maxRetries} retries`
          );
        }
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }

      if (!response.ok) {
        throw new Error(
          `HTTP ${response.status} (${response.statusText}) on ${url}`
        );
      }

      const json = (await response.json()) as T;
      return json;
    } catch (err: unknown) {
      clearTimeout(timeoutId);

      const isLastAttempt = attempt === maxRetries;
      const errorMsg = err instanceof Error ? err.message : String(err);

      if (isLastAttempt) {
        throw new Error(
          `Failed to fetch ${url} after ${maxRetries} attempts: ${errorMsg}`
        );
      }

      const backoffMs = Math.min(
        1500 * Math.pow(2, attempt) + Math.random() * 500,
        15000
      );
      console.warn(
        `[Fetch Attempt Failed] ${errorMsg} on ${url}. Retrying in ${Math.round(backoffMs)}ms (attempt ${attempt + 1}/${maxRetries})...`
      );
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }

  throw new Error(`Unreachable fetch state on ${url}`);
}
