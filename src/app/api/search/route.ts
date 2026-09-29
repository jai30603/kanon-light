import { NextRequest, NextResponse } from "next/server";
import { searchTitles } from "@/features/catalog/search";
import { checkRateLimit } from "@/lib/rate-limit";
import type { MediaType } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q") ?? "";
    const typeParam = searchParams.get("type");
    const limitParam = searchParams.get("limit");

    const mediaType =
      typeParam === "anime" || typeParam === "manga" || typeParam === "manhwa"
        ? (typeParam as MediaType)
        : undefined;

    const limit = limitParam ? parseInt(limitParam, 10) : 10;

    // Per-IP Rate Limiting (60 requests / minute)
    const forwarded = request.headers.get("x-forwarded-for");
    const ip = forwarded ? forwarded.split(",")[0].trim() : "127.0.0.1";
    const rateLimitKey = `search:${ip}`;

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

    const results = await searchTitles(query, {
      type: mediaType,
      limit: isNaN(limit) ? 10 : limit,
    });

    // Sanitized output payload (never leak cover_source_url or internal DB columns)
    const payload = results.map((r) => ({
      id: r.id,
      slug: r.slug,
      type: r.type,
      title: r.title,
      year: r.year,
      genres: r.genres,
    }));

    return NextResponse.json(payload);
  } catch (error) {
    console.error("Search API Route Error:", error);
    return NextResponse.json(
      { error: "Failed to execute search query" },
      { status: 500 }
    );
  }
}
