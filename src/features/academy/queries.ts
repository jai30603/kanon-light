import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, desc, asc, and, sql, inArray } from "drizzle-orm";
import { requireAdmin } from "@/features/admin/auth";
import { getCachedAcademyConfigSetting } from "@/features/admin/settings-query";

export interface AdminExamQuestionPreview {
  id: string;
  position: number;
  prompt: string;
  options: Array<{ id: string; text: string }>;
  correctOptionId: string;
  explanation: string | null;
}

export interface AdminExamVersionListItem {
  id: string;
  versionNumber: number;
  status: string;
  title: string;
  description: string;
  timeLimitSeconds: number;
  passPercent: number;
  questionsServed: number;
  revealPolicy: string;
  cooldownSeconds: number;
  validityDays: number | null;
  publishedAt: Date | null;
  createdAt: Date;
  questionCount: number;
  questions: AdminExamQuestionPreview[];
}

export interface AdminExamListItem {
  id: string;
  slug: string;
  tier: string;
  status: string;
  createdAt: Date;
  versions: AdminExamVersionListItem[];
}

/**
 * Fetches all exams with their versions and questions for the Admin Academy console.
 * Strictly checks requireAdmin before execution.
 */
export async function getAdminExamsList(): Promise<AdminExamListItem[]> {
  const auth = await requireAdmin();
  if (!auth.ok) {
    throw new Error("Unauthorized");
  }

  const exams = await db
    .select()
    .from(schema.academyExams)
    .orderBy(desc(schema.academyExams.createdAt));

  const results: AdminExamListItem[] = [];

  for (const exam of exams) {
    const versions = await db
      .select()
      .from(schema.academyExamVersions)
      .where(eq(schema.academyExamVersions.examId, exam.id))
      .orderBy(desc(schema.academyExamVersions.versionNumber));

    const versionItems: AdminExamVersionListItem[] = [];

    for (const v of versions) {
      const questions = await db
        .select()
        .from(schema.academyQuestions)
        .where(eq(schema.academyQuestions.versionId, v.id))
        .orderBy(asc(schema.academyQuestions.position));

      const questionPreviews: AdminExamQuestionPreview[] = [];

      for (const q of questions) {
        const [key] = await db
          .select()
          .from(schema.academyQuestionKeys)
          .where(eq(schema.academyQuestionKeys.questionId, q.id))
          .limit(1);

        questionPreviews.push({
          id: q.id,
          position: q.position,
          prompt: q.prompt,
          options: q.options as Array<{ id: string; text: string }>,
          correctOptionId: key ? key.correctOptionId : "",
          explanation: key ? key.explanation : null,
        });
      }

      versionItems.push({
        id: v.id,
        versionNumber: v.versionNumber,
        status: v.status,
        title: v.title,
        description: v.description,
        timeLimitSeconds: v.timeLimitSeconds,
        passPercent: v.passPercent,
        questionsServed: v.questionsServed,
        revealPolicy: v.revealPolicy,
        cooldownSeconds: v.cooldownSeconds,
        validityDays: v.validityDays,
        publishedAt: v.publishedAt,
        createdAt: v.createdAt,
        questionCount: questions.length,
        questions: questionPreviews,
      });
    }

    results.push({
      id: exam.id,
      slug: exam.slug,
      tier: exam.tier,
      status: exam.status,
      createdAt: exam.createdAt,
      versions: versionItems,
    });
  }

  return results;
}

import { isCertificationValid, type UserExamStatus } from "./status";
export type { UserExamStatus };

export interface PublishedExamListItem {
  id: string;
  slug: string;
  tier: string;
  version: {
    id: string;
    versionNumber: number;
    title: string;
    description: string;
    timeLimitSeconds: number;
    passPercent: number;
    questionsServed: number;
    cooldownSeconds: number;
    validityDays: number | null;
  };
  userStatus: UserExamStatus;
}

export interface AcademyCatalogResult {
  enabled: boolean;
  exams: PublishedExamListItem[];
}

function extractRows<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (
    res &&
    typeof res === "object" &&
    "rows" in res &&
    Array.isArray((res as { rows: unknown[] }).rows)
  ) {
    return (res as { rows: unknown[] }).rows as T[];
  }
  return [];
}

/**
 * Helper to compute a user's status for a given published exam.
 */
async function computeUserExamStatus(
  userId: string,
  examId: string,
  cooldownSeconds: number
): Promise<UserExamStatus> {
  // 1. Check for in-progress attempt
  const [inProgress] = await db
    .select({
      id: schema.academyAttempts.id,
      expiresAt: schema.academyAttempts.expiresAt,
    })
    .from(schema.academyAttempts)
    .where(
      and(
        eq(schema.academyAttempts.userId, userId),
        eq(schema.academyAttempts.examId, examId),
        eq(schema.academyAttempts.status, "in_progress")
      )
    )
    .limit(1);

  if (inProgress) {
    // Check if expired via SQL now()
    interface ExpiredCheck {
      isExpired: boolean;
    }
    const checkRaw = await db.execute(
      sql`SELECT (now() >= ${schema.academyAttempts.expiresAt}) AS "isExpired"
          FROM ${schema.academyAttempts}
          WHERE ${schema.academyAttempts.id} = ${inProgress.id};`
    );
    if (extractRows<ExpiredCheck>(checkRaw)[0]?.isExpired) {
      await db
        .update(schema.academyAttempts)
        .set({ status: "expired" })
        .where(eq(schema.academyAttempts.id, inProgress.id));
    } else {
      return { type: "in_progress", attemptId: inProgress.id };
    }
  }

  // 2. Check for active (valid) certification
  const [activeCert] = await db
    .select({
      id: schema.academyCertifications.id,
      validUntil: schema.academyCertifications.validUntil,
    })
    .from(schema.academyCertifications)
    .where(
      and(
        eq(schema.academyCertifications.userId, userId),
        eq(schema.academyCertifications.examId, examId),
        sql`(${schema.academyCertifications.validUntil} IS NULL OR ${schema.academyCertifications.validUntil} > now())`
      )
    )
    .orderBy(desc(schema.academyCertifications.issuedAt))
    .limit(1);

  if (activeCert) {
    return {
      type: "certified",
      validUntil: activeCert.validUntil,
      certificationId: activeCert.id,
    };
  }

  // 3. Check for expired certification
  const [expiredCert] = await db
    .select({ id: schema.academyCertifications.id })
    .from(schema.academyCertifications)
    .where(
      and(
        eq(schema.academyCertifications.userId, userId),
        eq(schema.academyCertifications.examId, examId),
        sql`${schema.academyCertifications.validUntil} <= now()`
      )
    )
    .orderBy(desc(schema.academyCertifications.issuedAt))
    .limit(1);

  if (expiredCert) {
    return { type: "expired" };
  }

  // 4. Check cooldown on latest finished attempt (submitted or expired)
  interface CooldownRow {
    remainingSeconds: number;
  }
  const cooldownRaw = await db.execute(
    sql`SELECT GREATEST(0, CEIL(EXTRACT(EPOCH FROM ((COALESCE(${schema.academyAttempts.submittedAt}, ${schema.academyAttempts.expiresAt}) + (${cooldownSeconds} * interval '1 second')) - now()))))::int AS "remainingSeconds"
        FROM ${schema.academyAttempts}
        WHERE ${schema.academyAttempts.userId} = ${userId}
          AND ${schema.academyAttempts.examId} = ${examId}
          AND ${schema.academyAttempts.status} IN ('submitted', 'expired')
        ORDER BY COALESCE(${schema.academyAttempts.submittedAt}, ${schema.academyAttempts.expiresAt}) DESC
        LIMIT 1;`
  );

  const latestFinished = extractRows<CooldownRow>(cooldownRaw)[0];
  if (latestFinished && Number(latestFinished.remainingSeconds) > 0) {
    return {
      type: "cooldown",
      remainingSeconds: Number(latestFinished.remainingSeconds),
    };
  }

  return { type: "available" };
}

/**
 * Fetches the public Academy exam catalog.
 * When academy_config.enabled is false, makes ZERO database reads and returns { enabled: false, exams: [] }.
 */
export async function getAcademyCatalog(
  userId?: string
): Promise<AcademyCatalogResult> {
  const config = await getCachedAcademyConfigSetting();
  if (!config.success || !config.value.enabled) {
    return { enabled: false, exams: [] };
  }

  const exams = await db
    .select()
    .from(schema.academyExams)
    .where(eq(schema.academyExams.status, "published"))
    .orderBy(asc(schema.academyExams.createdAt));

  const items: PublishedExamListItem[] = [];

  for (const exam of exams) {
    const [version] = await db
      .select()
      .from(schema.academyExamVersions)
      .where(
        and(
          eq(schema.academyExamVersions.examId, exam.id),
          eq(schema.academyExamVersions.status, "published")
        )
      )
      .limit(1);

    if (!version) continue;

    const userStatus: UserExamStatus = userId
      ? await computeUserExamStatus(userId, exam.id, version.cooldownSeconds)
      : { type: "available" };

    items.push({
      id: exam.id,
      slug: exam.slug,
      tier: exam.tier,
      version: {
        id: version.id,
        versionNumber: version.versionNumber,
        title: version.title,
        description: version.description,
        timeLimitSeconds: version.timeLimitSeconds,
        passPercent: version.passPercent,
        questionsServed: version.questionsServed,
        cooldownSeconds: version.cooldownSeconds,
        validityDays: version.validityDays,
      },
      userStatus,
    });
  }

  return { enabled: true, exams: items };
}

export interface AcademyExamDetailResult {
  exam: {
    id: string;
    slug: string;
    tier: string;
  };
  version: {
    id: string;
    versionNumber: number;
    title: string;
    description: string;
    timeLimitSeconds: number;
    passPercent: number;
    questionsServed: number;
    cooldownSeconds: number;
    validityDays: number | null;
    revealPolicy: string;
  };
  userStatus: UserExamStatus;
}

/**
 * Fetches exam details for the exam landing / rules screen.
 * When disabled, makes zero database queries and returns null.
 */
export async function getAcademyExamDetail(
  slug: string,
  userId?: string
): Promise<AcademyExamDetailResult | null> {
  const config = await getCachedAcademyConfigSetting();
  if (!config.success || !config.value.enabled) {
    return null;
  }

  const [exam] = await db
    .select()
    .from(schema.academyExams)
    .where(
      and(
        eq(schema.academyExams.slug, slug),
        eq(schema.academyExams.status, "published")
      )
    )
    .limit(1);

  if (!exam) return null;

  const [version] = await db
    .select()
    .from(schema.academyExamVersions)
    .where(
      and(
        eq(schema.academyExamVersions.examId, exam.id),
        eq(schema.academyExamVersions.status, "published")
      )
    )
    .limit(1);

  if (!version) return null;

  const userStatus: UserExamStatus = userId
    ? await computeUserExamStatus(userId, exam.id, version.cooldownSeconds)
    : { type: "available" };

  return {
    exam: {
      id: exam.id,
      slug: exam.slug,
      tier: exam.tier,
    },
    version: {
      id: version.id,
      versionNumber: version.versionNumber,
      title: version.title,
      description: version.description,
      timeLimitSeconds: version.timeLimitSeconds,
      passPercent: version.passPercent,
      questionsServed: version.questionsServed,
      cooldownSeconds: version.cooldownSeconds,
      validityDays: version.validityDays,
      revealPolicy: version.revealPolicy,
    },
    userStatus,
  };
}

export interface TakingQuestionOption {
  id: string;
  text: string;
}

export interface TakingQuestion {
  id: string;
  position: number;
  prompt: string;
  options: TakingQuestionOption[];
}

export interface TakingScreenData {
  status: "in_progress";
  id: string;
  examSlug: string;
  examTier: string;
  versionTitle: string;
  timeLimitSeconds: number;
  startedAt: Date;
  expiresAt: Date;
  questions: TakingQuestion[];
  initialAnswers: Record<string, string>;
}

export interface ReviewQuestionItem {
  id: string;
  position: number;
  prompt: string;
  options: TakingQuestionOption[];
  selectedOptionId: string | null;
  correctOptionId: string;
  isCorrect: boolean;
  explanation: string | null;
}

export interface ResultScreenData {
  status: "submitted";
  id: string;
  examSlug: string;
  examTier: string;
  versionTitle: string;
  passPercent: number;
  scoreCorrect: number | null;
  scoreTotal: number | null;
  scorePercent: number | null;
  passed: boolean | null;
  submittedAt: Date | null;
  expiresAt: Date;
  certification: {
    id: string;
    issuedAt: Date;
    validUntil: Date | null;
  } | null;
  review: ReviewQuestionItem[] | null;
}

export interface ExpiredScreenData {
  status: "expired";
  id: string;
  examSlug: string;
  examTier: string;
  versionTitle: string;
  expiresAt: Date;
}

export type AttemptDetailResult =
  TakingScreenData | ResultScreenData | ExpiredScreenData;

/**
 * Fetches taking screen or result screen data for an attempt.
 * Strictly verifies ownership (attempt.userId === userId); returns null on mismatch or not found.
 * Never leaks answer keys when attempt is in_progress!
 */
export async function getAcademyAttemptDetail(
  attemptId: string,
  userId: string
): Promise<AttemptDetailResult | null> {
  const config = await getCachedAcademyConfigSetting();
  if (!config.success || !config.value.enabled) {
    return null;
  }

  const [attempt] = await db
    .select()
    .from(schema.academyAttempts)
    .where(
      and(
        eq(schema.academyAttempts.id, attemptId),
        eq(schema.academyAttempts.userId, userId)
      )
    )
    .limit(1);

  if (!attempt) return null;

  const [exam] = await db
    .select()
    .from(schema.academyExams)
    .where(eq(schema.academyExams.id, attempt.examId))
    .limit(1);

  if (!exam) return null;

  const [version] = await db
    .select()
    .from(schema.academyExamVersions)
    .where(eq(schema.academyExamVersions.id, attempt.versionId))
    .limit(1);

  if (!version) return null;

  // 1. In-progress attempt
  if (attempt.status === "in_progress") {
    // Check if expired via SQL now()
    interface ExpiredCheck {
      isExpired: boolean;
    }
    const checkRaw = await db.execute(
      sql`SELECT (now() >= ${schema.academyAttempts.expiresAt}) AS "isExpired"
          FROM ${schema.academyAttempts}
          WHERE ${schema.academyAttempts.id} = ${attempt.id};`
    );

    if (extractRows<ExpiredCheck>(checkRaw)[0]?.isExpired) {
      await db
        .update(schema.academyAttempts)
        .set({ status: "expired" })
        .where(eq(schema.academyAttempts.id, attempt.id));

      return {
        status: "expired",
        id: attempt.id,
        examSlug: exam.slug,
        examTier: exam.tier,
        versionTitle: version.title,
        expiresAt: attempt.expiresAt,
      };
    }

    // Fetch questions for this version
    const allQuestions = await db
      .select({
        id: schema.academyQuestions.id,
        position: schema.academyQuestions.position,
        prompt: schema.academyQuestions.prompt,
        options: schema.academyQuestions.options,
      })
      .from(schema.academyQuestions)
      .where(eq(schema.academyQuestions.versionId, version.id));

    const qMap = new Map(allQuestions.map((q) => [q.id, q]));

    // Build questions in served order with options in served optionOrder.
    // ZERO answer keys or explanations are loaded or returned!
    const servedQuestions: TakingQuestion[] = [];
    for (let i = 0; i < attempt.served.length; i++) {
      const entry = attempt.served[i];
      const q = qMap.get(entry.questionId);
      if (!q) continue;

      const rawOptions = q.options as Array<{ id: string; text: string }>;
      const optMap = new Map(rawOptions.map((o) => [o.id, o]));
      const orderedOptions: TakingQuestionOption[] = entry.optionOrder
        .map((optId) => optMap.get(optId))
        .filter((o): o is { id: string; text: string } => Boolean(o));

      servedQuestions.push({
        id: q.id,
        position: i + 1,
        prompt: q.prompt,
        options: orderedOptions,
      });
    }

    return {
      status: "in_progress",
      id: attempt.id,
      examSlug: exam.slug,
      examTier: exam.tier,
      versionTitle: version.title,
      timeLimitSeconds: version.timeLimitSeconds,
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      questions: servedQuestions,
      initialAnswers: attempt.answers || {},
    };
  }

  // 2. Submitted attempt
  if (attempt.status === "submitted") {
    let certification: {
      id: string;
      issuedAt: Date;
      validUntil: Date | null;
    } | null = null;

    if (attempt.passed) {
      const [cert] = await db
        .select({
          id: schema.academyCertifications.id,
          issuedAt: schema.academyCertifications.issuedAt,
          validUntil: schema.academyCertifications.validUntil,
        })
        .from(schema.academyCertifications)
        .where(eq(schema.academyCertifications.attemptId, attempt.id))
        .limit(1);

      if (cert) {
        certification = {
          id: cert.id,
          issuedAt: cert.issuedAt,
          validUntil: cert.validUntil,
        };
      }
    }

    const shouldReveal =
      version.revealPolicy === "always" ||
      (version.revealPolicy === "on_pass" && attempt.passed === true);

    let review: ReviewQuestionItem[] | null = null;

    if (shouldReveal) {
      const servedQuestionIds = attempt.served.map((s) => s.questionId);
      const keys = await db
        .select()
        .from(schema.academyQuestionKeys)
        .where(
          inArray(schema.academyQuestionKeys.questionId, servedQuestionIds)
        );

      const keyMap = new Map(keys.map((k) => [k.questionId, k]));

      const allQuestions = await db
        .select({
          id: schema.academyQuestions.id,
          position: schema.academyQuestions.position,
          prompt: schema.academyQuestions.prompt,
          options: schema.academyQuestions.options,
        })
        .from(schema.academyQuestions)
        .where(eq(schema.academyQuestions.versionId, version.id));

      const qMap = new Map(allQuestions.map((q) => [q.id, q]));

      review = [];
      for (let i = 0; i < attempt.served.length; i++) {
        const entry = attempt.served[i];
        const q = qMap.get(entry.questionId);
        const key = keyMap.get(entry.questionId);
        if (!q) continue;

        const rawOptions = q.options as Array<{ id: string; text: string }>;
        const optMap = new Map(rawOptions.map((o) => [o.id, o]));
        const orderedOptions: TakingQuestionOption[] = entry.optionOrder
          .map((optId) => optMap.get(optId))
          .filter((o): o is { id: string; text: string } => Boolean(o));

        const selectedOptionId =
          attempt.answers && attempt.answers[entry.questionId]
            ? attempt.answers[entry.questionId]
            : null;

        const isCorrect = Boolean(
          key && selectedOptionId && selectedOptionId === key.correctOptionId
        );

        review.push({
          id: q.id,
          position: i + 1,
          prompt: q.prompt,
          options: orderedOptions,
          selectedOptionId,
          correctOptionId: key ? key.correctOptionId : "",
          isCorrect,
          explanation: key?.explanation || null,
        });
      }
    }

    return {
      status: "submitted",
      id: attempt.id,
      examSlug: exam.slug,
      examTier: exam.tier,
      versionTitle: version.title,
      passPercent: version.passPercent,
      scoreCorrect: attempt.scoreCorrect,
      scoreTotal: attempt.scoreTotal,
      scorePercent: attempt.scorePercent,
      passed: attempt.passed,
      submittedAt: attempt.submittedAt,
      expiresAt: attempt.expiresAt,
      certification,
      review,
    };
  }

  // 3. Expired attempt
  return {
    status: "expired",
    id: attempt.id,
    examSlug: exam.slug,
    examTier: exam.tier,
    versionTitle: version.title,
    expiresAt: attempt.expiresAt,
  };
}

export interface AcademyCertificateItem {
  id: string;
  referenceCode: string;
  examId: string;
  examSlug: string;
  examTier: string;
  versionId: string;
  examTitle: string;
  attemptId: string;
  holderName: string;
  scorePercent: number;
  issuedAt: Date;
  validUntil: Date | null;
  isValid: boolean;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Lists all Academy certificates owned by the given user.
 * When academy_config.enabled is false, makes ZERO Academy queries and returns [].
 */
export async function getOwnCertificates(
  userId: string
): Promise<AcademyCertificateItem[]> {
  const config = await getCachedAcademyConfigSetting();
  if (!config.success || !config.value.enabled) {
    return [];
  }

  const rows = await db
    .select({
      id: schema.academyCertifications.id,
      examId: schema.academyCertifications.examId,
      examSlug: schema.academyExams.slug,
      examTier: schema.academyExams.tier,
      versionId: schema.academyCertifications.versionId,
      examTitle: schema.academyExamVersions.title,
      attemptId: schema.academyCertifications.attemptId,
      displayName: schema.profiles.displayName,
      username: schema.profiles.username,
      scorePercent: schema.academyCertifications.scorePercent,
      issuedAt: schema.academyCertifications.issuedAt,
      validUntil: schema.academyCertifications.validUntil,
      dbNow: sql<Date>`now()`,
    })
    .from(schema.academyCertifications)
    .innerJoin(
      schema.academyExams,
      eq(schema.academyCertifications.examId, schema.academyExams.id)
    )
    .innerJoin(
      schema.academyExamVersions,
      eq(schema.academyCertifications.versionId, schema.academyExamVersions.id)
    )
    .innerJoin(
      schema.profiles,
      eq(schema.academyCertifications.userId, schema.profiles.id)
    )
    .where(eq(schema.academyCertifications.userId, userId))
    .orderBy(desc(schema.academyCertifications.issuedAt));

  return rows.map((row) => ({
    id: row.id,
    referenceCode: row.id.slice(0, 8).toUpperCase(),
    examId: row.examId,
    examSlug: row.examSlug,
    examTier: row.examTier,
    versionId: row.versionId,
    examTitle: row.examTitle,
    attemptId: row.attemptId,
    holderName: row.displayName?.trim() || row.username,
    scorePercent: row.scorePercent,
    issuedAt: row.issuedAt,
    validUntil: row.validUntil,
    isValid: isCertificationValid(row.validUntil, new Date(row.dbNow)),
  }));
}

/**
 * Fetches a single Academy certificate strictly owned by userId.
 * Returns null if Academy is disabled, id is invalid/unknown, or belongs to another user.
 */
export async function getOwnCertificate(
  userId: string,
  certificationId: string
): Promise<AcademyCertificateItem | null> {
  const config = await getCachedAcademyConfigSetting();
  if (!config.success || !config.value.enabled) {
    return null;
  }

  if (!UUID_REGEX.test(certificationId)) {
    return null;
  }

  const [row] = await db
    .select({
      id: schema.academyCertifications.id,
      examId: schema.academyCertifications.examId,
      examSlug: schema.academyExams.slug,
      examTier: schema.academyExams.tier,
      versionId: schema.academyCertifications.versionId,
      examTitle: schema.academyExamVersions.title,
      attemptId: schema.academyCertifications.attemptId,
      displayName: schema.profiles.displayName,
      username: schema.profiles.username,
      scorePercent: schema.academyCertifications.scorePercent,
      issuedAt: schema.academyCertifications.issuedAt,
      validUntil: schema.academyCertifications.validUntil,
      dbNow: sql<Date>`now()`,
    })
    .from(schema.academyCertifications)
    .innerJoin(
      schema.academyExams,
      eq(schema.academyCertifications.examId, schema.academyExams.id)
    )
    .innerJoin(
      schema.academyExamVersions,
      eq(schema.academyCertifications.versionId, schema.academyExamVersions.id)
    )
    .innerJoin(
      schema.profiles,
      eq(schema.academyCertifications.userId, schema.profiles.id)
    )
    .where(
      and(
        eq(schema.academyCertifications.id, certificationId),
        eq(schema.academyCertifications.userId, userId)
      )
    )
    .limit(1);

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    referenceCode: row.id.slice(0, 8).toUpperCase(),
    examId: row.examId,
    examSlug: row.examSlug,
    examTier: row.examTier,
    versionId: row.versionId,
    examTitle: row.examTitle,
    attemptId: row.attemptId,
    holderName: row.displayName?.trim() || row.username,
    scorePercent: row.scorePercent,
    issuedAt: row.issuedAt,
    validUntil: row.validUntil,
    isValid: isCertificationValid(row.validUntil, new Date(row.dbNow)),
  };
}
