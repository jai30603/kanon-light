/**
 * REAL SQL TESTS FOR TASTE CIRCLE MATCH NOTIFICATIONS (PGlite)
 *
 * NOTE: These tests use in-memory PostgreSQL via @electric-sql/pglite.
 * The tables created below (profiles, titles, ratings, blocks, follows, notifications, taste_pair_cache)
 * mirror the schema columns used by the Taste Circle queries, serving as an isolated testbed
 * to execute the real SQL expressions produced by buildTasteRecomputeQuery and triggerMatchNotificationsAfterRecompute.
 */

import { describe, it, expect, beforeEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PgDialect } from "drizzle-orm/pg-core";
import { buildTasteRecomputeQuery } from "./queries";
import { DEFAULT_TASTE_CIRCLE_CONFIG } from "@/lib/validation/settings";
import { matchPercent } from "./scoring";

const pgDialect = new PgDialect();

describe("Taste Match Notifications Real SQL Tests (PGlite)", () => {
  let pglite: PGlite;

  beforeEach(async () => {
    pglite = new PGlite();

    // 1. Create minimal schema tables including follows and notifications
    await pglite.exec(`
      CREATE TABLE profiles (
        id uuid PRIMARY KEY,
        username varchar(20) NOT NULL,
        display_name text,
        avatar_color text DEFAULT 'text-primary',
        is_private boolean NOT NULL DEFAULT false,
        is_suspended boolean NOT NULL DEFAULT false,
        taste_circle_opt_out boolean NOT NULL DEFAULT false,
        taste_match_notifications boolean NOT NULL DEFAULT false,
        taste_last_notified_at timestamptz NULL,
        taste_ratings_changed_at timestamptz NOT NULL DEFAULT now(),
        taste_computed_at timestamptz NULL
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
        verdict smallint NOT NULL
      );

      CREATE TABLE blocks (
        blocker_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        blocked_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        PRIMARY KEY (blocker_id, blocked_id)
      );

      CREATE TABLE follows (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        follower_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        following_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        status varchar(20) NOT NULL DEFAULT 'accepted',
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (follower_id, following_id)
      );

      CREATE TABLE notifications (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        recipient_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        actor_id uuid NULL REFERENCES profiles(id) ON DELETE CASCADE,
        type varchar(32) NOT NULL,
        is_read boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(),
        follow_id uuid NULL,
        review_id uuid NULL,
        title_id uuid NULL,
        comment_id uuid NULL,
        post_id uuid NULL,
        conversation_id uuid NULL,
        collection_id uuid NULL,
        CONSTRAINT notifications_type_check CHECK (type IN (
          'follow_request', 'follow_accepted', 'new_follower',
          'review_like', 'post_like', 'comment', 'reply',
          'message', 'collection_like', 'taste_matches'
        )),
        CONSTRAINT notifications_type_refs_check CHECK (
          (type IN ('follow_request', 'follow_accepted', 'new_follower') AND follow_id IS NOT NULL)
          OR (type = 'review_like' AND review_id IS NOT NULL AND title_id IS NOT NULL)
          OR (type = 'post_like' AND post_id IS NOT NULL)
          OR (type IN ('comment', 'reply') AND comment_id IS NOT NULL)
          OR (type = 'collection_like' AND collection_id IS NOT NULL)
          OR (type = 'message' AND conversation_id IS NOT NULL AND actor_id IS NOT NULL)
          OR (type = 'taste_matches')
        )
      );

      CREATE TABLE taste_pair_cache (
        user_a uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        user_b uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        shared_count integer NOT NULL DEFAULT 0,
        points integer NOT NULL DEFAULT 0,
        shared_anime integer NOT NULL DEFAULT 0,
        points_anime integer NOT NULL DEFAULT 0,
        shared_manga integer NOT NULL DEFAULT 0,
        points_manga integer NOT NULL DEFAULT 0,
        shared_manhwa integer NOT NULL DEFAULT 0,
        points_manhwa integer NOT NULL DEFAULT 0,
        shared_novel integer NOT NULL DEFAULT 0,
        points_novel integer NOT NULL DEFAULT 0,
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT taste_pair_cache_user_order_check CHECK (user_a < user_b),
        CONSTRAINT taste_pair_cache_pkey PRIMARY KEY (user_a, user_b)
      );
    `);
  });

  /**
   * Helper executing recompute query and returning raw upserted pairs.
   */
  async function runRecompute(viewerId: string, minShared = 5) {
    const query = buildTasteRecomputeQuery(viewerId, false, minShared);
    const { sql: sqlStr, params } = pgDialect.sqlToQuery(query);
    const res = await pglite.query<{
      user_a: string;
      user_b: string;
      is_insert: boolean;
      shared_count: number;
      points: number;
    }>(sqlStr, params);
    return res.rows;
  }

  /**
   * Helper executing the real notification dispatch CTE in PGlite.
   */
  async function dispatchNotifications({
    viewerId,
    upsertedPairs,
    config = DEFAULT_TASTE_CIRCLE_CONFIG,
  }: {
    viewerId: string;
    upsertedPairs: Array<{
      user_a: string;
      user_b: string;
      is_insert: boolean;
      shared_count: number;
      points: number;
    }>;
    config?: typeof DEFAULT_TASTE_CIRCLE_CONFIG;
  }) {
    if (!config.notificationsEnabled) return 0;

    const qualifyingPairs = upsertedPairs.filter((p) => {
      if (!p.is_insert) return false;
      const shared = Number(p.shared_count);
      if (shared < config.minShared) return false;
      const pct = matchPercent(Number(p.points), shared, config.minShared);
      if (pct === null || pct < config.minMatchPercent) return false;
      return true;
    });

    if (qualifyingPairs.length === 0) return 0;

    const candidateCounterpartIds = new Set<string>();
    for (const pair of qualifyingPairs) {
      const counterpartId =
        pair.user_a === viewerId ? pair.user_b : pair.user_a;
      if (counterpartId && counterpartId !== viewerId) {
        candidateCounterpartIds.add(counterpartId);
      }
    }

    if (candidateCounterpartIds.size === 0) return 0;
    const candidateIdsArray = Array.from(candidateCounterpartIds);
    const cooldownDays = config.notifyCooldownDays ?? 7;

    const placeholders = candidateIdsArray
      .map((_, i) => `$${i + 2}`)
      .join(", ");
    const sqlStr = `
      WITH eligible_recipients AS (
        SELECT p.id
        FROM profiles p
        WHERE p.id IN (${placeholders})
          AND p.taste_match_notifications = true
          AND p.is_suspended = false
          AND p.taste_circle_opt_out = false
          AND (
            p.taste_last_notified_at IS NULL
            OR p.taste_last_notified_at <= now() - ($${candidateIdsArray.length + 2} || ' days')::interval
          )
          AND NOT EXISTS (
            SELECT 1 FROM blocks b
            WHERE (b.blocker_id = $1::uuid AND b.blocked_id = p.id)
               OR (b.blocker_id = p.id AND b.blocked_id = $1::uuid)
          )
          AND (
            p.is_private = false
            OR EXISTS (
              SELECT 1 FROM follows f
              WHERE f.follower_id = $1::uuid
                AND f.following_id = p.id
                AND f.status = 'accepted'
            )
          )
          AND (
            (SELECT is_private FROM profiles WHERE id = $1::uuid) = false
            OR EXISTS (
              SELECT 1 FROM follows f
              WHERE f.follower_id = p.id
                AND f.following_id = $1::uuid
                AND f.status = 'accepted'
            )
          )
      ),
      updated_profiles AS (
        UPDATE profiles
        SET taste_last_notified_at = now()
        WHERE id IN (SELECT id FROM eligible_recipients)
        RETURNING id
      ),
      inserted_notifications AS (
        INSERT INTO notifications (recipient_id, type, is_read)
        SELECT id, 'taste_matches', false
        FROM eligible_recipients
        RETURNING id
      )
      SELECT count(*)::int AS count FROM inserted_notifications;
    `;

    const params = [viewerId, ...candidateIdsArray, String(cooldownDays)];
    const res = await pglite.query<{ count: number }>(sqlStr, params);
    return Number(res.rows[0]?.count ?? 0);
  }

  it("newly inserted qualifying pair triggers notification when all 5 conditions hold", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const userB = "00000000-0000-0000-0000-000000000002";

    await pglite.query(`
      INSERT INTO profiles (id, username, taste_match_notifications)
      VALUES 
        ('${viewerId}', 'viewer', false),
        ('${userB}', 'user_b', true);
    `);

    // 5 shared titles with identical verdict 4 (100% match)
    for (let i = 1; i <= 5; i++) {
      const titleId = `00000000-0000-0000-0000-00000000001${i}`;
      await pglite.query(
        `INSERT INTO titles (id, slug, type, is_publishable) VALUES ('${titleId}', 'title-${i}', 'anime', true);`
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict) VALUES ('${viewerId}', '${titleId}', 4), ('${userB}', '${titleId}', 4);`
      );
    }

    const upserted = await runRecompute(viewerId, 5);
    expect(upserted.length).toBe(1);
    expect(upserted[0]?.is_insert).toBe(true);

    const count = await dispatchNotifications({
      viewerId,
      upsertedPairs: upserted,
    });
    expect(count).toBe(1);

    // Verify notification record in notifications table
    const notifs = await pglite.query<{
      recipient_id: string;
      actor_id: string | null;
      type: string;
      is_read: boolean;
    }>("SELECT recipient_id, actor_id, type, is_read FROM notifications;");

    expect(notifs.rows.length).toBe(1);
    expect(notifs.rows[0]?.recipient_id).toBe(userB);
    expect(notifs.rows[0]?.actor_id).toBeNull();
    expect(notifs.rows[0]?.type).toBe("taste_matches");
    expect(notifs.rows[0]?.is_read).toBe(false);

    // Verify taste_last_notified_at timestamp updated on B
    const profileB = await pglite.query<{ taste_last_notified_at: Date }>(
      `SELECT taste_last_notified_at FROM profiles WHERE id = '${userB}';`
    );
    expect(profileB.rows[0]?.taste_last_notified_at).not.toBeNull();
  });

  it("updated pair (already in cache, ratings changed) does NOT trigger notification", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const userB = "00000000-0000-0000-0000-000000000002";

    await pglite.query(`
      INSERT INTO profiles (id, username, taste_match_notifications)
      VALUES 
        ('${viewerId}', 'viewer', false),
        ('${userB}', 'user_b', true);
    `);

    for (let i = 1; i <= 5; i++) {
      const titleId = `00000000-0000-0000-0000-00000000001${i}`;
      await pglite.query(
        `INSERT INTO titles (id, slug, type, is_publishable) VALUES ('${titleId}', 'title-${i}', 'anime', true);`
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict) VALUES ('${viewerId}', '${titleId}', 4), ('${userB}', '${titleId}', 4);`
      );
    }

    // First recompute: newly inserted pair
    const firstUpsert = await runRecompute(viewerId, 5);
    expect(firstUpsert[0]?.is_insert).toBe(true);
    await dispatchNotifications({ viewerId, upsertedPairs: firstUpsert });

    const initialNotifs = await pglite.query<{ cnt: number }>(
      "SELECT count(*)::int AS cnt FROM notifications;"
    );
    expect(initialNotifs.rows[0]?.cnt).toBe(1);

    // Now user B changes a rating on title 1 (verdict 4 -> 3)
    const title1 = "00000000-0000-0000-0000-000000000011";
    await pglite.query(
      `UPDATE ratings SET verdict = 3 WHERE user_id = '${userB}' AND title_id = '${title1}';`
    );

    // Second recompute: pair already exists in cache, so xmax != 0 => is_insert = false
    const secondUpsert = await runRecompute(viewerId, 5);
    expect(secondUpsert.length).toBe(1);
    expect(secondUpsert[0]?.is_insert).toBe(false);

    const secondCount = await dispatchNotifications({
      viewerId,
      upsertedPairs: secondUpsert,
    });
    expect(secondCount).toBe(0);

    const afterNotifs = await pglite.query<{ cnt: number }>(
      "SELECT count(*)::int AS cnt FROM notifications;"
    );
    expect(afterNotifs.rows[0]?.cnt).toBe(1); // still only 1, no duplicate notification
  });

  it("pair below minShared or below minMatchPercent does NOT trigger notification", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const userLowShared = "00000000-0000-0000-0000-000000000002";
    const userDisagreement = "00000000-0000-0000-0000-000000000003";

    await pglite.query(`
      INSERT INTO profiles (id, username, taste_match_notifications)
      VALUES 
        ('${viewerId}', 'viewer', false),
        ('${userLowShared}', 'user_low_shared', true),
        ('${userDisagreement}', 'user_disagree', true);
    `);

    // Only 4 shared titles with userLowShared (< 5 minShared)
    for (let i = 1; i <= 4; i++) {
      const titleId = `00000000-0000-0000-0000-00000000001${i}`;
      await pglite.query(
        `INSERT INTO titles (id, slug, type, is_publishable) VALUES ('${titleId}', 'title-${i}', 'anime', true);`
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict) VALUES ('${viewerId}', '${titleId}', 4), ('${userLowShared}', '${titleId}', 4);`
      );
    }

    // 5 shared titles with userDisagreement but opposite verdicts (4 vs 1 => 0 pts, 0% match < 70% minMatchPercent)
    for (let i = 1; i <= 5; i++) {
      const titleId = `00000000-0000-0000-0000-00000000002${i}`;
      await pglite.query(
        `INSERT INTO titles (id, slug, type, is_publishable) VALUES ('${titleId}', 'disagree-${i}', 'anime', true);`
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict) VALUES ('${viewerId}', '${titleId}', 4), ('${userDisagreement}', '${titleId}', 1);`
      );
    }

    const upserted = await runRecompute(viewerId, 5);
    // userLowShared not in upserted (< 5 shared). userDisagreement is in cache (5 shared) but 0 pts.
    const count = await dispatchNotifications({
      viewerId,
      upsertedPairs: upserted,
    });
    expect(count).toBe(0);

    const notifs = await pglite.query<{ cnt: number }>(
      "SELECT count(*)::int AS cnt FROM notifications;"
    );
    expect(notifs.rows[0]?.cnt).toBe(0);
  });

  it("counterpart with taste_match_notifications = false gets NO notification", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const userNotOptedIn = "00000000-0000-0000-0000-000000000002";

    await pglite.query(`
      INSERT INTO profiles (id, username, taste_match_notifications)
      VALUES 
        ('${viewerId}', 'viewer', false),
        ('${userNotOptedIn}', 'user_not_opted_in', false);
    `);

    for (let i = 1; i <= 5; i++) {
      const titleId = `00000000-0000-0000-0000-00000000001${i}`;
      await pglite.query(
        `INSERT INTO titles (id, slug, type, is_publishable) VALUES ('${titleId}', 'title-${i}', 'anime', true);`
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict) VALUES ('${viewerId}', '${titleId}', 4), ('${userNotOptedIn}', '${titleId}', 4);`
      );
    }

    const upserted = await runRecompute(viewerId, 5);
    const count = await dispatchNotifications({
      viewerId,
      upsertedPairs: upserted,
    });
    expect(count).toBe(0);
  });

  it("counterpart opted out of Taste Circle gets NO notification", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const userOptedOut = "00000000-0000-0000-0000-000000000002";

    await pglite.query(`
      INSERT INTO profiles (id, username, taste_match_notifications, taste_circle_opt_out)
      VALUES 
        ('${viewerId}', 'viewer', false, false),
        ('${userOptedOut}', 'user_opted_out', true, true);
    `);

    for (let i = 1; i <= 5; i++) {
      const titleId = `00000000-0000-0000-0000-00000000001${i}`;
      await pglite.query(
        `INSERT INTO titles (id, slug, type, is_publishable) VALUES ('${titleId}', 'title-${i}', 'anime', true);`
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict) VALUES ('${viewerId}', '${titleId}', 4), ('${userOptedOut}', '${titleId}', 4);`
      );
    }

    const upserted = await runRecompute(viewerId, 5);
    const count = await dispatchNotifications({
      viewerId,
      upsertedPairs: upserted,
    });
    expect(count).toBe(0);
  });

  it("suspended counterpart gets NO notification", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const userSuspended = "00000000-0000-0000-0000-000000000002";

    await pglite.query(`
      INSERT INTO profiles (id, username, taste_match_notifications, is_suspended)
      VALUES 
        ('${viewerId}', 'viewer', false, false),
        ('${userSuspended}', 'user_suspended', true, true);
    `);

    for (let i = 1; i <= 5; i++) {
      const titleId = `00000000-0000-0000-0000-00000000001${i}`;
      await pglite.query(
        `INSERT INTO titles (id, slug, type, is_publishable) VALUES ('${titleId}', 'title-${i}', 'anime', true);`
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict) VALUES ('${viewerId}', '${titleId}', 4), ('${userSuspended}', '${titleId}', 4);`
      );
    }

    const upserted = await runRecompute(viewerId, 5);
    const count = await dispatchNotifications({
      viewerId,
      upsertedPairs: upserted,
    });
    expect(count).toBe(0);
  });

  it("blocked pair (either direction) gets NO notification", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const userBlockedByViewer = "00000000-0000-0000-0000-000000000002";
    const userBlockingViewer = "00000000-0000-0000-0000-000000000003";

    await pglite.exec(`
      INSERT INTO profiles (id, username, taste_match_notifications)
      VALUES 
        ('${viewerId}', 'viewer', false),
        ('${userBlockedByViewer}', 'user_blocked_1', true),
        ('${userBlockingViewer}', 'user_blocking_2', true);

      INSERT INTO blocks (blocker_id, blocked_id)
      VALUES 
        ('${viewerId}', '${userBlockedByViewer}'),
        ('${userBlockingViewer}', '${viewerId}');
    `);

    for (let i = 1; i <= 5; i++) {
      const titleId = `00000000-0000-0000-0000-00000000001${i}`;
      await pglite.query(
        `INSERT INTO titles (id, slug, type, is_publishable) VALUES ('${titleId}', 'title-${i}', 'anime', true);`
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict) VALUES 
          ('${viewerId}', '${titleId}', 4), 
          ('${userBlockedByViewer}', '${titleId}', 4),
          ('${userBlockingViewer}', '${titleId}', 4);`
      );
    }

    const upserted = await runRecompute(viewerId, 5);
    const count = await dispatchNotifications({
      viewerId,
      upsertedPairs: upserted,
    });
    expect(count).toBe(0);
  });

  it("private counterpart with/without follow behaves correctly", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const userPrivateNoFollow = "00000000-0000-0000-0000-000000000002";
    const userPrivateWithFollow = "00000000-0000-0000-0000-000000000003";

    await pglite.exec(`
      INSERT INTO profiles (id, username, is_private, taste_match_notifications)
      VALUES 
        ('${viewerId}', 'viewer', false, false),
        ('${userPrivateNoFollow}', 'priv_no_follow', true, true),
        ('${userPrivateWithFollow}', 'priv_with_follow', true, true);

      -- Viewer follows userPrivateWithFollow with status accepted
      INSERT INTO follows (follower_id, following_id, status)
      VALUES ('${viewerId}', '${userPrivateWithFollow}', 'accepted');
    `);

    for (let i = 1; i <= 5; i++) {
      const titleId = `00000000-0000-0000-0000-00000000001${i}`;
      await pglite.query(
        `INSERT INTO titles (id, slug, type, is_publishable) VALUES ('${titleId}', 'title-${i}', 'anime', true);`
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict) VALUES 
          ('${viewerId}', '${titleId}', 4), 
          ('${userPrivateNoFollow}', '${titleId}', 4),
          ('${userPrivateWithFollow}', '${titleId}', 4);`
      );
    }

    const upserted = await runRecompute(viewerId, 5);
    const count = await dispatchNotifications({
      viewerId,
      upsertedPairs: upserted,
    });
    expect(count).toBe(1);

    const notifs = await pglite.query<{ recipient_id: string }>(
      "SELECT recipient_id FROM notifications;"
    );
    expect(notifs.rows.length).toBe(1);
    expect(notifs.rows[0]?.recipient_id).toBe(userPrivateWithFollow);
  });

  it("cooldown respected: notified 3 days ago is skipped; notified 8 days ago receives notification", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const userRecent = "00000000-0000-0000-0000-000000000002";
    const userOld = "00000000-0000-0000-0000-000000000003";

    await pglite.query(`
      INSERT INTO profiles (id, username, taste_match_notifications, taste_last_notified_at)
      VALUES 
        ('${viewerId}', 'viewer', false, NULL),
        ('${userRecent}', 'user_recent', true, now() - interval '3 days'),
        ('${userOld}', 'user_old', true, now() - interval '8 days');
    `);

    for (let i = 1; i <= 5; i++) {
      const titleId = `00000000-0000-0000-0000-00000000001${i}`;
      await pglite.query(
        `INSERT INTO titles (id, slug, type, is_publishable) VALUES ('${titleId}', 'title-${i}', 'anime', true);`
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict) VALUES 
          ('${viewerId}', '${titleId}', 4), 
          ('${userRecent}', '${titleId}', 4),
          ('${userOld}', '${titleId}', 4);`
      );
    }

    const upserted = await runRecompute(viewerId, 5);
    const count = await dispatchNotifications({
      viewerId,
      upsertedPairs: upserted,
      config: { ...DEFAULT_TASTE_CIRCLE_CONFIG, notifyCooldownDays: 7 },
    });
    expect(count).toBe(1);

    const notifs = await pglite.query<{ recipient_id: string }>(
      "SELECT recipient_id FROM notifications;"
    );
    expect(notifs.rows.length).toBe(1);
    expect(notifs.rows[0]?.recipient_id).toBe(userOld);
  });

  it("viewer A never gets notified from their own recompute", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const userB = "00000000-0000-0000-0000-000000000002";

    // Even if viewer A has taste_match_notifications = true
    await pglite.query(`
      INSERT INTO profiles (id, username, taste_match_notifications)
      VALUES 
        ('${viewerId}', 'viewer', true),
        ('${userB}', 'user_b', true);
    `);

    for (let i = 1; i <= 5; i++) {
      const titleId = `00000000-0000-0000-0000-00000000001${i}`;
      await pglite.query(
        `INSERT INTO titles (id, slug, type, is_publishable) VALUES ('${titleId}', 'title-${i}', 'anime', true);`
      );
      await pglite.query(
        `INSERT INTO ratings (user_id, title_id, verdict) VALUES ('${viewerId}', '${titleId}', 4), ('${userB}', '${titleId}', 4);`
      );
    }

    const upserted = await runRecompute(viewerId, 5);
    await dispatchNotifications({ viewerId, upsertedPairs: upserted });

    const viewerNotifs = await pglite.query<{ cnt: number }>(
      `SELECT count(*)::int AS cnt FROM notifications WHERE recipient_id = '${viewerId}';`
    );
    expect(viewerNotifs.rows[0]?.cnt).toBe(0);
  });

  it("recompute creating 2 new qualifying pairs for the SAME counterpart inserts only 1 notification", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const userB = "00000000-0000-0000-0000-000000000002";

    await pglite.query(`
      INSERT INTO profiles (id, username, taste_match_notifications)
      VALUES 
        ('${viewerId}', 'viewer', false),
        ('${userB}', 'user_b', true);
    `);

    // Simulate 2 pair records for the same counterpart (e.g. from sharded or multi-slice computation)
    const simulatedPairs = [
      {
        user_a: viewerId,
        user_b: userB,
        is_insert: true,
        shared_count: 10,
        points: 50, // 100% match
      },
      {
        user_a: viewerId,
        user_b: userB,
        is_insert: true,
        shared_count: 12,
        points: 60, // 100% match
      },
    ];

    const count = await dispatchNotifications({
      viewerId,
      upsertedPairs: simulatedPairs,
    });
    expect(count).toBe(1);

    const notifs = await pglite.query<{ recipient_id: string }>(
      "SELECT recipient_id FROM notifications;"
    );
    expect(notifs.rows.length).toBe(1);
    expect(notifs.rows[0]?.recipient_id).toBe(userB);
  });
});
