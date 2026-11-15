import { describe, it, expect, vi, beforeEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";
import { getBadgeStats } from "./queries";
import { evaluateBadgesForUser } from "./evaluate";

const { mockConfig } = vi.hoisted(() => ({
  mockConfig: {
    success: true,
    value: {
      enabled: true,
      disabledKeys: [] as string[],
      foundingCutoff: "2026-06-01T00:00:00.000Z" as string | null,
    },
  },
}));

let pgliteDb: ReturnType<typeof drizzle<typeof schema>>;

vi.mock("@/db", () => ({
  get db() {
    return pgliteDb;
  },
}));

vi.mock("server-only", () => ({}));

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
  });
});
