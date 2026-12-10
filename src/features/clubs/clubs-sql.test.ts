import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertProfile,
  insertTitle,
  runSql,
} from "@/features/platform/test-db";
import {
  buildClubBySlugQuery,
  buildClubPostsQuery,
  buildClubRepliesQuery,
  buildClubReplyLinksQuery,
  buildClubReplyNotificationQuery,
  buildClubStaffQuery,
  buildClubsQuery,
  buildRecountClubQuery,
  buildRecountRepliesQuery,
} from "./sql";
import { canDeleteClubContent, nextFreeSlug, slugifyClubName } from "./rules";

let db: PGlite;
beforeEach(async () => {
  db = await createPlatformDb();
});

async function makeClub(
  slug: string,
  ownerId: string,
  extra: { hidden?: boolean; topic?: string } = {}
): Promise<string> {
  const r = await db.query<{ id: string }>(
    `INSERT INTO clubs (slug, name, owner_id, admin_hidden, topic_title_id) VALUES ($1, $1, $2, $3, $4) RETURNING id`,
    [slug, ownerId, extra.hidden ?? false, extra.topic ?? null]
  );
  const id = r.rows[0].id;
  await db.query(
    `INSERT INTO club_members (club_id, user_id, role) VALUES ($1, $2, 'owner')`,
    [id, ownerId]
  );
  await runSql(db, buildRecountClubQuery(id));
  return id;
}

async function join(clubId: string, userId: string, role = "member") {
  await db.query(
    `INSERT INTO club_members (club_id, user_id, role) VALUES ($1, $2, $3)`,
    [clubId, userId, role]
  );
  await runSql(db, buildRecountClubQuery(clubId));
}

async function post(
  clubId: string,
  userId: string,
  body: string,
  extra: { pinned?: boolean; ago?: string } = {}
): Promise<string> {
  const r = await db.query<{ id: string }>(
    `INSERT INTO club_posts (club_id, user_id, body, is_pinned, created_at)
     VALUES ($1, $2, $3, $4, now() - $5::interval) RETURNING id`,
    [clubId, userId, body, extra.pinned ?? false, extra.ago ?? "0 seconds"]
  );
  await runSql(db, buildRecountClubQuery(clubId));
  return r.rows[0].id;
}

describe("clubs SQL", () => {
  it("lists clubs by size, hides admin-hidden ones and returns the viewer's role", async () => {
    const owner = await insertProfile(db, "owner");
    const viewer = await insertProfile(db, "viewer");
    const other = await insertProfile(db, "other");
    const small = await makeClub("small-club", owner);
    const big = await makeClub("big-club", owner);
    await join(big, viewer);
    await join(big, other);
    await makeClub("hidden-club", owner, { hidden: true });

    const rows = await runSql<{
      slug: string;
      member_count: number;
      viewer_role: string | null;
    }>(db, buildClubsQuery({ viewerId: viewer, isDevMode: false, limit: 10 }));
    expect(rows.map((r) => [r.slug, r.member_count, r.viewer_role])).toEqual([
      ["big-club", 3, "member"],
      ["small-club", 1, null],
    ]);

    const mine = await runSql<{ id: string }>(
      db,
      buildClubsQuery({
        viewerId: viewer,
        isDevMode: false,
        limit: 10,
        mineOnly: true,
      })
    );
    expect(mine.map((r) => r.id)).toEqual([big]);

    const searched = await runSql<{ id: string }>(
      db,
      buildClubsQuery({
        viewerId: null,
        isDevMode: false,
        limit: 10,
        search: "small",
      })
    );
    expect(searched.map((r) => r.id)).toEqual([small]);
  });

  it("finds a hidden club only for admins and drops an unpublishable topic", async () => {
    const owner = await insertProfile(db, "owner");
    const hiddenTitle = await insertTitle(db, "secret", {
      is_publishable: false,
    });
    await makeClub("hidden-club", owner, { hidden: true, topic: hiddenTitle });
    const forUser = await runSql(
      db,
      buildClubBySlugQuery({
        slug: "hidden-club",
        viewerId: owner,
        isDevMode: false,
        includeHidden: false,
      })
    );
    expect(forUser).toHaveLength(0);
    const forAdmin = await runSql<{ title_id: string | null }>(
      db,
      buildClubBySlugQuery({
        slug: "hidden-club",
        viewerId: null,
        isDevMode: false,
        includeHidden: true,
      })
    );
    expect(forAdmin).toHaveLength(1);
    expect(forAdmin[0].title_id).toBeNull();
  });

  it("orders posts pinned first, hides suspended and blocked authors, and keeps counts right", async () => {
    const owner = await insertProfile(db, "owner");
    const viewer = await insertProfile(db, "viewer");
    const sus = await insertProfile(db, "sus");
    const blocked = await insertProfile(db, "blocked");
    const club = await makeClub("club", owner);
    await join(club, viewer);
    await join(club, sus);
    await join(club, blocked);
    await db.query(
      `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`,
      [viewer, blocked]
    );

    const older = await post(club, owner, "older", { ago: "2 hours" });
    const pinned = await post(club, owner, "pinned", {
      pinned: true,
      ago: "5 hours",
    });
    const newest = await post(club, viewer, "newest");
    await post(club, sus, "suspended");
    await post(club, blocked, "blocked");
    await db.query(`UPDATE profiles SET is_suspended = true WHERE id = $1`, [
      sus,
    ]);

    const rows = await runSql<{ id: string; author_role: string }>(
      db,
      buildClubPostsQuery({
        clubId: club,
        viewerId: viewer,
        isDevMode: false,
        limit: 20,
      })
    );
    expect(rows.map((r) => r.id)).toEqual([pinned, newest, older]);
    expect(rows[0].author_role).toBe("owner");

    const [counts] = await runSql<{ member_count: number; post_count: number }>(
      db,
      buildRecountClubQuery(club)
    );
    expect(counts).toEqual({ member_count: 4, post_count: 5 });

    const staff = await runSql<{ username: string; role: string }>(
      db,
      buildClubStaffQuery(club)
    );
    expect(staff.map((s) => s.username)).toEqual(["owner"]);
  });

  it("counts replies and notifies the author once, never on self-replies or blocks", async () => {
    const author = await insertProfile(db, "author");
    const replier = await insertProfile(db, "replier");
    const blocker = await insertProfile(db, "blocker");
    const club = await makeClub("club", author);
    await join(club, replier);
    await join(club, blocker);
    await db.query(
      `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`,
      [author, blocker]
    );
    const postId = await post(club, author, "hello");

    for (const [who, body] of [
      [replier, "one"],
      [replier, "two"],
      [author, "self"],
      [blocker, "blocked"],
    ]) {
      await db.query(
        `INSERT INTO club_replies (post_id, user_id, body) VALUES ($1, $2, $3)`,
        [postId, who, body]
      );
      await runSql(db, buildRecountRepliesQuery(postId));
      await runSql(
        db,
        buildClubReplyNotificationQuery({ postId, actorId: who })
      );
    }

    const notes = await db.query<{ id: string; actor_id: string }>(
      `SELECT id, actor_id FROM notifications WHERE type = 'club_reply'`
    );
    expect(notes.rows.map((n) => n.actor_id)).toEqual([replier]);
    const [{ reply_count }] = (
      await db.query<{ reply_count: number }>(
        `SELECT reply_count FROM club_posts WHERE id = $1`,
        [postId]
      )
    ).rows;
    expect(reply_count).toBe(4);

    const links = await runSql<{ post_id: string; club_slug: string }>(
      db,
      buildClubReplyLinksQuery([notes.rows[0].id])
    );
    expect(links).toEqual([
      expect.objectContaining({ post_id: postId, club_slug: "club" }),
    ]);

    const visible = await runSql<{ body: string }>(
      db,
      buildClubRepliesQuery({ postId, viewerId: author, limit: 10 })
    );
    expect(visible.map((r) => r.body)).toEqual(["one", "two", "self"]);
  });
});

describe("club rules", () => {
  it("slugifies names and finds a free slug", () => {
    expect(slugifyClubName("  Frieren: Beyond Journey's End! ")).toBe(
      "frieren-beyond-journey-s-end"
    );
    expect(slugifyClubName("Pokémon Fans")).toBe("pokemon-fans");
    expect(slugifyClubName("!!")).toBeNull();
    expect(nextFreeSlug("club", new Set(["club", "club-2"]))).toBe("club-3");
    expect(nextFreeSlug("fresh", new Set())).toBe("fresh");
  });

  it("lets authors, club moderators and admins delete content", () => {
    const base = { viewerId: "v", authorId: "a", viewerIsAdmin: false };
    expect(canDeleteClubContent({ ...base, viewerRole: "member" })).toBe(false);
    expect(canDeleteClubContent({ ...base, viewerRole: "moderator" })).toBe(
      true
    );
    expect(
      canDeleteClubContent({ ...base, viewerRole: null, authorId: "v" })
    ).toBe(true);
    expect(
      canDeleteClubContent({ ...base, viewerRole: null, viewerIsAdmin: true })
    ).toBe(true);
  });
});
