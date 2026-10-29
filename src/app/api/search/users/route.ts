import { NextRequest, NextResponse } from "next/server";
import { searchUsers } from "@/features/profile/search";
import { canPerformUserSearch } from "@/features/profile/rules";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/server-utils";
import { getCurrentUser } from "@/lib/auth/get-user";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q") ?? "";
    const limitParam = searchParams.get("limit");
    const limit = limitParam ? parseInt(limitParam, 10) : 10;

    // Per-IP Rate Limiting (60 requests / minute) using shared getClientIp helper
    const ip = await getClientIp();
    const rateLimitKey = `search_users:${ip}`;

    const rateLimit = await checkRateLimit({
      key: rateLimitKey,
      maxAttempts: 60,
      windowMs: 60 * 1000, // 1 minute window
    });

    if (!rateLimit.success) {
      return NextResponse.json(
        { error: "Too many search requests. Please slow down." },
        {
          status: 429,
          headers: {
            "Retry-After": Math.ceil(
              (rateLimit.reset.getTime() - Date.now()) / 1000
            ).toString(),
          },
        }
      );
    }

    if (query.trim().length < 2) {
      return NextResponse.json([]);
    }

    const currentUser = await getCurrentUser();
    if (!currentUser || !canPerformUserSearch(currentUser.user.id)) {
      return NextResponse.json([]);
    }

    const results = await searchUsers(query, {
      limit: isNaN(limit) ? 10 : limit,
      excludeUserId: currentUser.user.id,
    });

    // Sanitized output payload (never leak email or sensitive columns)
    const payload = results.map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      bio: u.bio,
      avatarColor: u.avatarColor,
      isPrivate: u.isPrivate,
      followerCount: u.followerCount,
    }));

    return NextResponse.json(payload);
  } catch (error) {
    logger.error("User Search API Route Error", error);
    return NextResponse.json(
      { error: "Failed to execute user search query" },
      { status: 500 }
    );
  }
}
