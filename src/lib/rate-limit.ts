import { db } from "@/db";
import { rateLimits } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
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
 * PostgreSQL-backed rate limiter (no Redis dependency).
 * Tracks attempts by key with automatic expiration.
 */
export async function checkRateLimit({
  key,
  maxAttempts,
  windowMs,
}: RateLimitOptions): Promise<RateLimitResult> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowMs);

  try {
    // If DATABASE_URL is not set (e.g. during build or static generation), pass through
    if (!process.env.DATABASE_URL) {
      return { success: true, remaining: maxAttempts - 1, reset: expiresAt };
    }

    const existing = await db
      .select()
      .from(rateLimits)
      .where(eq(rateLimits.key, key))
      .limit(1);

    if (existing.length === 0) {
      // First attempt
      await db.insert(rateLimits).values({
        key,
        count: 1,
        lastRequest: now,
        expiresAt,
      });

      return {
        success: true,
        remaining: maxAttempts - 1,
        reset: expiresAt,
      };
    }

    const record = existing[0];

    // If window has expired, reset counter
    if (new Date(record.expiresAt).getTime() <= now.getTime()) {
      await db
        .update(rateLimits)
        .set({
          count: 1,
          lastRequest: now,
          expiresAt,
        })
        .where(eq(rateLimits.key, key));

      return {
        success: true,
        remaining: maxAttempts - 1,
        reset: expiresAt,
      };
    }

    // Still within active window
    if (record.count >= maxAttempts) {
      return {
        success: false,
        remaining: 0,
        reset: new Date(record.expiresAt),
      };
    }

    // Increment count
    await db
      .update(rateLimits)
      .set({
        count: sql`${rateLimits.count} + 1`,
        lastRequest: now,
      })
      .where(eq(rateLimits.key, key));

    return {
      success: true,
      remaining: maxAttempts - record.count - 1,
      reset: new Date(record.expiresAt),
    };
  } catch (error) {
    // Graceful fallback on database connection issues in local/dev mock environments
    logger.error("Rate limit check error", error);
    return { success: true, remaining: 1, reset: expiresAt };
  }
}
