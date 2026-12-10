import { db } from "@/db";
import { rateLimits } from "@/db/schema";
import { sql } from "drizzle-orm";
import { logger } from "@/lib/logger";

export interface RateLimitOptions {
  key: string;
  maxAttempts: number;
  windowMs: number;
}

export interface RateLimitResult {
  success: boolean;
  remaining: number;
  reset: Date;
}

/**
 * PostgreSQL-backed atomic rate limiter.
 * Tracks attempts atomically via INSERT ... ON CONFLICT DO UPDATE with window reset in SQL.
 * Fail-closed in production; permissive in development and test environments.
 */
export async function checkRateLimit({
  key,
  maxAttempts,
  windowMs,
}: RateLimitOptions): Promise<RateLimitResult> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowMs);
  // Raw sql fragments get ISO strings: drizzle's postgres-js driver turns off
  // date serialisation, so a Date object there fails at query time.
  const nowIso = now.toISOString();
  const expiresIso = expiresAt.toISOString();

  try {
    // If DATABASE_URL is not set:
    // In production, fail closed (deny request).
    // Outside production (dev/test), allow request so local work is uninterrupted.
    if (!process.env.DATABASE_URL) {
      if (process.env.NODE_ENV === "production") {
        logger.error(
          "Rate limit check denied: DATABASE_URL not set in production"
        );
        return {
          success: false,
          remaining: 0,
          reset: expiresAt,
        };
      }
      return { success: true, remaining: maxAttempts - 1, reset: expiresAt };
    }

    // Single atomic INSERT ... ON CONFLICT (key) DO UPDATE statement
    // Serializes concurrent requests on the row lock and eliminates race conditions
    const [row] = await db
      .insert(rateLimits)
      .values({
        key,
        count: 1,
        lastRequest: now,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`CASE WHEN ${rateLimits.expiresAt} <= ${nowIso}::timestamptz THEN 1 ELSE ${rateLimits.count} + 1 END`,
          lastRequest: now,
          expiresAt: sql`CASE WHEN ${rateLimits.expiresAt} <= ${nowIso}::timestamptz THEN ${expiresIso}::timestamptz ELSE ${rateLimits.expiresAt} END`,
        },
      })
      .returning({
        count: rateLimits.count,
        expiresAt: rateLimits.expiresAt,
      });

    const currentCount = row?.count ?? 1;
    const currentReset = row?.expiresAt ? new Date(row.expiresAt) : expiresAt;

    if (currentCount > maxAttempts) {
      return {
        success: false,
        remaining: 0,
        reset: currentReset,
      };
    }

    return {
      success: true,
      remaining: Math.max(0, maxAttempts - currentCount),
      reset: currentReset,
    };
  } catch (error) {
    logger.error("Rate limit check error", error);
    // Fail-closed in production; permissive outside production
    if (process.env.NODE_ENV === "production") {
      return {
        success: false,
        remaining: 0,
        reset: expiresAt,
      };
    }
    return { success: true, remaining: 1, reset: expiresAt };
  }
}
