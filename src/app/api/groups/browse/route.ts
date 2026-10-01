import { NextRequest, NextResponse } from "next/server";
import { browsePublicGroups } from "@/features/groups/queries";
import { getCurrentUser } from "@/lib/auth/get-user";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("q") || undefined;
    const cursor = searchParams.get("cursor") || undefined;
    const limitParam = searchParams.get("limit");
    const limit = limitParam ? parseInt(limitParam, 10) : 12;

    const session = await getCurrentUser();
    const result = await browsePublicGroups({
      search,
      cursor,
      limit,
      viewerId: session?.user.id || null,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("GET /api/groups/browse error:", err);
    return NextResponse.json(
      { error: "Failed to browse groups" },
      { status: 500 }
    );
  }
}
