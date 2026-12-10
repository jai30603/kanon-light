import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertProfile,
  insertTitle,
  runSql,
} from "@/features/platform/test-db";
import {
  buildArenaChampionsQuery,
  buildArenaPollsQuery,
  buildLockOpenPollQuery,
  buildRecountPollQuery,
  buildUpsertVoteQuery,
} from "./sql";
import { mapArenaPollRow, type ArenaPollRow } from "./map";

let db: PGlite;
beforeEach(async () => {
  db = await createPlatformDb();
});

async function makePoll(
  creatorId: string,
  opts: {
    kind?: "titles" | "text";
    titleIds?: string[];
    labels?: string[];
    endsIn?: string;
    createdAgo?: string;
    featured?: boolean;
  } = {}
): Promise<{ pollId: string; optionIds: string[] }> {
  const kind = opts.kind ?? "text";
  const p = await db.query<{ id: string }>(
    `INSERT INTO arena_polls (creator_id, kind, question, is_featured, created_at, ends_at)
     VALUES ($1, $2, 'Which is better?', $3, now() - $4::interval, now() + $5::interval) RETURNING id`,
    [
      creatorId,
      kind,
      opts.featured ?? false,
      opts.createdAgo ?? "0 seconds",
      opts.endsIn ?? "1 day",
    ]
  );
  const pollId = p.rows[0].id;
  const optionIds: string[] = [];
  const items =
    kind === "titles" ? opts.titleIds! : (opts.labels ?? ["A", "B"]);
  for (let i = 0; i < items.length; i++) {
    const r = await db.query<{ id: string }>(
      kind === "titles"
        ? `INSERT INTO arena_options (poll_id, position, title_id) VALUES ($1, $2, $3) RETURNING id`
        : `INSERT INTO arena_options (poll_id, position, label) VALUES ($1, $2, $3) RETURNING id`,
      [pollId, i + 1, items[i]]
    );
    optionIds.push(r.rows[0].id);
  }
  return { pollId, optionIds };
}

async function vote(pollId: string, optionId: string, userId: string) {
  await db.exec("BEGIN");
  const locked = await runSql(db, buildLockOpenPollQuery(pollId));
  const voted =
    locked.length > 0
      ? await runSql<{ option_id: string }>(
          db,
          buildUpsertVoteQuery({ pollId, optionId, userId })
        )
      : [];
  if (voted.length > 0) await runSql(db, buildRecountPollQuery(pollId));
  await db.exec("COMMIT");
  return { locked: locked.length > 0, voted: voted.length > 0 };
}

describe("arena SQL", () => {
  it("counts a vote, moves it on change and keeps one vote per person", async () => {
    const creator = await insertProfile(db, "creator");
    const voter = await insertProfile(db, "voter");
    const { pollId, optionIds } = await makePoll(creator);

    await vote(pollId, optionIds[0], voter);
    await vote(pollId, optionIds[1], voter);

    const opts = await db.query<{ position: number; vote_count: number }>(
      `SELECT position, vote_count FROM arena_options WHERE poll_id = $1 ORDER BY position`,
      [pollId]
    );
    expect(opts.rows.map((r) => r.vote_count)).toEqual([0, 1]);
    const poll = await db.query<{ vote_count: number }>(
      `SELECT vote_count FROM arena_polls WHERE id = $1`,
      [pollId]
    );
    expect(poll.rows[0].vote_count).toBe(1);
  });

  it("refuses a vote on an ended poll or with another poll's option", async () => {
    const creator = await insertProfile(db, "creator");
    const voter = await insertProfile(db, "voter");
    const ended = await makePoll(creator, {
      createdAgo: "3 days",
      endsIn: "-1 day",
    });
    const open = await makePoll(creator);

    expect((await vote(ended.pollId, ended.optionIds[0], voter)).locked).toBe(
      false
    );
    const foreign = await vote(open.pollId, ended.optionIds[0], voter);
    expect(foreign).toEqual({ locked: true, voted: false });
  });

  it("hides removed polls, suspended or blocked creators and unpublishable titles", async () => {
    const viewer = await insertProfile(db, "viewer");
    const ok = await insertProfile(db, "ok");
    const sus = await insertProfile(db, "sus", { is_suspended: true });
    const blocked = await insertProfile(db, "blocked");
    await db.query(
      `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`,
      [blocked, viewer]
    );
    const pub = await insertTitle(db, "pub");
    const hidden = await insertTitle(db, "hidden", { is_publishable: false });

    const visible = await makePoll(ok);
    const removed = await makePoll(ok);
    await db.query(`UPDATE arena_polls SET status = 'removed' WHERE id = $1`, [
      removed.pollId,
    ]);
    await makePoll(sus);
    await makePoll(blocked);
    await makePoll(ok, { kind: "titles", titleIds: [pub, hidden] });

    const rows = await runSql<ArenaPollRow>(
      db,
      buildArenaPollsQuery({ viewerId: viewer, isDevMode: false, limit: 20 })
    );
    expect(rows.map((r) => r.id)).toEqual([visible.pollId]);

    const dev = await runSql<ArenaPollRow>(
      db,
      buildArenaPollsQuery({ viewerId: viewer, isDevMode: true, limit: 20 })
    );
    expect(dev).toHaveLength(2);
  });

  it("orders open polls first, featured on top, and returns title options", async () => {
    const viewer = await insertProfile(db, "viewer");
    const creator = await insertProfile(db, "creator");
    const a = await insertTitle(db, "a");
    const b = await insertTitle(db, "b");
    const older = await makePoll(creator, { createdAgo: "2 hours" });
    const featured = await makePoll(creator, {
      createdAgo: "5 hours",
      featured: true,
      kind: "titles",
      titleIds: [a, b],
    });
    const ended = await makePoll(creator, {
      createdAgo: "2 days",
      endsIn: "-1 hour",
    });
    const rows = await runSql<ArenaPollRow>(
      db,
      buildArenaPollsQuery({ viewerId: viewer, isDevMode: false, limit: 20 })
    );
    expect(rows.map((r) => r.id)).toEqual([
      featured.pollId,
      older.pollId,
      ended.pollId,
    ]);
    const mapped = mapArenaPollRow(rows[0], viewer);
    expect(mapped.options.map((o) => o.title?.slug)).toEqual(["a", "b"]);
  });

  it("only reveals counts after voting, after the end or to the creator", async () => {
    const viewer = await insertProfile(db, "viewer");
    const creator = await insertProfile(db, "creator");
    const other = await insertProfile(db, "other");
    const { pollId, optionIds } = await makePoll(creator);
    await vote(pollId, optionIds[0], other);

    const load = async (who: string) =>
      mapArenaPollRow(
        (
          await runSql<ArenaPollRow>(
            db,
            buildArenaPollsQuery({
              viewerId: who,
              isDevMode: false,
              limit: 1,
              pollId,
            })
          )
        )[0],
        who
      );

    const before = await load(viewer);
    expect(before.resultsVisible).toBe(false);
    expect(before.options.every((o) => o.votes === null)).toBe(true);
    expect((await load(creator)).resultsVisible).toBe(true);

    await vote(pollId, optionIds[1], viewer);
    const after = await load(viewer);
    expect(after.viewerOptionId).toBe(optionIds[1]);
    expect(after.options.map((o) => o.percent)).toEqual([50, 50]);
  });

  it("names a title champion only for clear wins in ended polls", async () => {
    const creator = await insertProfile(db, "creator");
    const u1 = await insertProfile(db, "u1");
    const u2 = await insertProfile(db, "u2");
    const a = await insertTitle(db, "a");
    const b = await insertTitle(db, "b");
    const win = await makePoll(creator, { kind: "titles", titleIds: [a, b] });
    const tie = await makePoll(creator, { kind: "titles", titleIds: [a, b] });
    await vote(win.pollId, win.optionIds[0], u1);
    await vote(tie.pollId, tie.optionIds[0], u1);
    await vote(tie.pollId, tie.optionIds[1], u2);
    await db.query(
      `UPDATE arena_polls SET created_at = now() - interval '2 days', ends_at = now() - interval '1 hour'`
    );

    const rows = await runSql<{ slug: string; wins: number }>(
      db,
      buildArenaChampionsQuery({ isDevMode: false, limit: 5 })
    );
    expect(rows.map((r) => [r.slug, r.wins])).toEqual([["a", 1]]);
  });
});
