import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { isPlatformFeatureOn } from "@/features/platform/config";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { buildRecordTitleViewQuery } from "@/features/catalog/views-sql";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/server-utils";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ titleId: z.string().uuid() });

/** Same answer for every outcome, so the endpoint tells a caller nothing. */
const done = () => new Response(null, { status: 204 });

/**
 * Counts one title page view for Trending. The title page sends this once
 * per browser per title per UTC day (the browser remembers it). Stores only
 * a per-title daily count: no user id, no IP address.
 *
 * Ignored while the `viewTrending` switch is off, for other sites (the
 * Origin must match), above 120 pings an hour per IP, and for unknown or
 * unpublishable titles. Fails soft before migration 0037 is applied.
 */
export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");
    if (!origin || new URL(origin).host !== request.nextUrl.host) {
      return done();
    }
    if (!(await isPlatformFeatureOn("viewTrending"))) return done();

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return done();

    const ip = await getClientIp();
    const limit = await checkRateLimit({
      key: `title_view:${ip}`,
      maxAttempts: 120,
      windowMs: 60 * 60 * 1000,
    });
    if (!limit.success) return done();

    await db.execute(
      buildRecordTitleViewQuery({
        titleId: parsed.data.titleId,
        isDevMode: isDevUnpublishedMode(),
      })
    );
  } catch (error) {
    logger.warn("api/views", "Title view ping failed", error);
  }
  return done();
}
