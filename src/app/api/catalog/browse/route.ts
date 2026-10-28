import { NextRequest, NextResponse } from "next/server";
import { browseTitles } from "@/features/catalog/queries";
import type { MediaType } from "@/lib/types";
import { logger } from "@/lib/logger";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const q = searchParams.get("q") || undefined;
  const type = (searchParams.get("type") as MediaType) || undefined;
  const genre = searchParams.get("genre") || undefined;
  const sort =
    (searchParams.get("sort") as "popularity" | "latest" | "title") ||
    "popularity";
  const cursor = searchParams.get("cursor") || undefined;
  const limit = 25;

  try {
    const result = await browseTitles({
      q,
      type,
      genre,
      sort,
      cursor,
      limit,
    });

    return NextResponse.json(result);
  } catch (err) {
    logger.error("Browse API error", err);
    return NextResponse.json(
      { error: "Failed to browse catalog" },
      { status: 500 }
    );
  }
}
