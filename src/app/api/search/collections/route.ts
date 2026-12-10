import { NextRequest, NextResponse } from "next/server";
import { getCollectionsDirectory } from "@/features/collections/queries";
import { getPlatformFeatures } from "@/features/platform/config";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/server-utils";
import { getCurrentUser } from "@/lib/auth/get-user";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * Collection search for the search dialog's Collections tab. Uses the
 * directory query, so only listable collections come back (public, owner
 * public and active, not hidden or unlisted, no block, at least one
 * publishable title). Returns [] while the `unifiedSearch` switch is off.
 */
export async function GET(request: NextRequest) {
  try {
    const features = await getPlatformFeatures();
    if (!features.unifiedSearch) return NextResponse.json([]);

    const query = (new URL(request.url).searchParams.get("q") ?? "")
      .trim()
      .slice(0, 100);

    const ip = await getClientIp();
    const rateLimit = await checkRateLimit({
      key: `search_collections:${ip}`,
      maxAttempts: 60,
      windowMs: 60 * 1000,
    });
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: "Too many search requests. Please slow down." },
        { status: 429 }
      );
    }

    if (query.length < 2) return NextResponse.json([]);

    const session = await getCurrentUser();
    const res = await getCollectionsDirectory({
      q: query,
      limit: 8,
      viewerId: session?.user.id ?? null,
    });

    return NextResponse.json(
      res.collections.map((c) => ({
        id: c.id,
        name: c.name,
        itemCount: c.itemCount,
        ownerUsername: c.owner.username,
      }))
    );
  } catch (error) {
    logger.error("Collection Search API Route Error", error);
    return NextResponse.json(
      { error: "Failed to search collections" },
      { status: 500 }
    );
  }
}
