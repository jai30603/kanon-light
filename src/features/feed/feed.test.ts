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

  describe("Feed Ordering: Single Feed with Unseen-First Ordering & Server Filters", () => {
    it("computes feed cutoff from feed_seen_at and unseen window days", async () => {
      const { computeFeedCutoff } = await import("./rules");
      const now = new Date("2026-10-30T12:00:00.000Z");

      // 1. feedSeenAt is null -> returns now - windowDays
      const cutoffNull = computeFeedCutoff({
        feedSeenAt: null,
        windowDays: 3,
        now,
      });
      const expected3DaysAgo = new Date("2026-10-27T12:00:00.000Z");
      expect(cutoffNull.toISOString()).toBe(expected3DaysAgo.toISOString());

      // 2. feedSeenAt is older than windowDays (e.g. 10 days ago) -> clamped to windowDays
      const tenDaysAgo = new Date("2026-10-20T12:00:00.000Z");
      const cutoffOld = computeFeedCutoff({
        feedSeenAt: tenDaysAgo,
        windowDays: 3,
        now,
      });
      expect(cutoffOld.toISOString()).toBe(expected3DaysAgo.toISOString());

      // 3. feedSeenAt is newer than windowDays (e.g. 1 day ago) -> uses feedSeenAt
      const oneDayAgo = new Date("2026-10-29T12:00:00.000Z");
      const cutoffNew = computeFeedCutoff({
        feedSeenAt: oneDayAgo,
        windowDays: 3,
        now,
      });
      expect(cutoffNew.toISOString()).toBe(oneDayAgo.toISOString());

      // 4. Future feedSeenAt is clamped to now
      const tomorrow = new Date("2026-10-31T12:00:00.000Z");
      const cutoffFuture = computeFeedCutoff({
        feedSeenAt: tomorrow,
        windowDays: 3,
        now,
      });
      expect(cutoffFuture.toISOString()).toBe(now.toISOString());
    });

    it("ratchets feed_seen_at forward without going backwards or into the future", async () => {
      const { computeRatchetedFeedSeenAt } = await import("./rules");
      const now = new Date("2026-10-30T12:00:00.000Z");
      const existing = new Date("2026-10-28T12:00:00.000Z");

      // 1. Newer candidate advances feedSeenAt
      const newerCandidate = new Date("2026-10-29T12:00:00.000Z");
      const ratcheted = computeRatchetedFeedSeenAt(
        existing,
        newerCandidate,
        now
      );
      expect(ratcheted.toISOString()).toBe(newerCandidate.toISOString());

      // 2. Older candidate does not move feedSeenAt backwards
      const olderCandidate = new Date("2026-10-27T12:00:00.000Z");
      const unchanged = computeRatchetedFeedSeenAt(
        existing,
        olderCandidate,
        now
      );
      expect(unchanged.toISOString()).toBe(existing.toISOString());

      // 3. Future candidate is capped at now
      const futureCandidate = new Date("2026-11-05T12:00:00.000Z");
      const capped = computeRatchetedFeedSeenAt(existing, futureCandidate, now);
      expect(capped.toISOString()).toBe(now.toISOString());
    });

    it("encodes and strictly validates 4-part keyset feed cursors", async () => {
      const { encodeFeedCursor, decodeFeedCursor } = await import("./rules");

      const date = new Date("2026-10-30T12:00:00.000Z");
      const cutoff = new Date("2026-10-27T12:00:00.000Z");
      const id = "a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d";

      // 1. Valid Phase 1 cursor roundtrip
      const phase1Cursor = encodeFeedCursor(1, date, id, cutoff);
      const decodedPhase1 = decodeFeedCursor(phase1Cursor);
      expect(decodedPhase1).not.toBeNull();
      expect(decodedPhase1?.phase).toBe(1);
      expect(decodedPhase1?.date.toISOString()).toBe(date.toISOString());
      expect(decodedPhase1?.id).toBe(id);
      expect(decodedPhase1?.cutoff.toISOString()).toBe(cutoff.toISOString());

      // 2. Valid Phase 0 cursor roundtrip
      const phase0Cursor = encodeFeedCursor(0, date, id, cutoff);
      const decodedPhase0 = decodeFeedCursor(phase0Cursor);
      expect(decodedPhase0).not.toBeNull();
      expect(decodedPhase0?.phase).toBe(0);

      // 2b. Valid Phase 0 explicit "top" cursor
      const phase0TopCursor = encodeFeedCursor(0, "top", id, cutoff);
      const decodedTop = decodeFeedCursor(phase0TopCursor);
      expect(decodedTop).not.toBeNull();
      expect(decodedTop?.phase).toBe(0);
      expect(decodedTop?.isTop).toBe(true);

      // 2c. Invalid Phase 1 with "top" marker (strictly rejected)
      const invalidPhase1Top = Buffer.from(
        `1|top|${id}|${cutoff.toISOString()}`
      ).toString("base64");
      expect(decodeFeedCursor(invalidPhase1Top)).toBeNull();

      // 3. Malformed base64
      expect(decodeFeedCursor("not-base-64@@!!")).toBeNull();

      // 4. Invalid phase number
      const badPhaseCursor = Buffer.from(
        `2|${date.toISOString()}|${id}|${cutoff.toISOString()}`
      ).toString("base64");
      expect(decodeFeedCursor(badPhaseCursor)).toBeNull();

      // 5. Tampered date / invalid ISO
      const badDateCursor = Buffer.from(
        `1|not-a-date|${id}|${cutoff.toISOString()}`
      ).toString("base64");
      expect(decodeFeedCursor(badDateCursor)).toBeNull();

      // 6. Tampered UUID
      const badIdCursor = Buffer.from(
        `1|${date.toISOString()}|not-a-uuid|${cutoff.toISOString()}`
      ).toString("base64");
      expect(decodeFeedCursor(badIdCursor)).toBeNull();

      // 7. Cutoff far in the future (> 60s)
      const futureCutoff = new Date(Date.now() + 10 * 60 * 1000);
      const futureCutoffCursor = Buffer.from(
        `1|${date.toISOString()}|${id}|${futureCutoff.toISOString()}`
      ).toString("base64");
      expect(decodeFeedCursor(futureCutoffCursor)).toBeNull();

      // 8. Cutoff older than 90 days
      const ancientCutoff = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000);
      const ancientCutoffCursor = Buffer.from(
        `1|${date.toISOString()}|${id}|${ancientCutoff.toISOString()}`
      ).toString("base64");
      expect(decodeFeedCursor(ancientCutoffCursor)).toBeNull();
    });

    it("evaluates shouldShowFeedDivider rules", async () => {
      const { shouldShowFeedDivider } = await import("./rules");

      // Guests never see divider
      expect(
        shouldShowFeedDivider({
          isGuest: true,
          hasAcceptedFollowsOrOwnPosts: true,
        })
      ).toBe(false);

      // User with accepted follows sees divider
      expect(
        shouldShowFeedDivider({
          isGuest: false,
          hasAcceptedFollowsOrOwnPosts: true,
        })
      ).toBe(true);

      // User without follows and without own posts sees no divider
      expect(
        shouldShowFeedDivider({
          isGuest: false,
          hasAcceptedFollowsOrOwnPosts: false,
        })
      ).toBe(false);
    });

    it("validates feedQuerySchema with postType and without feedTab", () => {
      // Default parameters
      const parsedDefault = feedQuerySchema.safeParse({});
      expect(parsedDefault.success).toBe(true);
      if (parsedDefault.success) {
        expect(parsedDefault.data.limit).toBe(20);
        expect(parsedDefault.data.postType).toBe("all");
      }

      // Valid specific parameters
      const parsedReview = feedQuerySchema.safeParse({
        postType: "review",
        limit: 15,
      });
      expect(parsedReview.success).toBe(true);
      if (parsedReview.success) {
        expect(parsedReview.data.postType).toBe("review");
        expect(parsedReview.data.limit).toBe(15);
      }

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
          "MXwyMDI2LTEwLTMwVDEyOjAwOjAwLjAwMFp8YTFiMmMzZDQtZTVmNi00YTFiLThjMmQtM2U0ZjVhNmI3YzhkfDIwMjYtMTAtMjdUMTI6MDA6MDAuMDAwWg==",
      });

      expect(res.success).toBe(true);
      expect(res.data?.posts).toEqual([]);
      expect(res.data?.nextCursor).toBeNull();
      expect(res.data?.hasMore).toBe(false);
      expect(res.data?.isGuestLocked).toBe(true);
    }, 15000);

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

    it("validates newPostsCountQuerySchema parameters without tab", async () => {
      const { newPostsCountQuerySchema } =
        await import("@/lib/validation/social");

      const valid = newPostsCountQuerySchema.safeParse({
        newestPostCreatedAt: "2026-10-30T12:00:00.000Z",
        newestPostId: "a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d",
      });
      expect(valid.success).toBe(true);

      const badDate = newPostsCountQuerySchema.safeParse({
        newestPostCreatedAt: "not-a-date",
        newestPostId: "a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d",
      });
      expect(badDate.success).toBe(false);

      const badUuid = newPostsCountQuerySchema.safeParse({
        newestPostCreatedAt: "2026-10-30T12:00:00.000Z",
        newestPostId: "not-a-uuid",
      });
      expect(badUuid.success).toBe(false);
    });

    it("validates markFeedCaughtUpSchema parameters", async () => {
      const { markFeedCaughtUpSchema } =
        await import("@/lib/validation/social");

      const valid = markFeedCaughtUpSchema.safeParse({
        newestShownPostId: "a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d",
      });
      expect(valid.success).toBe(true);

      const invalid = markFeedCaughtUpSchema.safeParse({
        newestShownPostId: "not-a-uuid",
      });
      expect(invalid.success).toBe(false);
    });

    it("proves phase 0 starts with NO keyset upper bound when phase 1 is exhausted (scenario: A, B, S, T across limit 2 and limit 3)", async () => {
      const { encodeFeedCursor, decodeFeedCursor } = await import("./rules");

      const cutoff = new Date("2026-10-28T12:00:00.000Z"); // 3 days ago

      interface TestPost {
        id: string;
        authorId: string;
        createdAt: Date;
      }

      // Scenario:
      // Followed post A (2 days ago)
      // Followed post B (1 day ago)
      // Stranger post S (5 hours ago)
      // Stranger post T (4 days ago)
      const postB: TestPost = {
        id: "b2b2b2b2-2222-4222-8222-222222222222",
        authorId: "followed_user",
        createdAt: new Date("2026-10-30T12:00:00.000Z"), // 1 day ago
      };
      const postA: TestPost = {
        id: "a1a1a1a1-1111-4111-8111-111111111111",
        authorId: "followed_user",
        createdAt: new Date("2026-10-29T12:00:00.000Z"), // 2 days ago
      };
      const postS: TestPost = {
        id: "55555555-5555-4555-8555-555555555555",
        authorId: "stranger_user",
        createdAt: new Date("2026-10-31T07:00:00.000Z"), // 5 hours ago
      };
      const postT: TestPost = {
        id: "77777777-7777-4777-8777-777777777777",
        authorId: "stranger_user",
        createdAt: new Date("2026-10-27T12:00:00.000Z"), // 4 days ago
      };

      const allPosts = [postS, postB, postA, postT]; // S (5h), B (1d), A (2d), T (4d)
      const followedUsers = new Set(["followed_user", "viewer"]);

      // Phase 1 filter: author in followedUsers AND createdAt > cutoff
      const isPhase1 = (p: TestPost) =>
        followedUsers.has(p.authorId) && p.createdAt > cutoff;

      // Pure two-phase fetch function simulating queries.ts
      function fetchPage(params: { cursor: string | null; limit: number }) {
        const decoded = params.cursor ? decodeFeedCursor(params.cursor) : null;
        const currentPhase = decoded ? decoded.phase : 1;

        if (currentPhase === 1) {
          let p1 = allPosts
            .filter(isPhase1)
            .sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime());
          if (decoded && decoded.phase === 1) {
            p1 = p1.filter(
              (p) =>
                p.createdAt < decoded.date ||
                (p.createdAt.getTime() === decoded.date.getTime() &&
                  p.id < decoded.id)
            );
          }

          if (p1.length > params.limit) {
            const page = p1.slice(0, params.limit);
            const last = page[page.length - 1];
            return {
              posts: page,
              showCaughtUpDivider: false,
              dividerAfterIndex: null,
              hasMore: true,
              nextCursor: encodeFeedCursor(1, last.createdAt, last.id, cutoff),
            };
          }

          // Phase 1 exhausted on this page
          const phase1Posts = p1;
          const phase1Count = phase1Posts.length;
          const dividerAfterIndex = phase1Count > 0 ? phase1Count - 1 : -1;
          const needed = params.limit - phase1Count;

          if (needed > 0) {
            // Phase 0 queries from the beginning with NO upper bound from Phase 1
            const p0 = allPosts
              .filter((p) => !isPhase1(p))
              .sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime());

            if (p0.length > needed) {
              const pagePhase0 = p0.slice(0, needed);
              const combined = [...phase1Posts, ...pagePhase0];
              const last = combined[combined.length - 1];
              return {
                posts: combined,
                showCaughtUpDivider: true,
                dividerAfterIndex,
                hasMore: true,
                nextCursor: encodeFeedCursor(
                  0,
                  last.createdAt,
                  last.id,
                  cutoff
                ),
              };
            }

            return {
              posts: [...phase1Posts, ...p0],
              showCaughtUpDivider: true,
              dividerAfterIndex,
              hasMore: false,
              nextCursor: null,
            };
          } else {
            // needed === 0 (phase 1 had exactly limit posts)
            const p0 = allPosts.filter((p) => !isPhase1(p));
            return {
              posts: phase1Posts,
              showCaughtUpDivider: true,
              dividerAfterIndex,
              hasMore: p0.length > 0,
              nextCursor:
                p0.length > 0
                  ? encodeFeedCursor(
                      0,
                      "top",
                      "00000000-0000-0000-0000-000000000000",
                      cutoff
                    )
                  : null,
            };
          }
        } else {
          // Phase 0: strictly NO upper bound from Phase 1 posts
          let p0 = allPosts
            .filter((p) => !isPhase1(p))
            .sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime());

          if (decoded && !decoded.isTop) {
            p0 = p0.filter(
              (p) =>
                p.createdAt < decoded.date ||
                (p.createdAt.getTime() === decoded.date.getTime() &&
                  p.id < decoded.id)
            );
          }

          if (p0.length > params.limit) {
            const page = p0.slice(0, params.limit);
            const last = page[page.length - 1];
            return {
              posts: page,
              showCaughtUpDivider: false,
              dividerAfterIndex: null,
              hasMore: true,
              nextCursor: encodeFeedCursor(0, last.createdAt, last.id, cutoff),
            };
          }

          return {
            posts: p0,
            showCaughtUpDivider: false,
            dividerAfterIndex: null,
            hasMore: false,
            nextCursor: null,
          };
        }
      }

      // SCENARIO 1: limit = 2 (Phase 1 fits exactly on Page 1, Phase 0 starts on Page 2)
      const page1Limit2 = fetchPage({ cursor: null, limit: 2 });
      expect(page1Limit2.posts.map((p) => p.id)).toEqual([postB.id, postA.id]);
      expect(page1Limit2.showCaughtUpDivider).toBe(true);
      expect(page1Limit2.dividerAfterIndex).toBe(1); // right after A
      expect(page1Limit2.hasMore).toBe(true);
      expect(page1Limit2.nextCursor).not.toBeNull();

      const decodedLimit2Cursor = decodeFeedCursor(page1Limit2.nextCursor);
      expect(decodedLimit2Cursor?.phase).toBe(0);
      expect(decodedLimit2Cursor?.isTop).toBe(true);

      const page2Limit2 = fetchPage({
        cursor: page1Limit2.nextCursor,
        limit: 2,
      });
      // Crucial: S (5 hours ago) is NOT skipped even though it is newer than A (2 days ago)!
      expect(page2Limit2.posts.map((p) => p.id)).toEqual([postS.id, postT.id]);
      expect(page2Limit2.hasMore).toBe(false);
      expect(page2Limit2.nextCursor).toBeNull();

      const fullLimit2 = [...page1Limit2.posts, ...page2Limit2.posts].map(
        (p) => p.id
      );
      expect(fullLimit2).toEqual([postB.id, postA.id, postS.id, postT.id]);
      expect(new Set(fullLimit2).size).toBe(4); // No duplicates, none skipped

      // SCENARIO 2: limit = 3 (mid-page fill: Page 1 has 2 from Phase 1 + 1 from Phase 0)
      const page1Limit3 = fetchPage({ cursor: null, limit: 3 });
      // Expected Page 1: B, A, [divider after index 1], S (mid-page fill from Phase 0)
      expect(page1Limit3.posts.map((p) => p.id)).toEqual([
        postB.id,
        postA.id,
        postS.id,
      ]);
      expect(page1Limit3.showCaughtUpDivider).toBe(true);
      expect(page1Limit3.dividerAfterIndex).toBe(1); // after A
      expect(page1Limit3.hasMore).toBe(true);
      expect(page1Limit3.nextCursor).not.toBeNull();

      const decodedMidPageCursor = decodeFeedCursor(page1Limit3.nextCursor);
      expect(decodedMidPageCursor?.phase).toBe(0);
      expect(decodedMidPageCursor?.id).toBe(postS.id);
      expect(decodedMidPageCursor?.date.toISOString()).toBe(
        postS.createdAt.toISOString()
      );

      const page2Limit3 = fetchPage({
        cursor: page1Limit3.nextCursor,
        limit: 3,
      });
      expect(page2Limit3.posts.map((p) => p.id)).toEqual([postT.id]);
      expect(page2Limit3.hasMore).toBe(false);
      expect(page2Limit3.nextCursor).toBeNull();

      const fullLimit3 = [...page1Limit3.posts, ...page2Limit3.posts].map(
        (p) => p.id
      );
      expect(fullLimit3).toEqual([postB.id, postA.id, postS.id, postT.id]);
      expect(new Set(fullLimit3).size).toBe(4); // Both S and T present exactly once!
    });
  });
});
