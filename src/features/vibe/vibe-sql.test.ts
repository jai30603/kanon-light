import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  follow,
  insertProfile,
  insertTitle,
  runSql,
} from "@/features/platform/test-db";
import {
  buildActiveVibesQuery,
  buildMoodCountsQuery,
  buildVibeTitlesQuery,
} from "./sql";

let db: PGlite;
beforeEach(async () => {
  db = await createPlatformDb();
});

async function setVibe(
  userId: string,
  mood: string,
  opts: { titleId?: string; ago?: string; expired?: boolean } = {}
) {
  await db.query(
    `INSERT INTO vibes (user_id, mood, title_id, created_at, expires_at)
     VALUES ($1, $2, $3, now() - $4::interval, now() + $5::interval)`,
    [
      userId,
      mood,
      opts.titleId ?? null,
      opts.expired ? "8 hours" : (opts.ago ?? "0 seconds"),
      opts.expired ? "-2 hours" : "6 hours",
    ]
  );
}

describe("vibe SQL", () => {
  it("lists active vibes: own first, then followed, then others; hides expired, suspended, private and blocked", async () => {
    const viewer = await insertProfile(db, "viewer");
    const friend = await insertProfile(db, "friend");
    const stranger = await insertProfile(db, "stranger");
    const old = await insertProfile(db, "old");
    const sus = await insertProfile(db, "sus", { is_suspended: true });
    const priv = await insertProfile(db, "priv", { is_private: true });
    const privFriend = await insertProfile(db, "privfriend", {
      is_private: true,
    });
    const blocker = await insertProfile(db, "blocker");
    await follow(db, viewer, friend);
    await follow(db, viewer, privFriend);
    await db.query(
      `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`,
      [blocker, viewer]
    );

    await setVibe(stranger, "hyped");
    await setVibe(friend, "cozy", { ago: "1 hour" });
    await setVibe(viewer, "crying", { ago: "2 hours" });
    await setVibe(old, "hyped", { expired: true });
    await setVibe(sus, "hyped");
    await setVibe(priv, "hyped");
    await setVibe(privFriend, "cozy", { ago: "3 hours" });
    await setVibe(blocker, "hyped");

    const rows = await runSql<{ username: string }>(
      db,
      buildActiveVibesQuery({ viewerId: viewer, isDevMode: false, limit: 50 })
    );
    expect(rows.map((r) => r.username)).toEqual([
      "viewer",
      "friend",
      "privfriend",
      "stranger",
    ]);

    const guest = await runSql<{ username: string }>(
      db,
      buildActiveVibesQuery({ viewerId: null, isDevMode: false, limit: 50 })
    );
    expect(guest.map((r) => r.username).sort()).toEqual([
      "blocker",
      "friend",
      "stranger",
      "viewer",
    ]);
  });

  it("drops an unpublishable title from a vibe and filters by mood", async () => {
    const u = await insertProfile(db, "u");
    const w = await insertProfile(db, "w");
    const hidden = await insertTitle(db, "hidden", { is_publishable: false });
    await setVibe(u, "hyped", { titleId: hidden });
    await setVibe(w, "cozy");
    const rows = await runSql<{ username: string; title_id: string | null }>(
      db,
      buildActiveVibesQuery({
        viewerId: null,
        isDevMode: false,
        limit: 10,
        mood: "hyped",
      })
    );
    expect(rows).toEqual([
      expect.objectContaining({ username: "u", title_id: null }),
    ]);
  });

  it("counts vibes per title and per mood from public active profiles only", async () => {
    const a = await insertTitle(db, "a");
    const b = await insertTitle(db, "b");
    const u1 = await insertProfile(db, "u1");
    const u2 = await insertProfile(db, "u2");
    const u3 = await insertProfile(db, "u3");
    const priv = await insertProfile(db, "priv", { is_private: true });
    await setVibe(u1, "hyped", { titleId: a });
    await setVibe(u2, "hyped", { titleId: a });
    await setVibe(u3, "cozy", { titleId: b });
    await setVibe(priv, "cozy", { titleId: b });

    const titles = await runSql<{ slug: string; vibing: number }>(
      db,
      buildVibeTitlesQuery({ isDevMode: false, limit: 5 })
    );
    expect(titles.map((t) => [t.slug, t.vibing])).toEqual([
      ["a", 2],
      ["b", 1],
    ]);
    const moods = await runSql<{ mood: string; n: number }>(
      db,
      buildMoodCountsQuery()
    );
    expect(Object.fromEntries(moods.map((m) => [m.mood, m.n]))).toEqual({
      hyped: 2,
      cozy: 1,
    });
  });
});
