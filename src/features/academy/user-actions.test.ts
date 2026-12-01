import { describe, it, expect, vi, beforeEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import fs from "node:fs";
import path from "node:path";
import {
  saveExamDraftAction,
  publishExamVersionAction,
  startAcademyAttemptAction,
  submitAcademyAttemptAction,
} from "./actions";
import {
  getAcademyCatalog,
  getAcademyExamDetail,
  getAcademyAttemptDetail,
} from "./queries";

const migrationSql = fs.readFileSync(
  path.join(process.cwd(), "drizzle", "0033_academy.sql"),
  "utf-8"
);

const { authState, configState } = vi.hoisted(() => ({
  authState: {
    userId: "11111111-1111-4111-8111-111111111111" as string | null,
    role: "user" as "admin" | "user" | null,
    isSuspended: false,
  },
  configState: {
    enabled: true,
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
}));

vi.mock("@/lib/auth/active-user", () => ({
  requireActiveUser: vi.fn().mockImplementation(async () => {
    if (!authState.userId) {
      return {
        ok: false,
        error: "Authentication required.",
        code: "unauthenticated",
      };
    }
    if (authState.isSuspended) {
      return { ok: false, error: "Account suspended.", code: "suspended" };
    }
    return {
      ok: true,
      user: {
        user: { id: authState.userId, email: "user@kanonlight.com" },
        profile: {
          id: authState.userId,
          username: "testuser",
          displayName: "Test User",
          role: authState.role || "user",
          isSuspended: false,
          avatarColor: "mint",
          isPrivate: false,
        },
      },
    };
  }),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi
    .fn()
    .mockResolvedValue({ success: true, remaining: 20, reset: new Date() }),
}));

vi.mock("@/features/admin/settings-query", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/admin/settings-query")>();
  return {
    ...actual,
    getCachedAcademyConfigSetting: vi.fn().mockImplementation(async () => ({
      success: true,
      value: { enabled: configState.enabled },
    })),
  };
});

function getSampleExamJson(
  slug = "shonen-trivia",
  tier = "bronze",
  revealPolicy = "on_pass",
  cooldownSeconds = 3600,
  validityDays: number | null = 365,
  passPercent = 50
) {
  return JSON.stringify({
    schemaVersion: 1,
    exam: {
      slug,
      tier,
    },
    version: {
      title: "Shonen Trivia Exam",
      description: "Test your knowledge of classic shonen anime.",
      timeLimitSeconds: 600,
      passPercent,
      questionsServed: 4,
      revealPolicy,
      cooldownSeconds,
      validityDays,
    },
    questions: [
      {
        prompt: "Who is the protagonist of Dragon Ball?",
        options: [
          { id: "opt_goku", text: "Goku" },
          { id: "opt_vegeta", text: "Vegeta" },
          { id: "opt_piccolo", text: "Piccolo" },
          { id: "opt_gohan", text: "Gohan" },
        ],
        correctOptionId: "opt_goku",
        explanation: "Goku was created by Akira Toriyama.",
      },
      {
        prompt: "What is Naruto's signature jutsu?",
        options: [
          { id: "opt_chidori", text: "Chidori" },
          { id: "opt_rasengan", text: "Rasengan" },
          { id: "opt_sharingan", text: "Sharingan" },
        ],
        correctOptionId: "opt_rasengan",
        explanation: "Rasengan was invented by the Fourth Hokage.",
      },
      {
        prompt: "Who wears the Straw Hat in One Piece?",
        options: [
          { id: "opt_luffy", text: "Luffy" },
          { id: "opt_zoro", text: "Zoro" },
          { id: "opt_sanji", text: "Sanji" },
          { id: "opt_nami", text: "Nami" },
        ],
        correctOptionId: "opt_luffy",
        explanation: "Luffy received the Straw Hat from Shanks.",
      },
      {
        prompt: "What is the alchemy equivalent exchange rule from?",
        options: [
          { id: "opt_fma", text: "Fullmetal Alchemist" },
          { id: "opt_bleach", text: "Bleach" },
        ],
        correctOptionId: "opt_fma",
        explanation: "Equivalent exchange is the fundamental law in FMA.",
      },
      {
        prompt: "What is Ichigo Kurosaki's zanpakuto named?",
        options: [
          { id: "opt_zangetsu", text: "Zangetsu" },
          { id: "opt_senbon", text: "Senbonzakura" },
        ],
        correctOptionId: "opt_zangetsu",
        explanation: "Zangetsu is Ichigo's Zanpakuto spirit.",
      },
      {
        prompt: "In Hunter x Hunter, what power system is used?",
        options: [
          { id: "opt_nen", text: "Nen" },
          { id: "opt_ki", text: "Ki" },
        ],
        correctOptionId: "opt_nen",
        explanation: "Nen is the technique to manipulate life energy.",
      },
    ],
  });
}

describe("Academy Exam-Taking Flow (PGlite)", () => {
  const USER_ID = "22222222-2222-4222-8222-222222222222";
  const OTHER_USER_ID = "33333333-3333-4333-8333-333333333333";
  const ADMIN_ID = "11111111-1111-4111-8111-111111111111";

  beforeEach(async () => {
    configState.enabled = true;
    authState.userId = ADMIN_ID;
    authState.role = "admin";
    authState.isSuspended = false;

    pgliteRaw = new PGlite();
    await pgliteRaw.exec(`
      CREATE TABLE IF NOT EXISTS public.profiles (
        id uuid PRIMARY KEY,
        role text NOT NULL DEFAULT 'user',
        is_suspended boolean NOT NULL DEFAULT false
      );
      INSERT INTO public.profiles (id, role, is_suspended) VALUES
        ('${ADMIN_ID}', 'admin', false),
        ('${USER_ID}', 'user', false),
        ('${OTHER_USER_ID}', 'user', false);
    `);
    await pgliteRaw.exec(migrationSql);
    pgliteDb = drizzle(pgliteRaw, { schema });
  });

  async function seedPublishedExam(
    slug = "shonen-trivia",
    revealPolicy = "on_pass",
    cooldown = 3600,
    validityDays: number | null = 365,
    passPercent = 50
  ) {
    authState.userId = ADMIN_ID;
    authState.role = "admin";
    const rawJson = getSampleExamJson(
      slug,
      "bronze",
      revealPolicy,
      cooldown,
      validityDays,
      passPercent
    );
    const draft = await saveExamDraftAction({ rawJson });
    expect(draft.success).toBe(true);
    const pub = await publishExamVersionAction({ versionId: draft.versionId! });
    expect(pub.success).toBe(true);
    return { versionId: draft.versionId!, examId: draft.examId! };
  }

  it("shuffling: two starts for the same version yield different question order or option order across multiple calls", async () => {
    await seedPublishedExam();
    authState.userId = USER_ID;
    authState.role = "user";

    const questionOrders: string[] = [];

    // Run multiple attempts (clearing in-progress attempt between each to start fresh)
    for (let i = 0; i < 6; i++) {
      await pgliteRaw.query(`DELETE FROM public.academy_attempts;`);
      const startRes = await startAcademyAttemptAction({
        examSlug: "shonen-trivia",
      });
      expect(startRes.success).toBe(true);

      const [attempt] = await pgliteDb
        .select()
        .from(schema.academyAttempts)
        .where(eq(schema.academyAttempts.id, startRes.attemptId!));

      const served = attempt.served;
      questionOrders.push(served.map((s) => s.questionId).join(","));
    }

    // At least two of the question orderings across 6 random samplings of 4 out of 6 questions should differ
    const uniqueOrders = new Set(questionOrders);
    expect(uniqueOrders.size).toBeGreaterThan(1);
  });

  it("keys omitted: taking screen query returns options in served order, never includes correct_option_id or explanation", async () => {
    await seedPublishedExam();
    authState.userId = USER_ID;
    authState.role = "user";

    const startRes = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    expect(startRes.success).toBe(true);

    const takingScreen = await getAcademyAttemptDetail(
      startRes.attemptId!,
      USER_ID
    );
    expect(takingScreen).not.toBeNull();
    expect(takingScreen?.status).toBe("in_progress");

    if (takingScreen?.status === "in_progress") {
      expect(takingScreen.questions).toHaveLength(4);

      for (const q of takingScreen.questions) {
        expect(q).toHaveProperty("id");
        expect(q).toHaveProperty("prompt");
        expect(q).toHaveProperty("options");
        expect(
          (q as unknown as Record<string, unknown>).correctOptionId
        ).toBeUndefined();
        expect(
          (q as unknown as Record<string, unknown>).explanation
        ).toBeUndefined();

        // Check options inside question
        for (const opt of q.options) {
          expect(opt).toHaveProperty("id");
          expect(opt).toHaveProperty("text");
          expect(
            (opt as unknown as Record<string, unknown>).isCorrect
          ).toBeUndefined();
        }
      }
    }
  });

  it("resume: calling start on an unexpired in-progress attempt returns the same attempt id, no new row inserted", async () => {
    await seedPublishedExam();
    authState.userId = USER_ID;
    authState.role = "user";

    const first = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    expect(first.success).toBe(true);
    expect(first.resumed).toBe(false);

    const second = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    expect(second.success).toBe(true);
    expect(second.resumed).toBe(true);
    expect(second.attemptId).toBe(first.attemptId);

    const count = await pgliteRaw.query<{ count: string }>(
      `SELECT count(*)::text as count FROM public.academy_attempts;`
    );
    expect(count.rows[0].count).toBe("1");
  });

  it("cooldown: after a submitted attempt, calling start before cooldown_seconds returns cooldown remaining; after cooldown passes, start succeeds", async () => {
    await seedPublishedExam("shonen-trivia", "on_pass", 3600); // 1 hour cooldown
    authState.userId = USER_ID;
    authState.role = "user";

    const startRes = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    expect(startRes.success).toBe(true);

    // Submit attempt with empty answers
    const subRes = await submitAcademyAttemptAction({
      attemptId: startRes.attemptId!,
      answers: {},
    });
    expect(subRes.success).toBe(true);

    // Starting immediately should fail with cooldown
    const cooldownStart = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    expect(cooldownStart.success).toBe(false);
    expect(cooldownStart.error).toContain("Cooldown active");
    expect(cooldownStart.cooldownRemainingSeconds).toBeGreaterThan(3500);

    // Fast-forward cooldown by updating submitted_at in database to 2 hours ago
    await pgliteRaw.query(
      `UPDATE public.academy_attempts SET submitted_at = now() - interval '2 hours' WHERE id = $1;`,
      [startRes.attemptId!]
    );

    // Now start should succeed
    const afterCooldown = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    expect(afterCooldown.success).toBe(true);
    expect(afterCooldown.resumed).toBe(false);
  });

  it("expiry: after expiry, start marks it expired and issues a new attempt", async () => {
    await seedPublishedExam("shonen-trivia", "on_pass", 0);
    authState.userId = USER_ID;
    authState.role = "user";

    const firstStart = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    expect(firstStart.success).toBe(true);

    // Simulate expiry by setting expires_at to 1 minute in the past and started_at to 2 minutes in the past
    await pgliteRaw.query(
      `UPDATE public.academy_attempts SET started_at = now() - interval '2 minutes', expires_at = now() - interval '1 minute' WHERE id = $1;`,
      [firstStart.attemptId!]
    );

    const secondStart = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    expect(secondStart.success).toBe(true);
    expect(secondStart.resumed).toBe(false);
    expect(secondStart.attemptId).not.toBe(firstStart.attemptId);

    const firstRow = await pgliteRaw.query<{ status: string }>(
      `SELECT status FROM public.academy_attempts WHERE id = $1;`,
      [firstStart.attemptId!]
    );
    expect(firstRow.rows[0].status).toBe("expired");
  });

  it("disabled: start and queries fail cleanly when academy_config.enabled is false", async () => {
    await seedPublishedExam();
    configState.enabled = false;
    authState.userId = USER_ID;
    authState.role = "user";

    const startRes = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    expect(startRes.success).toBe(false);
    expect(startRes.error).toContain("unavailable");

    const catalog = await getAcademyCatalog(USER_ID);
    expect(catalog.enabled).toBe(false);
    expect(catalog.exams).toHaveLength(0);

    const detail = await getAcademyExamDetail("shonen-trivia", USER_ID);
    expect(detail).toBeNull();
  });

  it("unpublished: start fails if exam or version is not published", async () => {
    authState.userId = ADMIN_ID;
    authState.role = "admin";
    const rawJson = getSampleExamJson("draft-exam");
    await saveExamDraftAction({ rawJson }); // Saved as draft, NOT published

    authState.userId = USER_ID;
    authState.role = "user";

    const startRes = await startAcademyAttemptAction({
      examSlug: "draft-exam",
    });
    expect(startRes.success).toBe(false);
    expect(startRes.error).toContain("Exam not found or not published");
  });

  it("grading matrix: all correct (100%), half correct (50%), all wrong (0%)", async () => {
    // 50% pass mark
    await seedPublishedExam("shonen-trivia", "on_pass", 0, 365, 50);
    authState.userId = USER_ID;
    authState.role = "user";

    // 1. All Correct
    const start1 = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    const [att1] = await pgliteDb
      .select()
      .from(schema.academyAttempts)
      .where(eq(schema.academyAttempts.id, start1.attemptId!));

    // Look up answer keys directly in DB for served questions
    const servedIds1 = att1.served.map((s) => s.questionId);
    const keys1 = await pgliteDb
      .select()
      .from(schema.academyQuestionKeys)
      .where(inArray(schema.academyQuestionKeys.questionId, servedIds1));
    const keyMap1 = new Map(
      keys1.map((k) => [k.questionId, k.correctOptionId])
    );

    const allCorrectAnswers: Record<string, string> = {};
    for (const id of servedIds1) {
      allCorrectAnswers[id] = keyMap1.get(id)!;
    }

    const sub1 = await submitAcademyAttemptAction({
      attemptId: start1.attemptId!,
      answers: allCorrectAnswers,
    });
    expect(sub1.success).toBe(true);
    expect(sub1.scoreCorrect).toBe(4);
    expect(sub1.scoreTotal).toBe(4);
    expect(sub1.scorePercent).toBe(100);
    expect(sub1.passed).toBe(true);

    // 2. Half Correct (2 of 4)
    const start2 = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    const [att2] = await pgliteDb
      .select()
      .from(schema.academyAttempts)
      .where(eq(schema.academyAttempts.id, start2.attemptId!));

    const servedIds2 = att2.served.map((s) => s.questionId);
    const keys2 = await pgliteDb
      .select()
      .from(schema.academyQuestionKeys)
      .where(inArray(schema.academyQuestionKeys.questionId, servedIds2));
    const keyMap2 = new Map(
      keys2.map((k) => [k.questionId, k.correctOptionId])
    );

    const halfCorrectAnswers: Record<string, string> = {};
    // First 2 correct, remaining 2 wrong
    for (let i = 0; i < servedIds2.length; i++) {
      const qId = servedIds2[i];
      const correct = keyMap2.get(qId)!;
      const servedEntry = att2.served.find((s) => s.questionId === qId)!;
      if (i < 2) {
        halfCorrectAnswers[qId] = correct;
      } else {
        const wrongOpt = servedEntry.optionOrder.find(
          (opt) => opt !== correct
        )!;
        halfCorrectAnswers[qId] = wrongOpt;
      }
    }

    const sub2 = await submitAcademyAttemptAction({
      attemptId: start2.attemptId!,
      answers: halfCorrectAnswers,
    });
    expect(sub2.success).toBe(true);
    expect(sub2.scoreCorrect).toBe(2);
    expect(sub2.scoreTotal).toBe(4);
    expect(sub2.scorePercent).toBe(50);
    expect(sub2.passed).toBe(true); // passPercent is 50

    // 3. All Wrong (0 of 4)
    const start3 = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    const [att3] = await pgliteDb
      .select()
      .from(schema.academyAttempts)
      .where(eq(schema.academyAttempts.id, start3.attemptId!));

    const servedIds3 = att3.served.map((s) => s.questionId);
    const keys3 = await pgliteDb
      .select()
      .from(schema.academyQuestionKeys)
      .where(inArray(schema.academyQuestionKeys.questionId, servedIds3));
    const keyMap3 = new Map(
      keys3.map((k) => [k.questionId, k.correctOptionId])
    );

    const allWrongAnswers: Record<string, string> = {};
    for (const qId of servedIds3) {
      const correct = keyMap3.get(qId)!;
      const servedEntry = att3.served.find((s) => s.questionId === qId)!;
      const wrongOpt = servedEntry.optionOrder.find((opt) => opt !== correct)!;
      allWrongAnswers[qId] = wrongOpt;
    }

    const sub3 = await submitAcademyAttemptAction({
      attemptId: start3.attemptId!,
      answers: allWrongAnswers,
    });
    expect(sub3.success).toBe(true);
    expect(sub3.scoreCorrect).toBe(0);
    expect(sub3.scoreTotal).toBe(4);
    expect(sub3.scorePercent).toBe(0);
    expect(sub3.passed).toBe(false);
  });

  it("unserved options and questions are rejected with an error", async () => {
    await seedPublishedExam();
    authState.userId = USER_ID;
    authState.role = "user";

    const startRes = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    expect(startRes.success).toBe(true);

    // 1. Bogus question ID
    const badQRes = await submitAcademyAttemptAction({
      attemptId: startRes.attemptId!,
      answers: { "00000000-0000-0000-0000-000000000000": "opt_goku" },
    });
    expect(badQRes.success).toBe(false);
    expect(badQRes.error).toContain("unserved question ID");

    // 2. Bogus option ID for valid question
    const [att] = await pgliteDb
      .select()
      .from(schema.academyAttempts)
      .where(eq(schema.academyAttempts.id, startRes.attemptId!));
    const validQId = att.served[0].questionId;

    const badOptRes = await submitAcademyAttemptAction({
      attemptId: startRes.attemptId!,
      answers: { [validQId]: "bogus_option_xyz" },
    });
    expect(badOptRes.success).toBe(false);
    expect(badOptRes.error).toContain("invalid option ID");
  });

  it("wrong user cannot submit another user's attempt", async () => {
    await seedPublishedExam();
    authState.userId = USER_ID;
    authState.role = "user";

    const startRes = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    expect(startRes.success).toBe(true);

    // Switch to another user
    authState.userId = OTHER_USER_ID;

    const wrongUserSub = await submitAcademyAttemptAction({
      attemptId: startRes.attemptId!,
      answers: {},
    });
    expect(wrongUserSub.success).toBe(false);
    expect(wrongUserSub.error).toContain("Attempt not found");
  });

  it("double submit is rejected", async () => {
    await seedPublishedExam();
    authState.userId = USER_ID;
    authState.role = "user";

    const startRes = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    const sub1 = await submitAcademyAttemptAction({
      attemptId: startRes.attemptId!,
      answers: {},
    });
    expect(sub1.success).toBe(true);

    const sub2 = await submitAcademyAttemptAction({
      attemptId: startRes.attemptId!,
      answers: {},
    });
    expect(sub2.success).toBe(false);
    expect(sub2.error).toContain("Attempt is not in progress");
  });

  it("grace period: submit within 5s grace passes; submit after grace marks expired and returns time is up", async () => {
    await seedPublishedExam("shonen-trivia", "on_pass", 0);
    authState.userId = USER_ID;
    authState.role = "user";

    // 1. Within grace period (expires_at is 2 seconds in the past, within 5s grace)
    const start1 = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    await pgliteRaw.query(
      `UPDATE public.academy_attempts SET started_at = now() - interval '1 hour', expires_at = now() - interval '2 seconds' WHERE id = $1;`,
      [start1.attemptId!]
    );

    const subWithinGrace = await submitAcademyAttemptAction({
      attemptId: start1.attemptId!,
      answers: {},
    });
    expect(subWithinGrace.success).toBe(true);

    // 2. After grace period (expires_at is 10 seconds in the past, exceeds 5s grace)
    const start2 = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    await pgliteRaw.query(
      `UPDATE public.academy_attempts SET started_at = now() - interval '1 hour', expires_at = now() - interval '10 seconds' WHERE id = $1;`,
      [start2.attemptId!]
    );

    const subAfterGrace = await submitAcademyAttemptAction({
      attemptId: start2.attemptId!,
      answers: {},
    });
    expect(subAfterGrace.success).toBe(false);
    expect(subAfterGrace.error).toBe("Time is up.");
    expect(subAfterGrace.expired).toBe(true);

    const checkRow = await pgliteRaw.query<{ status: string }>(
      `SELECT status FROM public.academy_attempts WHERE id = $1;`,
      [start2.attemptId!]
    );
    expect(checkRow.rows[0].status).toBe("expired");
  });

  it("certification issuance: passed attempt issues certification with valid_until; failed attempt does not", async () => {
    // 365 validity days
    await seedPublishedExam("shonen-trivia", "on_pass", 0, 365, 50);
    authState.userId = USER_ID;
    authState.role = "user";

    // 1. Failed attempt -> no certification
    const startFail = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    const subFail = await submitAcademyAttemptAction({
      attemptId: startFail.attemptId!,
      answers: {}, // 0%
    });
    expect(subFail.passed).toBe(false);
    expect(subFail.certificationId).toBeUndefined();

    const certsNone = await pgliteRaw.query<{ id: string }>(
      `SELECT id FROM public.academy_certifications WHERE attempt_id = $1;`,
      [startFail.attemptId!]
    );
    expect(certsNone.rows).toHaveLength(0);

    // 2. Passed attempt -> 1 certification row
    const startPass = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    const [att] = await pgliteDb
      .select()
      .from(schema.academyAttempts)
      .where(eq(schema.academyAttempts.id, startPass.attemptId!));

    const servedIds = att.served.map((s) => s.questionId);
    const keys = await pgliteDb
      .select()
      .from(schema.academyQuestionKeys)
      .where(inArray(schema.academyQuestionKeys.questionId, servedIds));
    const keyMap = new Map(keys.map((k) => [k.questionId, k.correctOptionId]));

    const passAnswers: Record<string, string> = {};
    for (const qId of servedIds) {
      passAnswers[qId] = keyMap.get(qId)!;
    }

    const subPass = await submitAcademyAttemptAction({
      attemptId: startPass.attemptId!,
      answers: passAnswers,
    });
    expect(subPass.passed).toBe(true);
    expect(subPass.certificationId).toBeDefined();

    const certsPass = await pgliteRaw.query<{
      id: string;
      user_id: string;
      valid_until: string | null;
      score_percent: number;
    }>(
      `SELECT id, user_id, valid_until, score_percent FROM public.academy_certifications WHERE attempt_id = $1;`,
      [startPass.attemptId!]
    );
    expect(certsPass.rows).toHaveLength(1);
    expect(certsPass.rows[0].user_id).toBe(USER_ID);
    expect(certsPass.rows[0].valid_until).not.toBeNull();
    expect(certsPass.rows[0].score_percent).toBe(100);
  });

  it("reveal policy: always reveals; on_pass reveals only on pass; never reveals neither", async () => {
    // 1. revealPolicy = 'always'
    await seedPublishedExam("always-exam", "always", 0, null, 100);
    authState.userId = USER_ID;
    authState.role = "user";

    const startAlways = await startAcademyAttemptAction({
      examSlug: "always-exam",
    });
    const subAlwaysFailed = await submitAcademyAttemptAction({
      attemptId: startAlways.attemptId!,
      answers: {}, // Failed (passPercent is 100)
    });
    expect(subAlwaysFailed.passed).toBe(false);
    expect(subAlwaysFailed.review).toBeDefined();
    expect(subAlwaysFailed.review).toHaveLength(4);
    expect(subAlwaysFailed.review![0].correctOptionId).toBeTruthy();

    // 2. revealPolicy = 'never'
    await seedPublishedExam("never-exam", "never", 0, null, 1);
    const startNever = await startAcademyAttemptAction({
      examSlug: "never-exam",
    });
    const [neverAtt] = await pgliteDb
      .select()
      .from(schema.academyAttempts)
      .where(eq(schema.academyAttempts.id, startNever.attemptId!));
    const neverServedIds = neverAtt.served.map((s) => s.questionId);
    const neverKeys = await pgliteDb
      .select()
      .from(schema.academyQuestionKeys)
      .where(inArray(schema.academyQuestionKeys.questionId, neverServedIds));
    const neverKeyMap = new Map(
      neverKeys.map((k) => [k.questionId, k.correctOptionId])
    );
    const neverPassAnswers: Record<string, string> = {};
    for (const qId of neverServedIds) {
      neverPassAnswers[qId] = neverKeyMap.get(qId)!;
    }

    const subNeverPassed = await submitAcademyAttemptAction({
      attemptId: startNever.attemptId!,
      answers: neverPassAnswers, // Passed 100%
    });
    expect(subNeverPassed.passed).toBe(true);
    expect(subNeverPassed.review).toBeUndefined();

    // 3. revealPolicy = 'on_pass'
    await seedPublishedExam("on-pass-exam", "on_pass", 0, null, 50);
    // 3a. on_pass when failed -> no review
    const startOnPassFail = await startAcademyAttemptAction({
      examSlug: "on-pass-exam",
    });
    const subOnPassFail = await submitAcademyAttemptAction({
      attemptId: startOnPassFail.attemptId!,
      answers: {},
    });
    expect(subOnPassFail.passed).toBe(false);
    expect(subOnPassFail.review).toBeUndefined();

    // 3b. on_pass when passed -> review included
    const startOnPassPass = await startAcademyAttemptAction({
      examSlug: "on-pass-exam",
    });
    const [att] = await pgliteDb
      .select()
      .from(schema.academyAttempts)
      .where(eq(schema.academyAttempts.id, startOnPassPass.attemptId!));

    const servedIds = att.served.map((s) => s.questionId);
    const keys = await pgliteDb
      .select()
      .from(schema.academyQuestionKeys)
      .where(inArray(schema.academyQuestionKeys.questionId, servedIds));
    const keyMap = new Map(keys.map((k) => [k.questionId, k.correctOptionId]));
    const passAnswers: Record<string, string> = {};
    for (const qId of servedIds) {
      passAnswers[qId] = keyMap.get(qId)!;
    }

    const subOnPassPass = await submitAcademyAttemptAction({
      attemptId: startOnPassPass.attemptId!,
      answers: passAnswers,
    });
    expect(subOnPassPass.passed).toBe(true);
    expect(subOnPassPass.review).toBeDefined();
    expect(subOnPassPass.review).toHaveLength(4);
  });

  it("exact pass check: 16/23 at 70% fails (69.57 rounds to 70), 17/23 passes, 7/10 passes, 6/10 fails, 1/4 at 50% fails, 2/4 at 50% passes, 100% and 0%", async () => {
    async function seedAndScore(
      slug: string,
      totalQuestions: number,
      passPercent: number,
      correctCount: number
    ) {
      authState.userId = ADMIN_ID;
      authState.role = "admin";
      const questions = Array.from({ length: totalQuestions }, (_, i) => ({
        prompt: `Question ${i + 1} for ${slug}?`,
        options: [
          { id: "opt_a", text: `Correct ${i + 1}` },
          { id: "opt_b", text: `Wrong ${i + 1}` },
        ],
        correctOptionId: "opt_a",
      }));

      const rawJson = JSON.stringify({
        schemaVersion: 1,
        exam: { slug, tier: "bronze" },
        version: {
          title: `Exam ${slug}`,
          description: "Precision pass check test.",
          timeLimitSeconds: 600,
          passPercent,
          questionsServed: totalQuestions,
          revealPolicy: "never",
          cooldownSeconds: 0,
          validityDays: null,
        },
        questions,
      });

      const draft = await saveExamDraftAction({ rawJson });
      expect(draft.success).toBe(true);
      const pub = await publishExamVersionAction({
        versionId: draft.versionId!,
      });
      expect(pub.success).toBe(true);

      authState.userId = USER_ID;
      authState.role = "user";

      const startRes = await startAcademyAttemptAction({ examSlug: slug });
      expect(startRes.success).toBe(true);

      const [att] = await pgliteDb
        .select()
        .from(schema.academyAttempts)
        .where(eq(schema.academyAttempts.id, startRes.attemptId!));

      const answers: Record<string, string> = {};
      for (let i = 0; i < att.served.length; i++) {
        answers[att.served[i].questionId] =
          i < correctCount ? "opt_a" : "opt_b";
      }

      return submitAcademyAttemptAction({
        attemptId: startRes.attemptId!,
        answers,
      });
    }

    // 16 of 23 at 70%: 16/23 = 69.565% -> Math.round is 70, but 16*100 (1600) < 70*23 (1610) -> MUST FAIL
    const res16of23 = await seedAndScore("exam-23-fail", 23, 70, 16);
    expect(res16of23.success).toBe(true);
    expect(res16of23.scorePercent).toBe(70);
    expect(res16of23.passed).toBe(false);

    // 17 of 23 at 70%: 1700 >= 1610 -> PASSES
    const res17of23 = await seedAndScore("exam-23-pass", 23, 70, 17);
    expect(res17of23.success).toBe(true);
    expect(res17of23.scorePercent).toBe(74);
    expect(res17of23.passed).toBe(true);

    // 7 of 10 at 70%: 700 >= 700 -> PASSES
    const res7of10 = await seedAndScore("exam-10-pass", 10, 70, 7);
    expect(res7of10.success).toBe(true);
    expect(res7of10.scorePercent).toBe(70);
    expect(res7of10.passed).toBe(true);

    // 6 of 10 at 70%: 600 < 700 -> FAILS
    const res6of10 = await seedAndScore("exam-10-fail", 10, 70, 6);
    expect(res6of10.success).toBe(true);
    expect(res6of10.scorePercent).toBe(60);
    expect(res6of10.passed).toBe(false);

    // 1 of 4 at 50%: 100 < 200 -> FAILS
    const res1of4 = await seedAndScore("exam-4-fail", 4, 50, 1);
    expect(res1of4.success).toBe(true);
    expect(res1of4.scorePercent).toBe(25);
    expect(res1of4.passed).toBe(false);

    // 2 of 4 at 50%: 200 >= 200 -> PASSES
    const res2of4 = await seedAndScore("exam-4-pass", 4, 50, 2);
    expect(res2of4.success).toBe(true);
    expect(res2of4.scorePercent).toBe(50);
    expect(res2of4.passed).toBe(true);

    // 100% and 0%
    const res100 = await seedAndScore("exam-4-full", 4, 50, 4);
    expect(res100.scorePercent).toBe(100);
    expect(res100.passed).toBe(true);

    const res0 = await seedAndScore("exam-4-zero", 4, 50, 0);
    expect(res0.scorePercent).toBe(0);
    expect(res0.passed).toBe(false);
  });

  it("served integrity: start serves exactly questions_served distinct questions from published version with exact option id permutations", async () => {
    const { versionId } = await seedPublishedExam("served-check");
    authState.userId = USER_ID;
    authState.role = "user";

    const versionQuestions = await pgliteDb
      .select({
        id: schema.academyQuestions.id,
        options: schema.academyQuestions.options,
      })
      .from(schema.academyQuestions)
      .where(eq(schema.academyQuestions.versionId, versionId));

    const questionMap = new Map(
      versionQuestions.map((q) => [
        q.id,
        (q.options as Array<{ id: string; text: string }>).map((o) => o.id),
      ])
    );

    const startRes = await startAcademyAttemptAction({
      examSlug: "served-check",
    });
    expect(startRes.success).toBe(true);

    const [attempt] = await pgliteDb
      .select()
      .from(schema.academyAttempts)
      .where(eq(schema.academyAttempts.id, startRes.attemptId!));

    // Exactly questions_served (4) and all distinct
    expect(attempt.served).toHaveLength(4);
    const servedIds = attempt.served.map((s) => s.questionId);
    expect(new Set(servedIds).size).toBe(4);

    // Every served question belongs to the published version and optionOrder is an exact permutation
    for (const entry of attempt.served) {
      const originalOptionIds = questionMap.get(entry.questionId);
      expect(originalOptionIds).toBeDefined();
      expect(entry.optionOrder).toHaveLength(originalOptionIds!.length);
      expect([...entry.optionOrder].sort()).toEqual(
        [...originalOptionIds!].sort()
      );
    }
  });

  it("attempt isolation: getAcademyAttemptDetail returns null for another user's attempt id and for a non-existent id", async () => {
    await seedPublishedExam();
    authState.userId = USER_ID;
    authState.role = "user";

    const startRes = await startAcademyAttemptAction({
      examSlug: "shonen-trivia",
    });
    expect(startRes.success).toBe(true);

    const ownDetail = await getAcademyAttemptDetail(
      startRes.attemptId!,
      USER_ID
    );
    expect(ownDetail).not.toBeNull();

    const otherUserDetail = await getAcademyAttemptDetail(
      startRes.attemptId!,
      OTHER_USER_ID
    );
    const nonExistentDetail = await getAcademyAttemptDetail(
      "99999999-9999-4999-8999-999999999999",
      USER_ID
    );

    expect(otherUserDetail).toBeNull();
    expect(nonExistentDetail).toBeNull();
    expect(otherUserDetail).toBe(nonExistentDetail);
  });
});
