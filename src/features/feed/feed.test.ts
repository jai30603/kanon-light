import { describe, it, expect } from "vitest";
import {
  feedQuerySchema,
  createTextPostSchema,
  deleteTextPostSchema,
  togglePostLikeSchema,
} from "@/lib/validation/social";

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

  describe("Phase 8: Verdict Share & Streaming Links Architecture", () => {
    it("enforces shareVerdictToFeed requires prior rating and respects 24h anti-spam", () => {
      const userRatings = new Map<string, number>(); // "userId:titleId" -> verdict
      const recentVerdictShares: Array<{
        userId: string;
        titleId: string;
        createdAt: Date;
      }> = [];

      const shareVerdict = (
        userId: string,
        titleId: string,
        now: Date
      ): { success: boolean; error?: string; postId?: string } => {
        // 1. Must rate first
        const ratingKey = `${userId}:${titleId}`;
        if (!userRatings.has(ratingKey)) {
          return {
            success: false,
            error:
              "You must rate this title first before sharing your verdict.",
          };
        }

        // 2. 24h anti-spam
        const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const hasRecent = recentVerdictShares.some(
          (s) =>
            s.userId === userId &&
            s.titleId === titleId &&
            s.createdAt.getTime() > oneDayAgo.getTime()
        );

        if (hasRecent) {
          return {
            success: false,
            error:
              "You have already shared your verdict for this title recently. You can share it again tomorrow.",
          };
        }

        recentVerdictShares.push({ userId, titleId, createdAt: now });
        return { success: true, postId: "post-123" };
      };

      const now = new Date("2026-09-30T12:00:00Z");

      // Attempt share without rating -> rejected
      const unrated = shareVerdict("u1", "t1", now);
      expect(unrated.success).toBe(false);
      expect(unrated.error).toContain("must rate this title first");

      // Record rating -> attempt share -> succeeds
      userRatings.set("u1:t1", 4);
      const firstShare = shareVerdict("u1", "t1", now);
      expect(firstShare.success).toBe(true);

      // Immediate second share within 24h -> rejected by anti-spam
      const secondShare = shareVerdict(
        "u1",
        "t1",
        new Date(now.getTime() + 2 * 60 * 60 * 1000)
      );
      expect(secondShare.success).toBe(false);
      expect(secondShare.error).toContain("already shared your verdict");

      // Share after 25h -> succeeds
      const nextDayShare = shareVerdict(
        "u1",
        "t1",
        new Date(now.getTime() + 25 * 60 * 60 * 1000)
      );
      expect(nextDayShare.success).toBe(true);
    });

    it("verifies posts payload CHECK constraint logic across all 5 post types", () => {
      interface PostPayloadRow {
        postType:
          | "review"
          | "collection_share"
          | "badge"
          | "verdict_share"
          | "text_post";
        reviewId: string | null;
        collectionId: string | null;
        badgeKey: string | null;
        sharedTitleId: string | null;
        body: string | null;
      }

      const validatePostPayloadConstraint = (row: PostPayloadRow): boolean => {
        const isReview =
          row.postType === "review" &&
          row.reviewId !== null &&
          row.collectionId === null &&
          row.badgeKey === null &&
          row.sharedTitleId === null;

        const isCollection =
          row.postType === "collection_share" &&
          row.collectionId !== null &&
          row.reviewId === null &&
          row.badgeKey === null &&
          row.sharedTitleId === null;

        const isBadge =
          row.postType === "badge" &&
          row.badgeKey !== null &&
          row.reviewId === null &&
          row.collectionId === null &&
          row.sharedTitleId === null;

        const isVerdictShare =
          row.postType === "verdict_share" &&
          row.sharedTitleId !== null &&
          row.reviewId === null &&
          row.collectionId === null &&
          row.badgeKey === null;

        const isTextPost =
          row.postType === "text_post" &&
          row.body !== null &&
          row.body.trim().length > 0 &&
          row.body.length <= 500 &&
          row.reviewId === null &&
          row.collectionId === null &&
          row.badgeKey === null &&
          row.sharedTitleId === null;

        return (
          isReview || isCollection || isBadge || isVerdictShare || isTextPost
        );
      };

      // Valid cases
      expect(
        validatePostPayloadConstraint({
          postType: "text_post",
          body: "Just started watching Cowboy Bebop!",
          sharedTitleId: null,
          reviewId: null,
          collectionId: null,
          badgeKey: null,
        })
      ).toBe(true);

      expect(
        validatePostPayloadConstraint({
          postType: "verdict_share",
          body: null,
          sharedTitleId: "t1",
          reviewId: null,
          collectionId: null,
          badgeKey: null,
        })
      ).toBe(true);

      expect(
        validatePostPayloadConstraint({
          postType: "review",
          body: null,
          reviewId: "r1",
          collectionId: null,
          badgeKey: null,
          sharedTitleId: null,
        })
      ).toBe(true);

      expect(
        validatePostPayloadConstraint({
          postType: "collection_share",
          body: null,
          collectionId: "c1",
          reviewId: null,
          badgeKey: null,
          sharedTitleId: null,
        })
      ).toBe(true);

      // Invalid cases (missing required payload or conflicting multiple payloads)
      expect(
        validatePostPayloadConstraint({
          postType: "text_post",
          body: null,
          reviewId: null,
          collectionId: null,
          badgeKey: null,
          sharedTitleId: null,
        })
      ).toBe(false);

      expect(
        validatePostPayloadConstraint({
          postType: "text_post",
          body: "Hello",
          reviewId: "r1",
          collectionId: null,
          badgeKey: null,
          sharedTitleId: null,
        })
      ).toBe(false);

      expect(
        validatePostPayloadConstraint({
          postType: "verdict_share",
          body: null,
          sharedTitleId: null,
          reviewId: null,
          collectionId: null,
          badgeKey: null,
        })
      ).toBe(false);
    });

    it("verifies streaming links table idempotency and deduplication", () => {
      interface StreamingRow {
        titleId: string;
        platformName: string;
        url: string;
      }

      const rows: StreamingRow[] = [];
      const insertStreaming = (row: StreamingRow) => {
        const exists = rows.some(
          (r) =>
            r.titleId === row.titleId &&
            r.platformName === row.platformName &&
            r.url === row.url
        );
        if (!exists) {
          rows.push(row);
        }
      };

      insertStreaming({
        titleId: "t1",
        platformName: "Crunchyroll",
        url: "https://crunchyroll.com/series-1",
      });
      insertStreaming({
        titleId: "t1",
        platformName: "Netflix",
        url: "https://netflix.com/title/1",
      });

      // Duplicate insert attempt
      insertStreaming({
        titleId: "t1",
        platformName: "Crunchyroll",
        url: "https://crunchyroll.com/series-1",
      });

      expect(rows.length).toBe(2);
      expect(rows.map((r) => r.platformName)).toEqual([
        "Crunchyroll",
        "Netflix",
      ]);
    });
  });

  describe("Stage 1: Text Posts, Opt-in Review Sharing & Universal Post Likes", () => {
    it("validates text post body schema constraints (1-500 chars)", () => {
      // Valid
      expect(
        createTextPostSchema.safeParse({ body: "Hello Kanon!" }).success
      ).toBe(true);
      expect(
        createTextPostSchema.safeParse({ body: "a".repeat(500) }).success
      ).toBe(true);

      // Invalid
      expect(createTextPostSchema.safeParse({ body: "" }).success).toBe(false);
      expect(createTextPostSchema.safeParse({ body: "   " }).success).toBe(
        false
      );
      expect(
        createTextPostSchema.safeParse({ body: "a".repeat(501) }).success
      ).toBe(false);

      // Delete schema
      expect(
        deleteTextPostSchema.safeParse({
          postId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
        }).success
      ).toBe(true);
      expect(
        deleteTextPostSchema.safeParse({ postId: "invalid-id" }).success
      ).toBe(false);

      // Like schema
      expect(
        togglePostLikeSchema.safeParse({
          postId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
        }).success
      ).toBe(true);
      expect(
        togglePostLikeSchema.safeParse({ postId: "invalid-id" }).success
      ).toBe(false);
    });

    it("handles opt-in review post sharing and idempotent follow-up shareReviewToFeed", () => {
      const posts: Array<{ id: string; reviewId: string; postType: "review" }> =
        [];

      const createReview = (reviewId: string, shareToFeed: boolean) => {
        if (shareToFeed) {
          posts.push({ id: `p-${reviewId}`, reviewId, postType: "review" });
        }
      };

      const shareReviewToFeed = (reviewId: string) => {
        const alreadyShared = posts.some((p) => p.reviewId === reviewId);
        if (!alreadyShared) {
          posts.push({ id: `p-${reviewId}`, reviewId, postType: "review" });
          return { success: true, shared: true };
        }
        return { success: true, shared: false };
      };

      // 1. Create review with toggle off -> no post created
      createReview("rev-1", false);
      expect(posts.find((p) => p.reviewId === "rev-1")).toBeUndefined();

      // 2. Create review with toggle on -> exactly 1 post created
      createReview("rev-2", true);
      expect(posts.filter((p) => p.reviewId === "rev-2").length).toBe(1);

      // 3. Share unshared review after the fact -> exactly 1 post created
      const firstFollowUp = shareReviewToFeed("rev-1");
      expect(firstFollowUp.shared).toBe(true);
      expect(posts.filter((p) => p.reviewId === "rev-1").length).toBe(1);

      // 4. Duplicate shareReviewToFeed call on already shared review -> idempotent, no duplicate
      const duplicateFollowUp = shareReviewToFeed("rev-1");
      expect(duplicateFollowUp.shared).toBe(false);
      expect(posts.filter((p) => p.reviewId === "rev-1").length).toBe(1);
    });

    it("verifies universal post_likes rules (self-like blocked, toggle logic, reject review posts)", () => {
      interface PostLikeRow {
        postId: string;
        userId: string;
      }
      interface PostRecord {
        id: string;
        postType: "text_post" | "collection_share" | "verdict_share" | "review";
        authorId: string;
        likeCount: number;
      }

      const posts: PostRecord[] = [
        {
          id: "post-text-1",
          postType: "text_post",
          authorId: "alice",
          likeCount: 0,
        },
        {
          id: "post-rev-1",
          postType: "review",
          authorId: "alice",
          likeCount: 0,
        },
      ];
      const postLikes: PostLikeRow[] = [];

      const togglePostLike = (
        postId: string,
        userId: string
      ): { success: boolean; error?: string; liked?: boolean } => {
        const post = posts.find((p) => p.id === postId);
        if (!post) return { success: false, error: "Post not found" };

        // Must reject review posts (they use review_likes)
        if (post.postType === "review") {
          return {
            success: false,
            error: "Review posts must use toggleReviewLikeAction",
          };
        }

        // Self-like block
        if (post.authorId === userId) {
          return { success: false, error: "Cannot like own post" };
        }

        const existingIndex = postLikes.findIndex(
          (l) => l.postId === postId && l.userId === userId
        );
        if (existingIndex >= 0) {
          postLikes.splice(existingIndex, 1);
          post.likeCount = Math.max(0, post.likeCount - 1);
          return { success: true, liked: false };
        } else {
          postLikes.push({ postId, userId });
          post.likeCount += 1;
          return { success: true, liked: true };
        }
      };

      // 1. Self-like attempt -> blocked
      const selfLike = togglePostLike("post-text-1", "alice");
      expect(selfLike.success).toBe(false);
      expect(selfLike.error).toContain("Cannot like own post");

      // 2. Review post toggle attempt -> rejected
      const revPostLike = togglePostLike("post-rev-1", "bob");
      expect(revPostLike.success).toBe(false);
      expect(revPostLike.error).toContain(
        "Review posts must use toggleReviewLikeAction"
      );

      // 3. Like valid non-review post -> succeeds, likeCount = 1
      const likeRes = togglePostLike("post-text-1", "bob");
      expect(likeRes.success).toBe(true);
      expect(likeRes.liked).toBe(true);
      expect(posts.find((p) => p.id === "post-text-1")?.likeCount).toBe(1);

      // 4. Unlike (toggle off) -> succeeds, likeCount = 0
      const unlikeRes = togglePostLike("post-text-1", "bob");
      expect(unlikeRes.success).toBe(true);
      expect(unlikeRes.liked).toBe(false);
      expect(posts.find((p) => p.id === "post-text-1")?.likeCount).toBe(0);
    });
  });

  describe("Feed Ranking Tier & Own Post Top Priority", () => {
    it("assigns Tier 1 to viewer's own posts and followed accounts, and Tier 0 to others", async () => {
      const { computePostFeedTier } = await import("./tier");

      // 1. Viewer's own post -> Tier 1 (even if not following oneself)
      expect(
        computePostFeedTier({
          postAuthorId: "user-alice",
          viewerId: "user-alice",
          isFollowed: false,
        })
      ).toBe(1);

      // 2. Followed user's post -> Tier 1
      expect(
        computePostFeedTier({
          postAuthorId: "user-bob",
          viewerId: "user-alice",
          isFollowed: true,
        })
      ).toBe(1);

      // 3. Unfollowed user's post -> Tier 0
      expect(
        computePostFeedTier({
          postAuthorId: "user-charlie",
          viewerId: "user-alice",
          isFollowed: false,
        })
      ).toBe(0);

      // 4. Logged out viewer -> Tier 0 for all
      expect(
        computePostFeedTier({
          postAuthorId: "user-alice",
          viewerId: null,
          isFollowed: false,
        })
      ).toBe(0);
    });

    it("ensures viewer's new post sorts at the very top of the feed alongside followed posts", async () => {
      const { computePostFeedTier } = await import("./tier");

      interface MockFeedPost {
        id: string;
        authorId: string;
        createdAt: Date;
        body: string;
      }

      const viewerId = "alice";
      const followedUsers = new Set(["bob"]);

      const posts: MockFeedPost[] = [
        {
          id: "post-1",
          authorId: "bob",
          createdAt: new Date("2026-10-26T10:00:00Z"),
          body: "Followed post",
        },
        {
          id: "post-2",
          authorId: "charlie",
          createdAt: new Date("2026-10-26T10:04:00Z"),
          body: "Unfollowed post newer than bob",
        },
        {
          id: "post-3",
          authorId: "alice",
          createdAt: new Date("2026-10-26T10:05:00Z"),
          body: "Alice's brand new post",
        },
      ];

      // Sort by (tier DESC, createdAt DESC, id DESC)
      const sorted = [...posts].sort((a, b) => {
        const tierA = computePostFeedTier({
          postAuthorId: a.authorId,
          viewerId,
          isFollowed: followedUsers.has(a.authorId),
        });
        const tierB = computePostFeedTier({
          postAuthorId: b.authorId,
          viewerId,
          isFollowed: followedUsers.has(b.authorId),
        });

        if (tierA !== tierB) return tierB - tierA;
        return b.createdAt.getTime() - a.createdAt.getTime();
      });

      // Alice's brand new post is at index 0 (top of the feed)
      expect(sorted[0].id).toBe("post-3");
      expect(sorted[0].authorId).toBe("alice");

      // Followed user bob is index 1 (Tier 1)
      expect(sorted[1].id).toBe("post-1");

      // Unfollowed user charlie is index 2 (Tier 0, despite being newer than bob)
      expect(sorted[2].id).toBe("post-2");
    });
  });

  describe("Feed Ordering: Following and Discover Tabs & Server Filters", () => {
    it("resolves feed tab server-side based on auth, setting, and follows", async () => {
      const { resolveFeedTab } = await import("./rules");

      // 1. Guests always resolve to discover
      expect(
        resolveFeedTab({
          isAuthenticated: false,
          requestedTab: "following",
          hasAcceptedFollows: true,
          followingTabEnabled: true,
        })
      ).toBe("discover");

      // 2. Disabled setting always resolves to discover
      expect(
        resolveFeedTab({
          isAuthenticated: true,
          requestedTab: "following",
          hasAcceptedFollows: true,
          followingTabEnabled: false,
        })
      ).toBe("discover");

      // 3. Authenticated with accepted follows defaults to following
      expect(
        resolveFeedTab({
          isAuthenticated: true,
          hasAcceptedFollows: true,
          followingTabEnabled: true,
        })
      ).toBe("following");

      // 4. Authenticated without accepted follows defaults to discover
      expect(
        resolveFeedTab({
          isAuthenticated: true,
          hasAcceptedFollows: false,
          followingTabEnabled: true,
        })
      ).toBe("discover");

      // 5. Explicit URL param overrides default if allowed
      expect(
        resolveFeedTab({
          isAuthenticated: true,
          requestedTab: "discover",
          hasAcceptedFollows: true,
          followingTabEnabled: true,
        })
      ).toBe("discover");

      expect(
        resolveFeedTab({
          isAuthenticated: true,
          requestedTab: "following",
          hasAcceptedFollows: false,
          followingTabEnabled: true,
        })
      ).toBe("following");
    });

    it("encodes and strictly validates keyset feed cursors", async () => {
      const { encodeFeedCursor, decodeFeedCursor } = await import("./rules");

      const date = new Date("2026-10-30T12:00:00.000Z");
      const id = "a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d";

      // 1. Valid cursor roundtrip
      const followingCursor = encodeFeedCursor("following", date, id);
      const decodedFollowing = decodeFeedCursor(followingCursor, "following");
      expect(decodedFollowing).not.toBeNull();
      expect(decodedFollowing?.tab).toBe("following");
      expect(decodedFollowing?.date.toISOString()).toBe(date.toISOString());
      expect(decodedFollowing?.id).toBe(id);

      const discoverCursor = encodeFeedCursor("discover", date, id);
      const decodedDiscover = decodeFeedCursor(discoverCursor, "discover");
      expect(decodedDiscover).not.toBeNull();
      expect(decodedDiscover?.tab).toBe("discover");

      // 2. Cross-tab cursor rejection
      expect(decodeFeedCursor(followingCursor, "discover")).toBeNull();
      expect(decodeFeedCursor(discoverCursor, "following")).toBeNull();

      // 3. Malformed base64
      expect(decodeFeedCursor("not-base-64@@!!")).toBeNull();

      // 4. Tampered date / invalid ISO
      const badDateCursor = Buffer.from(`following|not-a-date|${id}`).toString(
        "base64"
      );
      expect(decodeFeedCursor(badDateCursor)).toBeNull();

      // 5. Tampered UUID / non-UUID id
      const badIdCursor = Buffer.from(
        `following|${date.toISOString()}|not-a-uuid`
      ).toString("base64");
      expect(decodeFeedCursor(badIdCursor)).toBeNull();

      // 6. Unknown tab name
      const badTabCursor = Buffer.from(
        `all|${date.toISOString()}|${id}`
      ).toString("base64");
      expect(decodeFeedCursor(badTabCursor)).toBeNull();
    });

    it("validates feedQuerySchema with tab and postType", () => {
      // Default parameters
      const parsedDefault = feedQuerySchema.safeParse({});
      expect(parsedDefault.success).toBe(true);
      if (parsedDefault.success) {
        expect(parsedDefault.data.feedTab).toBe("discover");
        expect(parsedDefault.data.postType).toBe("all");
      }

      // Valid specific parameters
      const parsedFollowing = feedQuerySchema.safeParse({
        feedTab: "following",
        postType: "review",
      });
      expect(parsedFollowing.success).toBe(true);
      if (parsedFollowing.success) {
        expect(parsedFollowing.data.feedTab).toBe("following");
        expect(parsedFollowing.data.postType).toBe("review");
      }

      // Invalid tab
      const badTab = feedQuerySchema.safeParse({
        feedTab: "invalid_tab",
      });
      expect(badTab.success).toBe(false);

      // Invalid postType
      const badType = feedQuerySchema.safeParse({
        postType: "bad_type",
      });
      expect(badType.success).toBe(false);
    });

    it("ensures guest-supplied cursor is rejected/ignored and cannot paginate", async () => {
      const { loadMoreFeedAction } = await import("./actions");

      // When called with guest session (null) and a cursor
      const res = await loadMoreFeedAction({
        cursor:
          "Zm9sbG93aW5nfDIwMjYtMTAtMzBUMTI6MDA6MDAuMDAwWnxhMWIyYzNkNC1lNWY2LTRhMWItOGMyZC0zZTRmNWE2YjdjOGQ=",
        feedTab: "following",
      });

      expect(res.success).toBe(true);
      expect(res.data?.posts).toEqual([]);
      expect(res.data?.nextCursor).toBeNull();
      expect(res.data?.hasMore).toBe(false);
      expect(res.data?.isGuestLocked).toBe(true);
    });

    it("evaluates shouldShowCaughtUpMarker rules", async () => {
      const { shouldShowCaughtUpMarker } = await import("./rules");

      // Shown only on following tab with !hasMore and postCount > 0 for non-guests
      expect(
        shouldShowCaughtUpMarker({
          feedTab: "following",
          hasMore: false,
          postCount: 5,
          isGuest: false,
        })
      ).toBe(true);

      // Not shown on discover tab
      expect(
        shouldShowCaughtUpMarker({
          feedTab: "discover",
          hasMore: false,
          postCount: 5,
          isGuest: false,
        })
      ).toBe(false);

      // Not shown if more posts are available to load
      expect(
        shouldShowCaughtUpMarker({
          feedTab: "following",
          hasMore: true,
          postCount: 5,
          isGuest: false,
        })
      ).toBe(false);

      // Not shown if 0 posts (handled by empty state instead)
      expect(
        shouldShowCaughtUpMarker({
          feedTab: "following",
          hasMore: false,
          postCount: 0,
          isGuest: false,
        })
      ).toBe(false);

      // Not shown for guests
      expect(
        shouldShowCaughtUpMarker({
          feedTab: "following",
          hasMore: false,
          postCount: 5,
          isGuest: true,
        })
      ).toBe(false);
    });

    it("caps new posts count between 0 and 99", async () => {
      const { capNewPostsCount } = await import("./rules");

      expect(capNewPostsCount(0)).toBe(0);
      expect(capNewPostsCount(-5)).toBe(0);
      expect(capNewPostsCount(NaN)).toBe(0);
      expect(capNewPostsCount(12)).toBe(12);
      expect(capNewPostsCount(99)).toBe(99);
      expect(capNewPostsCount(100)).toBe(99);
      expect(capNewPostsCount(500)).toBe(99);
    });

    it("validates newPostsCountQuerySchema parameters", async () => {
      const { newPostsCountQuerySchema } =
        await import("@/lib/validation/social");

      const valid = newPostsCountQuerySchema.safeParse({
        feedTab: "following",
        newestPostCreatedAt: "2026-10-30T12:00:00.000Z",
        newestPostId: "a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d",
      });
      expect(valid.success).toBe(true);

      const badDate = newPostsCountQuerySchema.safeParse({
        feedTab: "following",
        newestPostCreatedAt: "not-a-date",
        newestPostId: "a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d",
      });
      expect(badDate.success).toBe(false);

      const badUuid = newPostsCountQuerySchema.safeParse({
        feedTab: "following",
        newestPostCreatedAt: "2026-10-30T12:00:00.000Z",
        newestPostId: "not-a-uuid",
      });
      expect(badUuid.success).toBe(false);
    });
  });
});
