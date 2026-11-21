import { describe, it, expect, vi, beforeEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";
import fs from "node:fs";
import path from "node:path";
import {
  validateExamJsonAction,
  saveExamDraftAction,
  publishExamVersionAction,
} from "./actions";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

vi.mock("@/lib/logger", () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
  },
}));

const migrationSql = fs.readFileSync(
  path.join(process.cwd(), "drizzle", "0033_academy.sql"),
  "utf-8"
);

const { authState } = vi.hoisted(() => ({
  authState: {
    role: "admin" as "admin" | "user" | null,
    userId: "11111111-1111-4111-8111-111111111111" as string | null,
  },
}));

let pgliteRaw: PGlite;
let pgliteDb: ReturnType<typeof drizzle<typeof schema>>;

vi.mock("@/db", () => ({
  get db() {
    return pgliteDb;
  },
}));

vi.mock("@/features/admin/auth", () => ({
  requireAdmin: vi.fn().mockImplementation(async () => {
    if (!authState.userId) {
      return { ok: false, error: "Authentication required." };
    }
    if (authState.role !== "admin") {
      return { ok: false, error: "Forbidden: Administrative access required." };
    }
    return {
      ok: true,
      user: {
        user: { id: authState.userId, email: "admin@kanonlight.com" },
        profile: {
          id: authState.userId,
          username: "adminuser",
          displayName: "Admin User",
          role: "admin",
          isSuspended: false,
        },
      },
    };
  }),
  isAdmin: vi.fn().mockImplementation(async () => authState.role === "admin"),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi
    .fn()
    .mockResolvedValue({ success: true, remaining: 10, reset: new Date() }),
}));

function getSampleJson(slug = "sample-exam", tier = "bronze") {
  return JSON.stringify({
    schemaVersion: 1,
    exam: {
      slug,
      tier,
    },
    version: {
      title: "Sample Exam Title",
      description: "Testing academy action functionality.",
      timeLimitSeconds: 600,
      passPercent: 70,
      questionsServed: 2,
      revealPolicy: "on_pass",
      cooldownSeconds: 3600,
      validityDays: null,
    },
    questions: [
      {
        prompt: "First question prompt?",
        options: [
          { id: "opt_a", text: "Alpha" },
          { id: "opt_b", text: "Beta" },
        ],
        correctOptionId: "opt_a",
        explanation: "Alpha is right.",
      },
      {
        prompt: "Second question prompt?",
        options: [
          { id: "opt_c", text: "Gamma" },
          { id: "opt_d", text: "Delta" },
        ],
        correctOptionId: "opt_d",
        explanation: "Delta is right.",
      },
    ],
  });
}

describe("Academy Admin Server Actions (PGlite)", () => {
  const ADMIN_ID = "11111111-1111-4111-8111-111111111111";

  beforeEach(async () => {
    authState.role = "admin";
    authState.userId = ADMIN_ID;

    pgliteRaw = new PGlite();
    await pgliteRaw.exec(`
      CREATE TABLE IF NOT EXISTS public.profiles (
        id uuid PRIMARY KEY,
        role text NOT NULL DEFAULT 'user',
        is_suspended boolean NOT NULL DEFAULT false
      );
      INSERT INTO public.profiles (id, role, is_suspended) VALUES ('${ADMIN_ID}', 'admin', false);
    `);
    await pgliteRaw.exec(migrationSql);
    pgliteDb = drizzle(pgliteRaw, { schema });
  });

  it("save creates exam + version + questions + keys with correct positions", async () => {
    const rawJson = getSampleJson("bronze-exam", "bronze");
    const res = await saveExamDraftAction({ rawJson });

    expect(res.success).toBe(true);
    expect(res.versionId).toBeDefined();
    expect(res.examId).toBeDefined();
    expect(res.versionNumber).toBe(1);

    // Verify exam row
    const examRows = await pgliteRaw.query<{
      slug: string;
      tier: string;
      status: string;
    }>(`SELECT slug, tier, status FROM public.academy_exams;`);
    expect(examRows.rows).toHaveLength(1);
    expect(examRows.rows[0]).toEqual({
      slug: "bronze-exam",
      tier: "bronze",
      status: "draft",
    });

    // Verify version row
    const versionRows = await pgliteRaw.query<{
      version_number: number;
      status: string;
      title: string;
      questions_served: number;
    }>(
      `SELECT version_number, status, title, questions_served FROM public.academy_exam_versions;`
    );
    expect(versionRows.rows).toHaveLength(1);
    expect(versionRows.rows[0].version_number).toBe(1);
    expect(versionRows.rows[0].status).toBe("draft");
    expect(versionRows.rows[0].questions_served).toBe(2);

    // Verify questions and ordering
    const questionRows = await pgliteRaw.query<{
      position: number;
      prompt: string;
    }>(
      `SELECT position, prompt FROM public.academy_questions ORDER BY position;`
    );
    expect(questionRows.rows).toHaveLength(2);
    expect(questionRows.rows[0].position).toBe(1);
    expect(questionRows.rows[0].prompt).toBe("First question prompt?");
    expect(questionRows.rows[1].position).toBe(2);
    expect(questionRows.rows[1].prompt).toBe("Second question prompt?");

    // Verify keys
    const keyRows = await pgliteRaw.query<{ correct_option_id: string }>(
      `SELECT correct_option_id FROM public.academy_question_keys ORDER BY question_id;`
    );
    expect(keyRows.rows).toHaveLength(2);
  });

  it("the keys exist only in academy_question_keys (options column never contains answer keys)", async () => {
    const rawJson = getSampleJson("keys-test", "bronze");
    await saveExamDraftAction({ rawJson });

    const questionRows = await pgliteRaw.query<{ options: string }>(
      `SELECT options FROM public.academy_questions;`
    );
    for (const row of questionRows.rows) {
      const opts =
        typeof row.options === "string" ? JSON.parse(row.options) : row.options;
      for (const opt of opts) {
        expect(opt).not.toHaveProperty("isCorrect");
        expect(opt).not.toHaveProperty("correctOptionId");
      }
    }

    const keyRows = await pgliteRaw.query<{
      question_id: string;
      correct_option_id: string;
    }>(
      `SELECT question_id, correct_option_id FROM public.academy_question_keys;`
    );
    expect(keyRows.rows).toHaveLength(2);
    expect(keyRows.rows.map((k) => k.correct_option_id)).toEqual(
      expect.arrayContaining(["opt_a", "opt_d"])
    );
  });

  it("re-save without confirmReplaceDraft fails and changes nothing", async () => {
    const rawJson = getSampleJson("replace-test", "bronze");
    const save1 = await saveExamDraftAction({ rawJson });
    expect(save1.success).toBe(true);

    const questionsBefore = await pgliteRaw.query(
      `SELECT count(*) FROM public.academy_questions;`
    );

    // Attempt re-save without confirmation
    const save2 = await saveExamDraftAction({
      rawJson,
      confirmReplaceDraft: false,
    });
    expect(save2.success).toBe(false);
    expect(save2.requiresConfirmation).toBe(true);
    expect(save2.error).toContain("already exists");

    const questionsAfter = await pgliteRaw.query(
      `SELECT count(*) FROM public.academy_questions;`
    );
    expect(questionsAfter.rows[0]).toEqual(questionsBefore.rows[0]);
  });

  it("re-save with confirmReplaceDraft replaces the draft version cleanly", async () => {
    const rawJson = getSampleJson("replace-confirm-test", "bronze");
    const save1 = await saveExamDraftAction({ rawJson });
    expect(save1.success).toBe(true);
    const initialVersionId = save1.versionId;

    // Modified payload
    const modifiedPayload = JSON.parse(rawJson);
    modifiedPayload.version.title = "Updated Draft Title";
    const save2 = await saveExamDraftAction({
      rawJson: JSON.stringify(modifiedPayload),
      confirmReplaceDraft: true,
    });
    expect(save2.success).toBe(true);
    expect(save2.versionNumber).toBe(1);
    expect(save2.versionId).not.toBe(initialVersionId);

    // Verify exactly 1 version remains and has the new title
    const versionRows = await pgliteRaw.query<{
      title: string;
      version_number: number;
    }>(`SELECT title, version_number FROM public.academy_exam_versions;`);
    expect(versionRows.rows).toHaveLength(1);
    expect(versionRows.rows[0].title).toBe("Updated Draft Title");
    expect(versionRows.rows[0].version_number).toBe(1);

    // Questions replaced (count remains 2, position 1 & 2)
    const qCount = await pgliteRaw.query<{ count: string }>(
      `SELECT count(*) FROM public.academy_questions;`
    );
    expect(Number(qCount.rows[0].count)).toBe(2);
  });

  it("tier mismatch with existing exam fails and prevents write", async () => {
    const rawJson = getSampleJson("tier-exam", "bronze");
    await saveExamDraftAction({ rawJson });

    // Same slug, different tier (silver)
    const silverJson = getSampleJson("tier-exam", "silver");
    const res = await saveExamDraftAction({ rawJson: silverJson });
    expect(res.success).toBe(false);
    expect(res.error).toContain("Tier mismatch");

    const examRows = await pgliteRaw.query<{ tier: string }>(
      `SELECT tier FROM public.academy_exams WHERE slug = 'tier-exam';`
    );
    expect(examRows.rows[0].tier).toBe("bronze");
  });

  it("invalid JSON writes nothing", async () => {
    const res = await saveExamDraftAction({ rawJson: "{ bad json" });
    expect(res.success).toBe(false);

    const examCount = await pgliteRaw.query<{ count: string }>(
      `SELECT count(*) FROM public.academy_exams;`
    );
    expect(Number(examCount.rows[0].count)).toBe(0);
  });

  it("the dry run writes nothing (row counts unchanged)", async () => {
    const rawJson = getSampleJson("dry-run-exam", "bronze");

    const res = await validateExamJsonAction(rawJson);
    expect(res.success).toBe(true);
    expect(res.dryRun?.status).toBe("new_exam");
    expect(res.dryRun?.targetVersionNumber).toBe(1);

    const examCount = await pgliteRaw.query<{ count: string }>(
      `SELECT count(*) FROM public.academy_exams;`
    );
    expect(Number(examCount.rows[0].count)).toBe(0);

    const versionCount = await pgliteRaw.query<{ count: string }>(
      `SELECT count(*) FROM public.academy_exam_versions;`
    );
    expect(Number(versionCount.rows[0].count)).toBe(0);
  });

  it("publish succeeds and retires the previous published version in one transaction", async () => {
    const rawJson = getSampleJson("pub-test", "bronze");
    const save1 = await saveExamDraftAction({ rawJson });
    expect(save1.success).toBe(true);
    const v1Id = save1.versionId!;

    // Publish v1
    const pub1 = await publishExamVersionAction({ versionId: v1Id });
    expect(pub1.success).toBe(true);

    const v1State = await pgliteRaw.query<{
      status: string;
      published_at: string;
    }>(
      `SELECT status, published_at FROM public.academy_exam_versions WHERE id = $1;`,
      [v1Id]
    );
    expect(v1State.rows[0].status).toBe("published");
    expect(v1State.rows[0].published_at).not.toBeNull();

    const examState = await pgliteRaw.query<{ status: string }>(
      `SELECT status FROM public.academy_exams WHERE id = $1;`,
      [save1.examId!]
    );
    expect(examState.rows[0].status).toBe("published");

    // Create v2 draft
    const v2Payload = JSON.parse(rawJson);
    v2Payload.version.title = "V2 Title";
    const save2 = await saveExamDraftAction({
      rawJson: JSON.stringify(v2Payload),
    });
    expect(save2.success).toBe(true);
    expect(save2.versionNumber).toBe(2);
    const v2Id = save2.versionId!;

    // Publish v2 -> retires v1 in same transaction
    const pub2 = await publishExamVersionAction({ versionId: v2Id });
    expect(pub2.success).toBe(true);

    const versionsAfter = await pgliteRaw.query<{
      id: string;
      version_number: number;
      status: string;
    }>(
      `SELECT id, version_number, status FROM public.academy_exam_versions ORDER BY version_number;`
    );
    expect(versionsAfter.rows).toHaveLength(2);
    expect(versionsAfter.rows[0].status).toBe("retired");
    expect(versionsAfter.rows[1].status).toBe("published");
  });

  it("publish fails on a draft with too few questions", async () => {
    const rawJson = getSampleJson("few-q-exam", "bronze");
    const save = await saveExamDraftAction({ rawJson });
    const versionId = save.versionId!;

    // Bump questionsServed in DB to 5 (only 2 exist)
    await pgliteRaw.query(
      `UPDATE public.academy_exam_versions SET questions_served = 5 WHERE id = $1;`,
      [versionId]
    );

    const pubRes = await publishExamVersionAction({ versionId });
    expect(pubRes.success).toBe(false);
    expect(pubRes.error).toContain("requires at least 5 questions");
  });

  it("publish fails when a key points at a missing option and leaves the previous published version intact (rollback)", async () => {
    // 1. Publish v1
    const rawJson = getSampleJson("corrupt-key-exam", "bronze");
    const save1 = await saveExamDraftAction({ rawJson });
    const v1Id = save1.versionId!;
    await publishExamVersionAction({ versionId: v1Id });

    // 2. Draft v2
    const v2Payload = JSON.parse(rawJson);
    v2Payload.version.title = "V2 Title";
    const save2 = await saveExamDraftAction({
      rawJson: JSON.stringify(v2Payload),
    });
    const v2Id = save2.versionId!;

    // Corrupt one key of v2 to point to non-existent option
    const qRows = await pgliteRaw.query<{ id: string }>(
      `SELECT id FROM public.academy_questions WHERE version_id = $1 LIMIT 1;`,
      [v2Id]
    );
    await pgliteRaw.query(
      `UPDATE public.academy_question_keys SET correct_option_id = 'bogus_option' WHERE question_id = $1;`,
      [qRows.rows[0].id]
    );

    // 3. Publish v2 fails and rolls back
    const pubRes = await publishExamVersionAction({ versionId: v2Id });
    expect(pubRes.success).toBe(false);
    expect(pubRes.error).toContain("points to non-existent option id");

    // V1 must still be published (not retired)
    const v1Check = await pgliteRaw.query<{ status: string }>(
      `SELECT status FROM public.academy_exam_versions WHERE id = $1;`,
      [v1Id]
    );
    expect(v1Check.rows[0].status).toBe("published");
  });

  it("publishing a non-draft fails", async () => {
    const rawJson = getSampleJson("non-draft-pub", "bronze");
    const save = await saveExamDraftAction({ rawJson });
    const versionId = save.versionId!;

    // Publish once (now status = 'published')
    await publishExamVersionAction({ versionId });

    // Publishing again fails
    const rePub = await publishExamVersionAction({ versionId });
    expect(rePub.success).toBe(false);
    expect(rePub.error).toContain("Only draft versions can be published");
  });

  it("every action rejects a non-admin and an unauthenticated caller", async () => {
    const rawJson = getSampleJson("auth-check-exam", "bronze");

    // 1. Unauthenticated (userId = null)
    authState.userId = null;
    expect((await validateExamJsonAction(rawJson)).success).toBe(false);
    expect((await saveExamDraftAction({ rawJson })).success).toBe(false);
    expect(
      (await publishExamVersionAction({ versionId: "some-id" })).success
    ).toBe(false);

    // 2. Non-admin (role = 'user')
    authState.userId = "22222222-2222-4222-8222-222222222222";
    authState.role = "user";
    expect((await validateExamJsonAction(rawJson)).error).toContain(
      "Administrative access required"
    );
    expect((await saveExamDraftAction({ rawJson })).error).toContain(
      "Administrative access required"
    );
    expect(
      (await publishExamVersionAction({ versionId: "some-id" })).error
    ).toContain("Administrative access required");
  });

  it("rate limit blocks for each action", async () => {
    authState.role = "admin";
    authState.userId = ADMIN_ID;

    const mockedRateLimit = vi.mocked(checkRateLimit);

    // Rate limit fails for validate
    mockedRateLimit.mockResolvedValueOnce({
      success: false,
      remaining: 0,
      reset: new Date(),
    });
    const valRes = await validateExamJsonAction(getSampleJson());
    expect(valRes.success).toBe(false);
    expect(valRes.error).toContain("Too many requests");

    // Rate limit fails for save
    mockedRateLimit.mockResolvedValueOnce({
      success: false,
      remaining: 0,
      reset: new Date(),
    });
    const saveRes = await saveExamDraftAction({ rawJson: getSampleJson() });
    expect(saveRes.success).toBe(false);
    expect(saveRes.error).toContain("Too many requests");

    // Rate limit fails for publish
    mockedRateLimit.mockResolvedValueOnce({
      success: false,
      remaining: 0,
      reset: new Date(),
    });
    const pubRes = await publishExamVersionAction({ versionId: "any-id" });
    expect(pubRes.success).toBe(false);
    expect(pubRes.error).toContain("Too many requests");
  });

  it("unexpected database errors return generic message and log server-side", async () => {
    authState.role = "admin";
    authState.userId = ADMIN_ID;

    // Trigger unexpected error by passing an invalid UUID that fails database query
    const pubRes = await publishExamVersionAction({
      versionId: "not-a-valid-uuid",
    });
    expect(pubRes.success).toBe(false);
    expect(pubRes.error).toBe("Something went wrong. Please try again.");
    expect(logger.error).toHaveBeenCalledWith(
      "publishExamVersionAction unexpected error",
      expect.anything()
    );
  });
});
