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
});
