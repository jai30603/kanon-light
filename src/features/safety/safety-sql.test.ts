import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertProfile,
  runSql,
} from "@/features/platform/test-db";
import {
  buildAppealsQuery,
  buildAuditLogQuery,
  buildOwnAppealStateQuery,
  buildResolveAppealQuery,
} from "./sql";

let db: PGlite;
beforeEach(async () => {
  db = await createPlatformDb();
});

async function suspend(userId: string): Promise<string> {
  await db.query(`UPDATE profiles SET is_suspended = true WHERE id = $1`, [
    userId,
  ]);
  const r = await db.query<{ id: string }>(
    `INSERT INTO user_suspensions (user_id, reason) VALUES ($1, 'spam links') RETURNING id`,
    [userId]
  );
  return r.rows[0].id;
}

async function appeal(userId: string, suspensionId: string): Promise<string> {
  const r = await db.query<{ id: string }>(
    `INSERT INTO suspension_appeals (suspension_id, user_id, body)
     VALUES ($1, $2, 'I am sorry, it was a mistake and will not happen again.') RETURNING id`,
    [suspensionId, userId]
  );
  return r.rows[0].id;
}

async function isSuspended(userId: string): Promise<boolean> {
  const r = await db.query<{ is_suspended: boolean }>(
    `SELECT is_suspended FROM profiles WHERE id = $1`,
    [userId]
  );
  return r.rows[0].is_suspended;
}

describe("suspension appeals", () => {
  it("allows one appeal per suspension and shows it in the pending queue", async () => {
    const u = await insertProfile(db, "appealer");
    const s = await suspend(u);
    await appeal(u, s);
    await expect(appeal(u, s)).rejects.toThrow();

    const queue = await runSql<{ username: string; reason: string }>(
      db,
      buildAppealsQuery("pending", 50)
    );
    expect(queue).toHaveLength(1);
    expect(queue[0].username).toBe("appealer");
    expect(queue[0].reason).toBe("spam links");

    const [state] = await runSql<{ appeal_id: string | null; status: string }>(
      db,
      buildOwnAppealStateQuery(u)
    );
    expect(state.appeal_id).not.toBeNull();
    expect(state.status).toBe("pending");
  });

  it("lifting closes the suspension and clears the flag, once", async () => {
    const admin = await insertProfile(db, "mod");
    const u = await insertProfile(db, "lifted");
    const s = await suspend(u);
    const a = await appeal(u, s);

    const first = await runSql(db, buildResolveAppealQuery(a, admin, "lifted"));
    expect(first).toHaveLength(1);
    expect(await isSuspended(u)).toBe(false);
    const sus = await db.query<{ lifted_at: string | null; lifted_by: string }>(
      `SELECT lifted_at, lifted_by FROM user_suspensions WHERE id = $1`,
      [s]
    );
    expect(sus.rows[0].lifted_at).not.toBeNull();
    expect(sus.rows[0].lifted_by).toBe(admin);

    // Pending-only: a second decision is a no-op.
    expect(
      await runSql(db, buildResolveAppealQuery(a, admin, "upheld"))
    ).toHaveLength(0);
    expect(await runSql(db, buildAppealsQuery("pending", 50))).toHaveLength(0);
    expect(await runSql(db, buildAppealsQuery("lifted", 50))).toHaveLength(1);
  });

  it("upholding keeps the member suspended", async () => {
    const admin = await insertProfile(db, "mod2");
    const u = await insertProfile(db, "kept");
    const a = await appeal(u, await suspend(u));
    expect(
      await runSql(db, buildResolveAppealQuery(a, admin, "upheld"))
    ).toHaveLength(1);
    expect(await isSuspended(u)).toBe(true);
  });
});

describe("audit log", () => {
  it("lists newest first and survives a deleted admin", async () => {
    const admin = await insertProfile(db, "auditor");
    await db.query(
      `INSERT INTO moderation_audit_log (admin_id, action, target_type, target_id, created_at)
       VALUES ($1, 'hide_club', 'club', 'c1', now() - interval '1 hour'),
              (NULL, 'lift_suspension', 'user', 'u1', now())`,
      [admin]
    );
    const rows = await runSql<{
      action: string;
      admin_username: string | null;
    }>(db, buildAuditLogQuery(10));
    expect(rows.map((r) => r.action)).toEqual(["lift_suspension", "hide_club"]);
    expect(rows[0].admin_username).toBeNull();
    expect(rows[1].admin_username).toBe("auditor");
  });
});
