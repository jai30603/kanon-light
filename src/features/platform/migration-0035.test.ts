import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertProfile,
  insertTitle,
  MIGRATION_0035,
} from "./test-db";

describe("migration 0035_platform_v2", () => {
  let db: PGlite;
  let alice: string;
  let bob: string;
  let title: string;

  beforeAll(async () => {
    db = await createPlatformDb();
    alice = await insertProfile(db, "alice");
    bob = await insertProfile(db, "bob");
    title = await insertTitle(db, "frieren");
  });

  it("is safe to run twice", async () => {
    await expect(db.exec(MIGRATION_0035)).resolves.toBeDefined();
  });

  it("adds no columns to profiles or titles (side tables instead)", async () => {
    const cols = await db.query<{ table_name: string; column_name: string }>(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_name IN ('profiles', 'titles')
         AND column_name IN ('onboarded_at', 'spoiler_shield', 'broadcast_day', 'equipped_frame')`
    );
    expect(cols.rows).toEqual([]);
  });

  it("enables RLS on every new table", async () => {
    const r = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `SELECT relname, relrowsecurity FROM pg_class WHERE relname = ANY($1)`,
      [
        [
          "profile_extras",
          "title_broadcasts",
          "episode_checkins",
          "episode_comments",
          "arena_polls",
          "arena_options",
          "arena_votes",
          "vibes",
          "clubs",
          "club_members",
          "club_posts",
          "club_replies",
          "tier_lists",
          "tier_list_items",
          "economy_ledger",
          "economy_balances",
          "user_inventory",
          "suspension_appeals",
          "moderation_audit_log",
        ],
      ]
    );
    expect(r.rows).toHaveLength(19);
    expect(r.rows.every((x) => x.relrowsecurity)).toBe(true);
  });

  it("never pays the same economy event twice", async () => {
    const insert = `INSERT INTO economy_ledger (user_id, currency, amount, reason, ref_key) VALUES ($1, 'coins', 5, 'rate_title', 't1')`;
    await db.query(insert, [alice]);
    await expect(db.query(insert, [alice])).rejects.toThrow();
  });

  it("rejects negative balances and zero ledger amounts", async () => {
    await expect(
      db.query(
        `INSERT INTO economy_balances (user_id, coins) VALUES ($1, -1)`,
        [alice]
      )
    ).rejects.toThrow();
    await expect(
      db.query(
        `INSERT INTO economy_ledger (user_id, currency, amount, reason, ref_key) VALUES ($1, 'exp', 0, 'x_y', 'z')`,
        [alice]
      )
    ).rejects.toThrow();
  });

  it("allows one vote per person per poll", async () => {
    const poll = await db.query<{ id: string }>(
      `INSERT INTO arena_polls (creator_id, kind, question, ends_at) VALUES ($1, 'text', 'Sub or dub?', now() + interval '1 day') RETURNING id`,
      [alice]
    );
    const opt = await db.query<{ id: string }>(
      `INSERT INTO arena_options (poll_id, position, label) VALUES ($1, 1, 'Sub'), ($1, 2, 'Dub') RETURNING id`,
      [poll.rows[0].id]
    );
    await db.query(
      `INSERT INTO arena_votes (poll_id, user_id, option_id) VALUES ($1, $2, $3)`,
      [poll.rows[0].id, bob, opt.rows[0].id]
    );
    await expect(
      db.query(
        `INSERT INTO arena_votes (poll_id, user_id, option_id) VALUES ($1, $2, $3)`,
        [poll.rows[0].id, bob, opt.rows[1].id]
      )
    ).rejects.toThrow();
  });

  it("rejects an arena option with neither a title nor a label", async () => {
    const poll = await db.query<{ id: string }>(
      `INSERT INTO arena_polls (creator_id, kind, question, ends_at) VALUES ($1, 'titles', 'Who wins?', now() + interval '1 day') RETURNING id`,
      [alice]
    );
    await expect(
      db.query(`INSERT INTO arena_options (poll_id, position) VALUES ($1, 1)`, [
        poll.rows[0].id,
      ])
    ).rejects.toThrow();
  });

  it("rejects unknown vibe moods and vibes that expire before they start", async () => {
    await expect(
      db.query(
        `INSERT INTO vibes (user_id, mood, expires_at) VALUES ($1, 'angry', now() + interval '1 hour')`,
        [alice]
      )
    ).rejects.toThrow();
    await expect(
      db.query(
        `INSERT INTO vibes (user_id, mood, expires_at) VALUES ($1, 'cozy', now() - interval '1 hour')`,
        [alice]
      )
    ).rejects.toThrow();
  });

  it("allows a club_reply notification only with a club post and an actor", async () => {
    const club = await db.query<{ id: string }>(
      `INSERT INTO clubs (slug, name, owner_id) VALUES ('frieren-fans', 'Frieren Fans', $1) RETURNING id`,
      [alice]
    );
    const post = await db.query<{ id: string }>(
      `INSERT INTO club_posts (club_id, user_id, body) VALUES ($1, $2, 'Episode 10 was perfect') RETURNING id`,
      [club.rows[0].id, alice]
    );
    await db.query(
      `INSERT INTO notifications (recipient_id, actor_id, type, club_post_id) VALUES ($1, $2, 'club_reply', $3)`,
      [alice, bob, post.rows[0].id]
    );
    await expect(
      db.query(
        `INSERT INTO notifications (recipient_id, actor_id, type) VALUES ($1, $2, 'club_reply')`,
        [alice, bob]
      )
    ).rejects.toThrow();
  });

  it("rejects bad club slugs and episode numbers", async () => {
    await expect(
      db.query(`INSERT INTO clubs (slug, name) VALUES ('Bad Slug!', 'Bad')`, [])
    ).rejects.toThrow();
    await expect(
      db.query(
        `INSERT INTO episode_checkins (user_id, title_id, episode) VALUES ($1, $2, 0)`,
        [alice, title]
      )
    ).rejects.toThrow();
  });

  it("keeps one appeal per suspension", async () => {
    const s = await db.query<{ id: string }>(
      `INSERT INTO user_suspensions (user_id, reason) VALUES ($1, 'spam spam') RETURNING id`,
      [bob]
    );
    const body = "I think this was a mistake, please review.";
    await db.query(
      `INSERT INTO suspension_appeals (suspension_id, user_id, body) VALUES ($1, $2, $3)`,
      [s.rows[0].id, bob, body]
    );
    await expect(
      db.query(
        `INSERT INTO suspension_appeals (suspension_id, user_id, body) VALUES ($1, $2, $3)`,
        [s.rows[0].id, bob, body]
      )
    ).rejects.toThrow();
  });
});
