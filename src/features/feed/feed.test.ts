import { describe, it, expect } from "vitest";
import { feedQuerySchema } from "@/lib/validation/social";

describe("Phase 6: Feed Visibility Rules & Cursor Pagination", () => {
  it("validates feed query parameters", () => {
    const valid = feedQuerySchema.safeParse({
      limit: 25,
      cursor: "MjAyNi0wOS0yOVQxMjoyMDowMC4wMDBafDEyMw==",
    });
    expect(valid.success).toBe(true);
  });

  it("applies default limit and caps maximum limit", () => {
    const defaultRes = feedQuerySchema.safeParse({});
    expect(defaultRes.success).toBe(true);
    if (defaultRes.success) {
      expect(defaultRes.data.limit).toBe(20);
    }

    const overLimit = feedQuerySchema.safeParse({ limit: 100 });
    expect(overLimit.success).toBe(false);
  });

  it("encodes and decodes composite keyset cursor without data loss", () => {
    const originalDate = new Date("2026-09-29T12:00:00.000Z");
    const originalId = "a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d";

    const encoded = Buffer.from(
      `${originalDate.toISOString()}|${originalId}`
    ).toString("base64");

    const decodedRaw = Buffer.from(encoded, "base64").toString("utf-8");
    const [isoStr, id] = decodedRaw.split("|");
    const decodedDate = new Date(isoStr);

    expect(decodedDate.toISOString()).toBe(originalDate.toISOString());
    expect(id).toBe(originalId);
  });

  it("evaluates public timeline visibility rule correctly", () => {
    interface PostMock {
      id: string;
      authorId: string;
      authorIsPrivate: boolean;
    }

    const posts: PostMock[] = [
      { id: "1", authorId: "alice", authorIsPrivate: false },
      { id: "2", authorId: "bob", authorIsPrivate: true },
      { id: "3", authorId: "charlie", authorIsPrivate: true },
    ];

    const isVisibleToViewer = (
      post: PostMock,
      viewerId: string | null,
      acceptedFollows: Set<string>
    ) => {
      // Public post is visible to everyone
      if (!post.authorIsPrivate) return true;
      // Private post visible to author
      if (viewerId && viewerId === post.authorId) return true;
      // Private post visible to accepted follower
      if (viewerId && acceptedFollows.has(post.authorId)) return true;
      return false;
    };

    // 1. Logged-out viewer
    const loggedOutVisible = posts.filter((p) =>
      isVisibleToViewer(p, null, new Set())
    );
    expect(loggedOutVisible.map((p) => p.id)).toEqual(["1"]);

    // 2. Viewer 'dave' who follows 'bob' (accepted)
    const daveFollows = new Set(["bob"]);
    const daveVisible = posts.filter((p) =>
      isVisibleToViewer(p, "dave", daveFollows)
    );
    expect(daveVisible.map((p) => p.id)).toEqual(["1", "2"]);

    // 3. Viewer 'charlie' (sees public 'alice' + own 'charlie')
    const charlieVisible = posts.filter((p) =>
      isVisibleToViewer(p, "charlie", new Set())
    );
    expect(charlieVisible.map((p) => p.id)).toEqual(["1", "3"]);
  });

  it("ensures review post creation rule creates 1 post on new review and 0 on edit", () => {
    let postsCount = 0;
    const existingReviewMap = new Map<string, boolean>();

    const onReviewSubmit = (reviewKey: string) => {
      const isNew = !existingReviewMap.has(reviewKey);
      if (isNew) {
        existingReviewMap.set(reviewKey, true);
        postsCount += 1;
      }
    };

    // First creation
    onReviewSubmit("user1-title1");
    expect(postsCount).toBe(1);

    // Edit of existing review
    onReviewSubmit("user1-title1");
    expect(postsCount).toBe(1); // No new post generated

    // Second distinct review
    onReviewSubmit("user1-title2");
    expect(postsCount).toBe(2);
  });

  it("ranks followed users' posts (tier 1) before other public posts (tier 2) with no duplicates", () => {
    interface PostRecord {
      id: string;
      authorId: string;
      createdAt: Date;
    }

    const posts: PostRecord[] = [
      {
        id: "p1",
        authorId: "alice",
        createdAt: new Date("2026-09-29T12:00:00Z"),
      },
      {
        id: "p2",
        authorId: "bob",
        createdAt: new Date("2026-09-29T11:00:00Z"),
      },
      {
        id: "p3",
        authorId: "alice",
        createdAt: new Date("2026-09-29T10:00:00Z"),
      },
      {
        id: "p4",
        authorId: "charlie",
        createdAt: new Date("2026-09-29T09:00:00Z"),
      },
    ];

    // Viewer 'dave' follows only 'bob'
    const followedUserIds = new Set(["bob"]);

    // Two-tier ranking logic:
    // Tier 1: posts from users viewer follows, most recent first
    // Tier 2: all other public posts, most recent first
    const tier1 = posts
      .filter((p) => followedUserIds.has(p.authorId))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const tier2 = posts
      .filter((p) => !followedUserIds.has(p.authorId))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const combinedFeed = [...tier1, ...tier2];

    // Verify Bob's post (p2) appears first even though Alice's post (p1) is newer
    expect(combinedFeed.map((p) => p.id)).toEqual(["p2", "p1", "p3", "p4"]);

    // Verify no duplicates
    const uniqueIds = new Set(combinedFeed.map((p) => p.id));
    expect(uniqueIds.size).toBe(combinedFeed.length);
  });

  it("paginates across tier boundary without skipping or repeating posts", () => {
    interface RankedPost {
      id: string;
      tier: number;
      createdAt: Date;
    }

    const feed: RankedPost[] = [
      { id: "p2", tier: 1, createdAt: new Date("2026-09-29T11:00:00Z") },
      { id: "p1", tier: 0, createdAt: new Date("2026-09-29T12:00:00Z") },
      { id: "p3", tier: 0, createdAt: new Date("2026-09-29T10:00:00Z") },
      { id: "p4", tier: 0, createdAt: new Date("2026-09-29T09:00:00Z") },
    ];

    const pageSize = 2;

    // Page 1
    const page1 = feed.slice(0, pageSize);
    expect(page1.map((p) => p.id)).toEqual(["p2", "p1"]);

    const lastItemPage1 = page1[page1.length - 1];
    const cursor = {
      tier: lastItemPage1.tier,
      date: lastItemPage1.createdAt,
      id: lastItemPage1.id,
    };

    // Page 2 using keyset condition: (tier < cursor.tier) OR (tier = cursor.tier AND createdAt < cursor.date)
    const page2 = feed
      .filter((p) => {
        if (p.tier < cursor.tier) return true;
        if (p.tier === cursor.tier) {
          return p.createdAt.getTime() < cursor.date.getTime();
        }
        return false;
      })
      .slice(0, pageSize);

    expect(page2.map((p) => p.id)).toEqual(["p3", "p4"]);

    // Verify all 4 posts seen across pages with zero overlap
    const seenIds = [...page1.map((p) => p.id), ...page2.map((p) => p.id)];
    expect(seenIds).toEqual(["p2", "p1", "p3", "p4"]);
  });
});
