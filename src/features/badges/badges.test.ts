import { describe, it, expect, vi, beforeEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";
import { getBadgeStats, getUserBadges, getFeaturedBadges } from "./queries";
import { evaluateBadgesForUser } from "./evaluate";
import { setFeaturedBadgesAction } from "./actions";

const { mockConfig, authState } = vi.hoisted(() => ({
  mockConfig: {
    success: true,
    value: {
      enabled: true,
      disabledKeys: [] as string[],
      foundingCutoff: "2026-06-01T00:00:00.000Z" as string | null,
    },
  },
  authState: {
    currentUserId: "11111111-1111-4111-8111-111111111111" as string | null,
    isSuspended: false,
  },
}));

let pgliteDb: ReturnType<typeof drizzle<typeof schema>>;

vi.mock("@/db", () => ({
  get db() {
    return pgliteDb;
  },
}));

vi.mock("server-only", () => ({}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}));

vi.mock("@/lib/auth/active-user", () => ({
  requireActiveUser: vi.fn().mockImplementation(async () => {
    if (!authState.currentUserId) {
      return {
        ok: false,
        error: "Authentication required",
        code: "unauthenticated",
      };
    }
    if (authState.isSuspended) {
      return { ok: false, error: "Account suspended", code: "suspended" };
    }
    return {
      ok: true,
      user: {
        user: { id: authState.currentUserId, email: "user@test.com" },
        profile: {
          id: authState.currentUserId,
          username: "testuser",
          displayName: "Test User",
        },
      },
    };
  }),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi
    .fn()
    .mockResolvedValue({ success: true, remaining: 10, reset: new Date() }),
}));

vi.mock("@/features/admin/settings-query", () => ({
  getCachedBadgesConfigSetting: vi
    .fn()
    .mockImplementation(async () => mockConfig),
}));

describe("Badges Database Stats & Evaluator (PGlite)", () => {
  let pglite: PGlite;
  const USER_ID = "11111111-1111-4111-8111-111111111111";

  beforeEach(async () => {
    mockConfig.value = {
      enabled: true,
      disabledKeys: [],
      foundingCutoff: "2026-06-01T00:00:00.000Z",
    };

    pglite = new PGlite();
    pgliteDb = drizzle(pglite, { schema });

    await pglite.exec(`
      CREATE TABLE profiles (
        id uuid PRIMARY KEY,
        username text NOT NULL,
        display_name text,
        is_suspended boolean NOT NULL DEFAULT false,
        is_private boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE titles (
        id uuid PRIMARY KEY,
        slug text NOT NULL,
        type text NOT NULL,
        is_publishable boolean NOT NULL DEFAULT true
      );

      CREATE TABLE ratings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
        verdict smallint NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE reviews (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
        verdict smallint NOT NULL,
        body text NOT NULL,
        contains_spoilers boolean NOT NULL DEFAULT false,
        like_count integer NOT NULL DEFAULT 0,
        comment_count integer NOT NULL DEFAULT 0,
        comments_disabled boolean NOT NULL DEFAULT false,
        comments_admin_locked boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE collections (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        name text NOT NULL,
        description text,
        is_public boolean NOT NULL DEFAULT true,
        like_count integer NOT NULL DEFAULT 0,
        comment_count integer NOT NULL DEFAULT 0,
        comments_disabled boolean NOT NULL DEFAULT false,
        comments_admin_locked boolean NOT NULL DEFAULT false,
        directory_unlisted boolean NOT NULL DEFAULT false,
        admin_hidden_from_directory boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE collection_items (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        collection_id uuid NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
        position integer NOT NULL DEFAULT 0,
        added_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE news_items (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        slug text NOT NULL,
        title text NOT NULL,
        source_url text NOT NULL,
        status text NOT NULL DEFAULT 'approved',
        submitted_by uuid NULL REFERENCES profiles(id) ON DELETE SET NULL,
        published_at timestamptz NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE user_badges (
        user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        badge_key text NOT NULL,
        earned_at timestamptz NOT NULL,
        awarded_at timestamptz NOT NULL DEFAULT now(),
        rule_version smallint NOT NULL DEFAULT 1,
        featured_position smallint NULL CHECK (featured_position BETWEEN 1 AND 3),
        PRIMARY KEY (user_id, badge_key)
      );

      CREATE UNIQUE INDEX user_badges_featured_idx
        ON user_badges (user_id, featured_position)
        WHERE featured_position IS NOT NULL;

      CREATE INDEX user_badges_user_earned_idx
        ON user_badges (user_id, earned_at DESC);
    `);

    // Insert base user
    await pglite.query(
      `INSERT INTO profiles (id, username, display_name, created_at, is_suspended)
       VALUES ($1, 'testuser', 'Test User', '2026-01-01T00:00:00Z', false)`,
      [USER_ID]
    );
  });

  describe("getBadgeStats single-pass query", () => {
    it("returns null for non-existent user", async () => {
      const stats = await getBadgeStats("00000000-0000-0000-0000-000000000000");
      expect(stats).toBeNull();
    });

    it("returns initial zero stats for user with no activity", async () => {
      const stats = await getBadgeStats(USER_ID);
      expect(stats).not.toBeNull();
      expect(stats?.firstRatingAt).toBeNull();
      expect(stats?.qualifyingReviewCount).toBe(0);
      expect(stats?.review1At).toBeNull();
      expect(stats?.review10At).toBeNull();
      expect(stats?.approvedNewsCount).toBe(0);
      expect(stats?.news1At).toBeNull();
      expect(stats?.news5At).toBeNull();
      expect(stats?.publicCollection5At).toBeNull();
      expect(stats?.isSuspended).toBe(false);
    });

    it("detects 1st rating timestamp", async () => {
      const t1 = "22222222-2222-4222-8222-222222222221";
      const t2 = "22222222-2222-4222-8222-222222222222";
      await pglite.query(
        `INSERT INTO titles (id, slug, type) VALUES ($1, 't1', 'anime'), ($2, 't2', 'manga')`,
        [t1, t2]
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict, created_at) VALUES ($1, $2, 4, '2026-02-05T10:00:00Z')`,
        [USER_ID, t2]
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict, created_at) VALUES ($1, $2, 3, '2026-02-01T10:00:00Z')`,
        [USER_ID, t1]
      );

      const stats = await getBadgeStats(USER_ID);
      expect(stats?.firstRatingAt).toEqual(new Date("2026-02-01T10:00:00Z"));
    });

    it("enforces review 120 character length after trimming whitespace", async () => {
      const titleId = "33333333-3333-4333-8333-333333333331";
      await pglite.query(
        `INSERT INTO titles (id, slug, type) VALUES ($1, 't-rev', 'anime')`,
        [titleId]
      );

      // Exactly 119 chars -> not counted
      const body119 = "a".repeat(119);
      await pglite.query(
        `INSERT INTO reviews (user_id, title_id, verdict, body) VALUES ($1, $2, 3, $3)`,
        [USER_ID, titleId, body119]
      );

      let stats = await getBadgeStats(USER_ID);
      expect(stats?.qualifyingReviewCount).toBe(0);
      expect(stats?.review1At).toBeNull();

      // Whitespace padding to 125 chars but 119 non-whitespace -> not counted
      const padded119 = `   ${body119}   `;
      await pglite.query(`UPDATE reviews SET body = $1 WHERE user_id = $2`, [
        padded119,
        USER_ID,
      ]);

      stats = await getBadgeStats(USER_ID);
      expect(stats?.qualifyingReviewCount).toBe(0);

      // Exactly 120 chars -> counted!
      const body120 = "b".repeat(120);
      await pglite.query(
        `UPDATE reviews SET body = $1, created_at = '2026-02-10T12:00:00Z' WHERE user_id = $2`,
        [body120, USER_ID]
      );

      stats = await getBadgeStats(USER_ID);
      expect(stats?.qualifyingReviewCount).toBe(1);
      expect(stats?.review1At).toEqual(new Date("2026-02-10T12:00:00Z"));
      expect(stats?.review10At).toBeNull();
    });

    it("tracks 10th qualifying review timestamp", async () => {
      // Insert 12 titles and reviews
      for (let i = 1; i <= 12; i++) {
        const tid = `44444444-4444-4444-8444-${String(i).padStart(12, "0")}`;
        const day = String(i).padStart(2, "0");
        const body = `Review number ${i} which has plenty of characters to exceed the minimum threshold requirement of 120 trimmed characters easily without problem.`;
        await pglite.query(
          `INSERT INTO titles (id, slug, type) VALUES ($1, $2, 'anime')`,
          [tid, `slug-${i}`]
        );
        await pglite.query(
          `INSERT INTO reviews (user_id, title_id, verdict, body, created_at)
           VALUES ($1, $2, 4, $3, $4)`,
          [USER_ID, tid, body, `2026-03-${day}T10:00:00Z`]
        );
      }

      const stats = await getBadgeStats(USER_ID);
      expect(stats?.qualifyingReviewCount).toBe(12);
      expect(stats?.review1At).toEqual(new Date("2026-03-01T10:00:00Z"));
      expect(stats?.review10At).toEqual(new Date("2026-03-10T10:00:00Z"));
    });

    it("tracks approved user-submitted news items and excludes pending, rejected, and RSS news", async () => {
      // 1. RSS ingested news (submitted_by is null) -> NOT counted
      await pglite.query(
        `INSERT INTO news_items (slug, title, source_url, status, submitted_by, published_at)
         VALUES ('rss-1', 'RSS News', 'https://example.com/1', 'approved', NULL, '2026-01-02T00:00:00Z')`
      );

      // 2. User pending news -> NOT counted
      await pglite.query(
        `INSERT INTO news_items (slug, title, source_url, status, submitted_by, published_at)
         VALUES ('user-pending', 'Pending News', 'https://example.com/2', 'pending', $1, '2026-01-03T00:00:00Z')`,
        [USER_ID]
      );

      // 3. User rejected news -> NOT counted
      await pglite.query(
        `INSERT INTO news_items (slug, title, source_url, status, submitted_by, published_at)
         VALUES ('user-rejected', 'Rejected News', 'https://example.com/3', 'rejected', $1, '2026-01-04T00:00:00Z')`,
        [USER_ID]
      );

      let stats = await getBadgeStats(USER_ID);
      expect(stats?.approvedNewsCount).toBe(0);
      expect(stats?.news1At).toBeNull();
      expect(stats?.news5At).toBeNull();

      // 4. Insert 5 approved user news items
      for (let i = 1; i <= 5; i++) {
        const day = String(i + 10).padStart(2, "0");
        await pglite.query(
          `INSERT INTO news_items (slug, title, source_url, status, submitted_by, published_at)
           VALUES ($1, $2, $3, 'approved', $4, $5)`,
          [
            `user-app-${i}`,
            `Approved News ${i}`,
            `https://example.com/app/${i}`,
            USER_ID,
            `2026-01-${day}T12:00:00Z`,
          ]
        );
      }

      stats = await getBadgeStats(USER_ID);
      expect(stats?.approvedNewsCount).toBe(5);
      expect(stats?.news1At).toEqual(new Date("2026-01-11T12:00:00Z"));
      expect(stats?.news5At).toEqual(new Date("2026-01-15T12:00:00Z"));
    });

    it("evaluates public collections with >= 5 publishable titles", async () => {
      // Create 6 titles: 5 publishable, 1 unpublishable
      const titles = [
        { id: "55555555-5555-4555-8555-000000000001", pub: true },
        { id: "55555555-5555-4555-8555-000000000002", pub: true },
        { id: "55555555-5555-4555-8555-000000000003", pub: true },
        { id: "55555555-5555-4555-8555-000000000004", pub: true },
        { id: "55555555-5555-4555-8555-000000000005", pub: true },
        { id: "55555555-5555-4555-8555-000000000006", pub: false },
      ];
      for (const t of titles) {
        await pglite.query(
          `INSERT INTO titles (id, slug, type, is_publishable) VALUES ($1, $2, 'anime', $3)`,
          [t.id, `slug-${t.id}`, t.pub]
        );
      }

      // 1. Private collection with 10 titles -> NOT counted
      const privColId = "66666666-6666-4666-8666-000000000001";
      await pglite.query(
        `INSERT INTO collections (id, user_id, name, is_public) VALUES ($1, $2, 'Private Collection', false)`,
        [privColId, USER_ID]
      );
      for (let i = 0; i < 5; i++) {
        await pglite.query(
          `INSERT INTO collection_items (collection_id, title_id, position, added_at) VALUES ($1, $2, $3, '2026-02-01T00:00:00Z')`,
          [privColId, titles[i].id, i]
        );
      }

      let stats = await getBadgeStats(USER_ID);
      expect(stats?.publicCollection5At).toBeNull();

      // 2. Public collection with 4 publishable titles and 1 unpublishable title (total 5 items) -> NOT counted
      const pubColId = "66666666-6666-4666-8666-000000000002";
      await pglite.query(
        `INSERT INTO collections (id, user_id, name, is_public) VALUES ($1, $2, 'Public Mixed Collection', true)`,
        [pubColId, USER_ID]
      );
      // Add 4 published titles
      for (let i = 0; i < 4; i++) {
        await pglite.query(
          `INSERT INTO collection_items (collection_id, title_id, position, added_at) VALUES ($1, $2, $3, $4)`,
          [pubColId, titles[i].id, i, `2026-02-1${i}T00:00:00Z`]
        );
      }
      // Add 1 unpublished title
      await pglite.query(
        `INSERT INTO collection_items (collection_id, title_id, position, added_at) VALUES ($1, $2, 4, '2026-02-15T00:00:00Z')`,
        [pubColId, titles[5].id]
      );

      stats = await getBadgeStats(USER_ID);
      expect(stats?.publicCollection5At).toBeNull();

      // 3. Add 5th publishable title to the public collection -> counted!
      await pglite.query(
        `INSERT INTO collection_items (collection_id, title_id, position, added_at) VALUES ($1, $2, 5, '2026-02-20T14:00:00Z')`,
        [pubColId, titles[4].id]
      );

      stats = await getBadgeStats(USER_ID);
      expect(stats?.publicCollection5At).toEqual(
        new Date("2026-02-20T14:00:00Z")
      );
    });
  });

  describe("evaluateBadgesForUser", () => {
    it("returns newlyAwarded [] if badges are disabled in config", async () => {
      mockConfig.value.enabled = false;
      const res = await evaluateBadgesForUser(USER_ID);
      expect(res.newlyAwarded).toEqual([]);
    });

    it("returns newlyAwarded [] if user is suspended", async () => {
      await pglite.query(
        `UPDATE profiles SET is_suspended = true WHERE id = $1`,
        [USER_ID]
      );
      const res = await evaluateBadgesForUser(USER_ID);
      expect(res.newlyAwarded).toEqual([]);
    });

    it("awards qualifying badges, assigns slots 1..3, and is idempotent", async () => {
      // 1. Give user: 1 rating, 1 qualifying review, founding status (< 2026-06-01)
      const t1 = "77777777-7777-4777-8777-000000000001";
      await pglite.query(
        `INSERT INTO titles (id, slug, type) VALUES ($1, 't-all', 'anime')`,
        [t1]
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict, created_at) VALUES ($1, $2, 4, '2026-01-10T00:00:00Z')`,
        [USER_ID, t1]
      );
      await pglite.query(
        `INSERT INTO reviews (user_id, title_id, verdict, body, created_at)
         VALUES ($1, $2, 4, $3, '2026-01-12T00:00:00Z')`,
        [
          USER_ID,
          t1,
          "Great anime review with well over one hundred and twenty trimmed characters to ensure this meets the milestone badge requirement easily.",
        ]
      );

      // First run: should award 3 badges: founding_member (2026-01-01), first_verdict (2026-01-10), first_review (2026-01-12)
      const res1 = await evaluateBadgesForUser(USER_ID);
      expect(res1.newlyAwarded.sort()).toEqual(
        ["first_review", "first_verdict", "founding_member"].sort()
      );

      // Verify rows in user_badges and featured_position slots 1, 2, 3
      interface BadgeRow {
        badge_key: string;
        featured_position: number | null;
      }
      const rows = (
        await pglite.query<BadgeRow>(
          `SELECT * FROM user_badges WHERE user_id = $1 ORDER BY featured_position ASC`,
          [USER_ID]
        )
      ).rows;
      expect(rows).toHaveLength(3);
      expect(rows.map((r) => r.featured_position)).toEqual([1, 2, 3]);

      // Check slot assignment follows earnedAt order:
      // founding_member: 2026-01-01 -> slot 1
      // first_verdict: 2026-01-10 -> slot 2
      // first_review: 2026-01-12 -> slot 3
      expect(rows[0].badge_key).toBe("founding_member");
      expect(rows[0].featured_position).toBe(1);
      expect(rows[1].badge_key).toBe("first_verdict");
      expect(rows[1].featured_position).toBe(2);
      expect(rows[2].badge_key).toBe("first_review");
      expect(rows[2].featured_position).toBe(3);

      // Second run on same data: IDEMPOTENCY -> returns [] and rows count unchanged
      const res2 = await evaluateBadgesForUser(USER_ID);
      expect(res2.newlyAwarded).toEqual([]);
      const countAfter = (
        await pglite.query<{ c: number }>(
          `SELECT COUNT(*)::int as c FROM user_badges WHERE user_id = $1`,
          [USER_ID]
        )
      ).rows[0].c;
      expect(countAfter).toBe(3);
    });

    it("assigns featured_position = null to 4th and subsequent badges when all 3 slots are occupied", async () => {
      // Pre-fill user with 3 featured badges
      await pglite.query(
        `INSERT INTO user_badges (user_id, badge_key, earned_at, featured_position)
         VALUES ($1, 'first_verdict', '2026-01-01T00:00:00Z', 1),
                ($1, 'first_review', '2026-01-02T00:00:00Z', 2),
                ($1, 'founding_member', '2026-01-03T00:00:00Z', 3)`,
        [USER_ID]
      );

      // Add 1 approved news item -> qualifies for news_scout
      await pglite.query(
        `INSERT INTO news_items (slug, title, source_url, status, submitted_by, published_at)
         VALUES ('ns-1', 'News Title', 'https://example.com/ns', 'approved', $1, '2026-02-01T00:00:00Z')`,
        [USER_ID]
      );

      const res = await evaluateBadgesForUser(USER_ID);
      expect(res.newlyAwarded).toEqual(["news_scout"]);

      const badgeRow = (
        await pglite.query<{ featured_position: number | null }>(
          `SELECT * FROM user_badges WHERE user_id = $1 AND badge_key = 'news_scout'`,
          [USER_ID]
        )
      ).rows[0];
      expect(badgeRow.featured_position).toBeNull();
    });

    it("handles concurrency without crashing or corrupting featured slots", async () => {
      // Two simultaneous calls for a user qualifying for first_verdict
      const t1 = "88888888-8888-4888-8888-000000000001";
      await pglite.query(
        `INSERT INTO titles (id, slug, type) VALUES ($1, 't-conc', 'anime')`,
        [t1]
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict, created_at) VALUES ($1, $2, 4, '2026-01-10T00:00:00Z')`,
        [USER_ID, t1]
      );

      const [resA, resB] = await Promise.all([
        evaluateBadgesForUser(USER_ID),
        evaluateBadgesForUser(USER_ID),
      ]);

      // Together they should award without error
      const totalAwarded = new Set([
        ...resA.newlyAwarded,
        ...resB.newlyAwarded,
      ]);
      expect(totalAwarded.has("first_verdict")).toBe(true);

      interface BadgeKeyRow {
        badge_key: string;
      }
      const rows = (
        await pglite.query<BadgeKeyRow>(
          `SELECT * FROM user_badges WHERE user_id = $1`,
          [USER_ID]
        )
      ).rows;
      // No duplicate badges
      const keys = rows.map((r) => r.badge_key);
      expect(new Set(keys).size).toBe(keys.length);
    });

    it("ensures user data isolation: user A never sees or earns badges from user B's activity and B is unaffected by A", async () => {
      mockConfig.value.foundingCutoff = null; // isolate activity badges

      const USER_B_ID = "99999999-9999-4999-8999-999999999999";
      await pglite.query(
        `INSERT INTO profiles (id, username, display_name, created_at, is_suspended)
         VALUES ($1, 'userb', 'User B', '2026-07-01T00:00:00Z', false)`,
        [USER_B_ID]
      );

      // Seed 5 publishable titles
      const tIds: string[] = [];
      for (let i = 1; i <= 5; i++) {
        const tid = `99999999-0000-0000-0000-${String(i).padStart(12, "0")}`;
        tIds.push(tid);
        await pglite.query(
          `INSERT INTO titles (id, slug, type, is_publishable) VALUES ($1, $2, 'anime', true)`,
          [tid, `title-iso-${i}`]
        );
      }

      // Seed User B: 1 rating, 1 review (120+ chars), 1 approved news item, 1 public collection with 5 publishable titles
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict, created_at) VALUES ($1, $2, 4, '2026-02-01T10:00:00Z')`,
        [USER_B_ID, tIds[0]]
      );
      await pglite.query(
        `INSERT INTO reviews (user_id, title_id, verdict, body, created_at)
         VALUES ($1, $2, 4, $3, '2026-02-05T12:00:00Z')`,
        [
          USER_B_ID,
          tIds[0],
          "This is a comprehensive review for user B that easily exceeds the minimum threshold requirement of one hundred and twenty trimmed characters.",
        ]
      );
      await pglite.query(
        `INSERT INTO news_items (slug, title, source_url, status, submitted_by, published_at)
         VALUES ('iso-news-b', 'User B News', 'https://example.com/b', 'approved', $1, '2026-02-15T09:00:00Z')`,
        [USER_B_ID]
      );
      const bColId = "88888888-0000-0000-0000-000000000001";
      await pglite.query(
        `INSERT INTO collections (id, user_id, name, is_public) VALUES ($1, $2, 'User B Collection', true)`,
        [bColId, USER_B_ID]
      );
      for (let i = 0; i < 5; i++) {
        await pglite.query(
          `INSERT INTO collection_items (collection_id, title_id, position, added_at) VALUES ($1, $2, $3, $4)`,
          [bColId, tIds[i], i, `2026-02-10T1${i}:00:00Z`]
        );
      }

      // User A (USER_ID) has none: stats must be zero and evaluate must award nothing
      const statsA = await getBadgeStats(USER_ID);
      expect(statsA?.firstRatingAt).toBeNull();
      expect(statsA?.qualifyingReviewCount).toBe(0);
      expect(statsA?.review1At).toBeNull();
      expect(statsA?.approvedNewsCount).toBe(0);
      expect(statsA?.news1At).toBeNull();
      expect(statsA?.publicCollection5At).toBeNull();

      const resA = await evaluateBadgesForUser(USER_ID);
      expect(resA.newlyAwarded).toEqual([]);

      const userARows = (
        await pglite.query<{ c: number }>(
          `SELECT COUNT(*)::int as c FROM user_badges WHERE user_id = $1`,
          [USER_ID]
        )
      ).rows[0].c;
      expect(userARows).toBe(0);

      // User B stats must be intact and unaffected by A
      const statsB = await getBadgeStats(USER_B_ID);
      expect(statsB?.firstRatingAt).toEqual(new Date("2026-02-01T10:00:00Z"));
      expect(statsB?.qualifyingReviewCount).toBe(1);
      expect(statsB?.review1At).toEqual(new Date("2026-02-05T12:00:00Z"));
      expect(statsB?.approvedNewsCount).toBe(1);
      expect(statsB?.news1At).toEqual(new Date("2026-02-15T09:00:00Z"));
      expect(statsB?.publicCollection5At).toEqual(
        new Date("2026-02-10T14:00:00Z")
      );

      const resB = await evaluateBadgesForUser(USER_B_ID);
      expect(resB.newlyAwarded.sort()).toEqual(
        [
          "first_verdict",
          "first_review",
          "news_scout",
          "collection_starter",
        ].sort()
      );
      const userBRows = (
        await pglite.query<{ c: number }>(
          `SELECT COUNT(*)::int as c FROM user_badges WHERE user_id = $1`,
          [USER_B_ID]
        )
      ).rows[0].c;
      expect(userBRows).toBe(4);
    });

    it("never revokes founding_member row or changes earned_at when foundingCutoff is moved earlier or set to null", async () => {
      // User profile was created at '2026-01-01T00:00:00Z'
      mockConfig.value.foundingCutoff = "2026-06-01T00:00:00Z";

      // First evaluation: awards founding_member
      const res1 = await evaluateBadgesForUser(USER_ID);
      expect(res1.newlyAwarded).toContain("founding_member");

      interface EarnedRow {
        badge_key: string;
        earned_at: string | Date;
      }
      const initialRow = (
        await pglite.query<EarnedRow>(
          `SELECT badge_key, earned_at FROM user_badges WHERE user_id = $1 AND badge_key = 'founding_member'`,
          [USER_ID]
        )
      ).rows[0];
      expect(initialRow).toBeDefined();
      const initialEarnedAtMs = new Date(initialRow.earned_at).getTime();

      // Change config cutoff earlier than profile created_at ('2025-01-01' < '2026-01-01')
      mockConfig.value.foundingCutoff = "2025-01-01T00:00:00Z";

      // Second evaluation: returns [] newly awarded and NEVER deletes or modifies existing row
      const res2 = await evaluateBadgesForUser(USER_ID);
      expect(res2.newlyAwarded).toEqual([]);

      const afterCutoffMove = (
        await pglite.query<EarnedRow>(
          `SELECT badge_key, earned_at FROM user_badges WHERE user_id = $1 AND badge_key = 'founding_member'`,
          [USER_ID]
        )
      ).rows;
      expect(afterCutoffMove).toHaveLength(1);
      expect(new Date(afterCutoffMove[0].earned_at).getTime()).toBe(
        initialEarnedAtMs
      );

      // Set cutoff to null
      mockConfig.value.foundingCutoff = null;

      // Third evaluation: still returns [] and row remains intact
      const res3 = await evaluateBadgesForUser(USER_ID);
      expect(res3.newlyAwarded).toEqual([]);

      const afterNullCutoff = (
        await pglite.query<EarnedRow>(
          `SELECT badge_key, earned_at FROM user_badges WHERE user_id = $1 AND badge_key = 'founding_member'`,
          [USER_ID]
        )
      ).rows;
      expect(afterNullCutoff).toHaveLength(1);
      expect(new Date(afterNullCutoff[0].earned_at).getTime()).toBe(
        initialEarnedAtMs
      );
    });

    it("asserts user_badges.earned_at equals the seeded event timestamps and is not within a few seconds of now", async () => {
      // Profile created at '2026-01-01T00:00:00Z'
      mockConfig.value.foundingCutoff = "2026-06-01T00:00:00Z";

      const ratingDate = new Date("2026-02-01T10:00:00Z");
      const reviewDate = new Date("2026-02-05T12:00:00Z");
      const fifthItemDate = new Date("2026-02-10T15:00:00Z");
      const newsPublishedDate = new Date("2026-02-15T09:00:00Z");
      const profileCreatedDate = new Date("2026-01-01T00:00:00Z");

      const tIds: string[] = [];
      for (let i = 1; i <= 5; i++) {
        const tid = `77777777-1111-0000-0000-${String(i).padStart(12, "0")}`;
        tIds.push(tid);
        await pglite.query(
          `INSERT INTO titles (id, slug, type, is_publishable) VALUES ($1, $2, 'anime', true)`,
          [tid, `title-ts-${i}`]
        );
      }

      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict, created_at) VALUES ($1, $2, 4, $3)`,
        [USER_ID, tIds[0], ratingDate.toISOString()]
      );
      await pglite.query(
        `INSERT INTO reviews (user_id, title_id, verdict, body, created_at)
         VALUES ($1, $2, 4, $3, $4)`,
        [
          USER_ID,
          tIds[0],
          "Comprehensive review written with well over one hundred and twenty characters after trimming to satisfy the qualification requirement for first review badge.",
          reviewDate.toISOString(),
        ]
      );
      await pglite.query(
        `INSERT INTO news_items (slug, title, source_url, status, submitted_by, published_at)
         VALUES ('news-ts-1', 'News TS', 'https://example.com/ts', 'approved', $1, $2)`,
        [USER_ID, newsPublishedDate.toISOString()]
      );

      const colId = "77777777-2222-0000-0000-000000000001";
      await pglite.query(
        `INSERT INTO collections (id, user_id, name, is_public) VALUES ($1, $2, 'TS Col', true)`,
        [colId, USER_ID]
      );
      for (let i = 0; i < 4; i++) {
        await pglite.query(
          `INSERT INTO collection_items (collection_id, title_id, position, added_at) VALUES ($1, $2, $3, $4)`,
          [colId, tIds[i], i, `2026-02-10T1${i}:00:00Z`]
        );
      }
      await pglite.query(
        `INSERT INTO collection_items (collection_id, title_id, position, added_at) VALUES ($1, $2, 4, $3)`,
        [colId, tIds[4], fifthItemDate.toISOString()]
      );

      const res = await evaluateBadgesForUser(USER_ID);
      expect(res.newlyAwarded).toHaveLength(5);

      interface BadgeRow {
        badge_key: string;
        earned_at: string | Date;
      }
      const rows = (
        await pglite.query<BadgeRow>(
          `SELECT badge_key, earned_at FROM user_badges WHERE user_id = $1`,
          [USER_ID]
        )
      ).rows;
      expect(rows).toHaveLength(5);

      const map = new Map<string, Date>();
      for (const r of rows) {
        map.set(r.badge_key, new Date(r.earned_at));
      }

      // Assert exact equality to seeded event timestamps
      expect(map.get("first_verdict")).toEqual(ratingDate);
      expect(map.get("first_review")).toEqual(reviewDate);
      expect(map.get("collection_starter")).toEqual(fifthItemDate);
      expect(map.get("news_scout")).toEqual(newsPublishedDate);
      expect(map.get("founding_member")).toEqual(profileCreatedDate);

      // Assert none are within a few seconds of now()
      const nowMs = Date.now();
      for (const [, earnedAt] of map) {
        const diffMs = Math.abs(earnedAt.getTime() - nowMs);
        expect(diffMs).toBeGreaterThan(60_000);
      }
    });

    it("does not award collection_starter at evaluateBadgesForUser level for a private collection with 5 publishable titles", async () => {
      mockConfig.value.foundingCutoff = null; // isolate

      const tIds: string[] = [];
      for (let i = 1; i <= 5; i++) {
        const tid = `66666666-3333-0000-0000-${String(i).padStart(12, "0")}`;
        tIds.push(tid);
        await pglite.query(
          `INSERT INTO titles (id, slug, type, is_publishable) VALUES ($1, $2, 'anime', true)`,
          [tid, `title-priv-${i}`]
        );
      }

      const privColId = "66666666-4444-0000-0000-000000000001";
      await pglite.query(
        `INSERT INTO collections (id, user_id, name, is_public) VALUES ($1, $2, 'Private Only Collection', false)`,
        [privColId, USER_ID]
      );
      for (let i = 0; i < 5; i++) {
        await pglite.query(
          `INSERT INTO collection_items (collection_id, title_id, position, added_at) VALUES ($1, $2, $3, $4)`,
          [privColId, tIds[i], i, `2026-03-01T1${i}:00:00Z`]
        );
      }

      const res = await evaluateBadgesForUser(USER_ID);
      expect(res.newlyAwarded).not.toContain("collection_starter");

      const count = (
        await pglite.query<{ c: number }>(
          `SELECT COUNT(*)::int as c FROM user_badges WHERE user_id = $1 AND badge_key = 'collection_starter'`,
          [USER_ID]
        )
      ).rows[0].c;
      expect(count).toBe(0);
    });
  });

  describe("getUserBadges and getFeaturedBadges queries", () => {
    it("returns empty array if badges are disabled in config", async () => {
      mockConfig.value.enabled = false;
      await pglite.query(
        `INSERT INTO user_badges (user_id, badge_key, earned_at, featured_position)
         VALUES ($1, 'first_verdict', '2026-01-01T00:00:00Z', 1)`,
        [USER_ID]
      );
      const badges = await getUserBadges(USER_ID);
      expect(badges).toEqual([]);
      const featured = await getFeaturedBadges(USER_ID);
      expect(featured).toEqual([]);
    });

    it("joins definitions from code and never exposes awarded_at or rule_version", async () => {
      mockConfig.value.enabled = true;
      mockConfig.value.disabledKeys = [];
      await pglite.query(
        `INSERT INTO user_badges (user_id, badge_key, earned_at, rule_version, featured_position)
         VALUES ($1, 'first_verdict', '2026-01-01T00:00:00Z', 1, 1)`,
        [USER_ID]
      );

      const badges = await getUserBadges(USER_ID);
      expect(badges).toHaveLength(1);
      const b = badges[0];
      expect(b.key).toBe("first_verdict");
      expect(b.name).toBe("First Verdict");
      expect(b.icon).toBe("Star");
      expect(b.category).toBe("ratings");
      expect(b.featuredPosition).toBe(1);
      expect(
        (b as unknown as Record<string, unknown>).awarded_at
      ).toBeUndefined();
      expect(
        (b as unknown as Record<string, unknown>).rule_version
      ).toBeUndefined();
      expect(
        (b as unknown as Record<string, unknown>).awardedAt
      ).toBeUndefined();
      expect(
        (b as unknown as Record<string, unknown>).ruleVersion
      ).toBeUndefined();
    });

    it("hides already-earned badges when their key is disabled in config without deleting the DB row", async () => {
      mockConfig.value.enabled = true;
      mockConfig.value.disabledKeys = [];
      await pglite.query(
        `INSERT INTO user_badges (user_id, badge_key, earned_at, featured_position)
         VALUES ($1, 'first_verdict', '2026-01-01T00:00:00Z', 1),
                ($1, 'first_review', '2026-01-02T00:00:00Z', 2)`,
        [USER_ID]
      );

      // Disable 'first_verdict'
      mockConfig.value.disabledKeys = ["first_verdict"];

      const badges = await getUserBadges(USER_ID);
      expect(badges).toHaveLength(1);
      expect(badges[0].key).toBe("first_review");

      const featured = await getFeaturedBadges(USER_ID);
      expect(featured).toHaveLength(1);
      expect(featured[0].key).toBe("first_review");

      // Verify DB row was NOT deleted
      const dbRows = (
        await pglite.query<{ badge_key: string }>(
          `SELECT badge_key FROM user_badges WHERE user_id = $1 ORDER BY badge_key ASC`,
          [USER_ID]
        )
      ).rows;
      expect(dbRows.map((r) => r.badge_key)).toEqual([
        "first_review",
        "first_verdict",
      ]);
    });

    it("returns getFeaturedBadges ordered by featuredPosition ASC with max 3", async () => {
      mockConfig.value.enabled = true;
      mockConfig.value.disabledKeys = [];
      await pglite.query(
        `INSERT INTO user_badges (user_id, badge_key, earned_at, featured_position)
         VALUES ($1, 'first_review', '2026-01-02T00:00:00Z', 2),
                ($1, 'first_verdict', '2026-01-01T00:00:00Z', 1),
                ($1, 'founding_member', '2026-01-03T00:00:00Z', 3),
                ($1, 'news_scout', '2026-01-04T00:00:00Z', NULL)`,
        [USER_ID]
      );

      const featured = await getFeaturedBadges(USER_ID);
      expect(featured).toHaveLength(3);
      expect(featured.map((f) => f.key)).toEqual([
        "first_verdict",
        "first_review",
        "founding_member",
      ]);
      expect(featured.map((f) => f.featuredPosition)).toEqual([1, 2, 3]);
    });
  });

  describe("setFeaturedBadgesAction", () => {
    beforeEach(async () => {
      authState.currentUserId = USER_ID;
      authState.isSuspended = false;
      mockConfig.value.enabled = true;
      mockConfig.value.disabledKeys = [];

      // Seed 3 earned badges for USER_ID
      await pglite.query(
        `INSERT INTO user_badges (user_id, badge_key, earned_at, featured_position)
         VALUES ($1, 'first_verdict', '2026-01-01T00:00:00Z', 1),
                ($1, 'first_review', '2026-01-02T00:00:00Z', 2),
                ($1, 'founding_member', '2026-01-03T00:00:00Z', 3)`,
        [USER_ID]
      );
    });

    it("reorders and swaps featured positions cleanly inside transaction", async () => {
      // Swap order: founding_member -> pos 1, first_verdict -> pos 2, unfeature first_review
      const res = await setFeaturedBadgesAction({
        badgeKeys: ["founding_member", "first_verdict"],
      });
      expect(res.success).toBe(true);

      interface PosRow {
        badge_key: string;
        featured_position: number | null;
      }
      const rows = (
        await pglite.query<PosRow>(
          `SELECT badge_key, featured_position FROM user_badges WHERE user_id = $1 ORDER BY badge_key ASC`,
          [USER_ID]
        )
      ).rows;

      const posMap = new Map(
        rows.map((r) => [r.badge_key, r.featured_position])
      );
      expect(posMap.get("founding_member")).toBe(1);
      expect(posMap.get("first_verdict")).toBe(2);
      expect(posMap.get("first_review")).toBeNull();
    });

    it("rejects an unearned badge key", async () => {
      const res = await setFeaturedBadgesAction({
        badgeKeys: ["reviewer"], // not earned
      });
      expect(res.success).toBe(false);
      expect(res.error).toContain("has not been earned yet");
    });

    it("rejects a disabled badge key even if earned", async () => {
      mockConfig.value.disabledKeys = ["first_verdict"];
      const res = await setFeaturedBadgesAction({
        badgeKeys: ["first_verdict"],
      });
      expect(res.success).toBe(false);
      expect(res.error).toContain("is disabled and cannot be featured");
    });

    it("rejects duplicate badge keys", async () => {
      const res = await setFeaturedBadgesAction({
        badgeKeys: ["first_verdict", "first_verdict"],
      });
      expect(res.success).toBe(false);
      expect(res.error).toContain("Duplicate badge keys are not allowed");
    });

    it("rejects more than 3 badge keys", async () => {
      // Award 4th badge
      await pglite.query(
        `INSERT INTO user_badges (user_id, badge_key, earned_at)
         VALUES ($1, 'collection_starter', '2026-01-04T00:00:00Z')`,
        [USER_ID]
      );

      const res = await setFeaturedBadgesAction({
        badgeKeys: [
          "first_verdict",
          "first_review",
          "founding_member",
          "collection_starter",
        ],
      });
      expect(res.success).toBe(false);
      expect(res.error).toContain("at most 3 badges");
    });

    it("clears all featured positions when passing empty array", async () => {
      const res = await setFeaturedBadgesAction({
        badgeKeys: [],
      });
      expect(res.success).toBe(true);

      const rows = (
        await pglite.query<{ featured_position: number | null }>(
          `SELECT featured_position FROM user_badges WHERE user_id = $1`,
          [USER_ID]
        )
      ).rows;
      expect(rows.every((r) => r.featured_position === null)).toBe(true);
    });

    it("rejects unauthenticated caller", async () => {
      authState.currentUserId = null;
      const res = await setFeaturedBadgesAction({
        badgeKeys: ["first_verdict"],
      });
      expect(res.success).toBe(false);
      expect(res.error).toBe("Authentication required");
    });

    it("user A cannot set featured badges using user B's earned badges", async () => {
      const USER_B = "99999999-9999-4999-8999-999999999999";
      await pglite.query(
        `INSERT INTO profiles (id, username, display_name) VALUES ($1, 'userb', 'User B')`,
        [USER_B]
      );
      // User B earns 'reviewer'
      await pglite.query(
        `INSERT INTO user_badges (user_id, badge_key, earned_at)
         VALUES ($1, 'reviewer', '2026-01-01T00:00:00Z')`,
        [USER_B]
      );

      // Caller (USER_ID) has not earned 'reviewer', even though User B has
      const res = await setFeaturedBadgesAction({ badgeKeys: ["reviewer"] });
      expect(res.success).toBe(false);
      expect(res.error).toContain("has not been earned yet");
    });

    it("rate limiter blocks after rate limit exceeded", async () => {
      const { checkRateLimit } = await import("@/lib/rate-limit");
      vi.mocked(checkRateLimit).mockResolvedValueOnce({
        success: false,
        remaining: 0,
        reset: new Date(),
      });

      const res = await setFeaturedBadgesAction({
        badgeKeys: ["first_verdict"],
      });
      expect(res.success).toBe(false);
      expect(res.error).toContain("Too many requests");
    });

    it("never touches another user's featured positions", async () => {
      const OTHER_USER = "88888888-8888-4888-8888-888888888888";
      await pglite.query(
        `INSERT INTO profiles (id, username, display_name) VALUES ($1, 'other', 'Other')`,
        [OTHER_USER]
      );
      await pglite.query(
        `INSERT INTO user_badges (user_id, badge_key, earned_at, featured_position)
         VALUES ($1, 'first_verdict', '2026-01-01T00:00:00Z', 1)`,
        [OTHER_USER]
      );

      // Caller clears their badges
      await setFeaturedBadgesAction({ badgeKeys: [] });

      // Other user's badge position is strictly intact
      const otherRow = (
        await pglite.query<{ featured_position: number | null }>(
          `SELECT featured_position FROM user_badges WHERE user_id = $1`,
          [OTHER_USER]
        )
      ).rows[0];
      expect(otherRow.featured_position).toBe(1);
    });
  });
});
