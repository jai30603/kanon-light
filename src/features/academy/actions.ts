"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, sql, inArray } from "drizzle-orm";
import crypto from "node:crypto";
import { requireAdmin } from "@/features/admin/auth";
import { requireActiveUser } from "@/lib/auth/active-user";
import { getCachedAcademyConfigSetting } from "@/features/admin/settings-query";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import {
  validateExamJson,
  type ValidationError,
  type ValidationSummary,
} from "./import-schema";
import { AcademyBusinessError } from "./errors";

export interface DryRunResult {
  status: "new_exam" | "new_version" | "replace_draft";
  message: string;
  existingDraftVersionNumber?: number;
  targetVersionNumber: number;
  requiresConfirmation?: boolean;
}

export interface ValidateExamActionResult {
  success: boolean;
  error?: string;
  errors?: ValidationError[];
  warnings?: ValidationError[];
  summary?: ValidationSummary;
  dryRun?: DryRunResult;
}

export interface SaveExamDraftActionResult {
  success: boolean;
  error?: string;
  errors?: ValidationError[];
  warnings?: ValidationError[];
  versionId?: string;
  examId?: string;
  versionNumber?: number;
  requiresConfirmation?: boolean;
}

export interface PublishExamVersionActionResult {
  success: boolean;
  error?: string;
  versionId?: string;
  examId?: string;
}

/**
 * 1. Validate exam JSON action (Dry Run).
 * Validates syntax and rules, reads database to report save outcome, never writes.
 */
export async function validateExamJsonAction(
  rawJson: string
): Promise<ValidateExamActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }
  const session = auth.user;

  const rateLimit = await checkRateLimit({
    key: `user:${session.user.id}:academy:validate`,
    maxAttempts: 60,
    windowMs: 60 * 60 * 1000,
  });
  if (!rateLimit.success) {
    return {
      success: false,
      error: "Too many requests. Please try again later.",
    };
  }

  const validation = validateExamJson(rawJson);
  if (!validation.ok || !validation.data) {
    return {
      success: false,
      error: "Validation failed.",
      errors: validation.errors,
      warnings: validation.warnings,
    };
  }

  const payload = validation.data;

  try {
    // Database read-only dry run check
    const [existingExam] = await db
      .select()
      .from(schema.academyExams)
      .where(eq(schema.academyExams.slug, payload.exam.slug))
      .limit(1);

    if (!existingExam) {
      return {
        success: true,
        dryRun: {
          status: "new_exam",
          message:
            "New exam will be created; initial draft version 1 will be created.",
          targetVersionNumber: 1,
        },
        summary: validation.summary,
        warnings: validation.warnings,
      };
    }

    // Tier check against existing exam
    if (existingExam.tier !== payload.exam.tier) {
      return {
        success: false,
        error: `Tier mismatch with existing exam "${payload.exam.slug}". Existing tier is "${existingExam.tier}", but import payload specifies "${payload.exam.tier}".`,
        errors: [
          {
            path: "exam.tier",
            message: `Tier mismatch: existing exam is "${existingExam.tier}".`,
          },
        ],
        warnings: validation.warnings,
      };
    }

    // Check existing versions for this exam
    const versions = await db
      .select({
        versionNumber: schema.academyExamVersions.versionNumber,
        status: schema.academyExamVersions.status,
      })
      .from(schema.academyExamVersions)
      .where(eq(schema.academyExamVersions.examId, existingExam.id));

    const draftVer = versions.find((v) => v.status === "draft");

    if (draftVer) {
      return {
        success: true,
        dryRun: {
          status: "replace_draft",
          message: `Will replace existing draft version ${draftVer.versionNumber}. Confirmation required.`,
          existingDraftVersionNumber: draftVer.versionNumber,
          targetVersionNumber: draftVer.versionNumber,
          requiresConfirmation: true,
        },
        summary: validation.summary,
        warnings: validation.warnings,
      };
    }

    const maxVersionNumber =
      versions.length > 0
        ? Math.max(...versions.map((v) => v.versionNumber))
        : 0;

    return {
      success: true,
      dryRun: {
        status: "new_version",
        message: `New draft version ${maxVersionNumber + 1} will be created.`,
        targetVersionNumber: maxVersionNumber + 1,
      },
      summary: validation.summary,
      warnings: validation.warnings,
    };
  } catch (err) {
    if (err instanceof AcademyBusinessError) {
      return { success: false, error: err.message };
    }
    logger.error("validateExamJsonAction unexpected error", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

/**
 * 2. Save exam draft action.
 * Re-validates payload on server, executes inside a single transaction.
 */
export async function saveExamDraftAction({
  rawJson,
  confirmReplaceDraft,
}: {
  rawJson: string;
  confirmReplaceDraft?: boolean;
}): Promise<SaveExamDraftActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }
  const session = auth.user;

  const rateLimit = await checkRateLimit({
    key: `user:${session.user.id}:academy:save`,
    maxAttempts: 30,
    windowMs: 60 * 60 * 1000,
  });
  if (!rateLimit.success) {
    return {
      success: false,
      error: "Too many requests. Please try again later.",
    };
  }

  // Re-validate on server (never trust client)
  const validation = validateExamJson(rawJson);
  if (!validation.ok || !validation.data) {
    return {
      success: false,
      error: "Validation failed.",
      errors: validation.errors,
      warnings: validation.warnings,
    };
  }

  const payload = validation.data;

  try {
    const result = await db.transaction(async (tx) => {
      // 1. Find or create exam
      const [existingExam] = await tx
        .select()
        .from(schema.academyExams)
        .where(eq(schema.academyExams.slug, payload.exam.slug))
        .limit(1);

      let examId: string;
      let targetVersionNumber = 1;

      if (existingExam) {
        if (existingExam.tier !== payload.exam.tier) {
          throw new AcademyBusinessError(
            `Tier mismatch with existing exam "${payload.exam.slug}". Existing: ${existingExam.tier}, import: ${payload.exam.tier}`
          );
        }

        examId = existingExam.id;

        // Check for existing draft version
        const [existingDraft] = await tx
          .select()
          .from(schema.academyExamVersions)
          .where(
            and(
              eq(schema.academyExamVersions.examId, examId),
              eq(schema.academyExamVersions.status, "draft")
            )
          )
          .limit(1);

        if (existingDraft) {
          if (!confirmReplaceDraft) {
            return {
              needsConfirmation: true,
              message: `Draft version ${existingDraft.versionNumber} already exists. Confirm replacement to proceed.`,
            };
          }

          // Delete existing draft version (questions and keys cascade)
          await tx
            .delete(schema.academyExamVersions)
            .where(eq(schema.academyExamVersions.id, existingDraft.id));

          targetVersionNumber = existingDraft.versionNumber;
        } else {
          // No draft version exists, find highest version number
          const [maxRow] = await tx
            .select({
              max: sql<number>`COALESCE(MAX(${schema.academyExamVersions.versionNumber}), 0)`,
            })
            .from(schema.academyExamVersions)
            .where(eq(schema.academyExamVersions.examId, examId));

          targetVersionNumber = Number(maxRow?.max ?? 0) + 1;
        }
      } else {
        const [newExam] = await tx
          .insert(schema.academyExams)
          .values({
            slug: payload.exam.slug,
            tier: payload.exam.tier,
            status: "draft",
            createdBy: session.user.id,
          })
          .returning({ id: schema.academyExams.id });

        examId = newExam.id;
        targetVersionNumber = 1;
      }

      // 2. Insert new draft version
      const [newVersion] = await tx
        .insert(schema.academyExamVersions)
        .values({
          examId,
          versionNumber: targetVersionNumber,
          status: "draft",
          title: payload.version.title,
          description: payload.version.description,
          timeLimitSeconds: payload.version.timeLimitSeconds,
          passPercent: payload.version.passPercent,
          questionsServed: payload.version.questionsServed,
          revealPolicy: payload.version.revealPolicy,
          cooldownSeconds: payload.version.cooldownSeconds,
          validityDays: payload.version.validityDays,
        })
        .returning({ id: schema.academyExamVersions.id });

      // 3. Insert questions and question keys in given order
      for (let i = 0; i < payload.questions.length; i++) {
        const q = payload.questions[i];
        const [qRow] = await tx
          .insert(schema.academyQuestions)
          .values({
            versionId: newVersion.id,
            position: i + 1,
            prompt: q.prompt,
            options: q.options,
          })
          .returning({ id: schema.academyQuestions.id });

        // Answer keys are written ONLY to academy_question_keys
        await tx.insert(schema.academyQuestionKeys).values({
          questionId: qRow.id,
          correctOptionId: q.correctOptionId,
          explanation: q.explanation || null,
        });
      }

      return {
        needsConfirmation: false,
        versionId: newVersion.id,
        examId,
        versionNumber: targetVersionNumber,
      };
    });

    if (result.needsConfirmation) {
      return {
        success: false,
        error: result.message,
        requiresConfirmation: true,
      };
    }

    return {
      success: true,
      versionId: result.versionId,
      examId: result.examId,
      versionNumber: result.versionNumber,
      warnings: validation.warnings,
    };
  } catch (err) {
    if (err instanceof AcademyBusinessError) {
      return {
        success: false,
        error: err.message,
      };
    }
    logger.error("saveExamDraftAction unexpected error", err);
    return {
      success: false,
      error: "Something went wrong. Please try again.",
    };
  }
}

/**
 * 3. Publish exam version action.
 * Retires current published version, activates draft version with published_at = now(),
 * and marks exam as published in a single transaction.
 */
export async function publishExamVersionAction({
  versionId,
}: {
  versionId: string;
}): Promise<PublishExamVersionActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }
  const session = auth.user;

  const rateLimit = await checkRateLimit({
    key: `user:${session.user.id}:academy:publish`,
    maxAttempts: 30,
    windowMs: 60 * 60 * 1000,
  });
  if (!rateLimit.success) {
    return {
      success: false,
      error: "Too many requests. Please try again later.",
    };
  }

  try {
    const result = await db.transaction(async (tx) => {
      // 1. Fetch target version
      const [version] = await tx
        .select()
        .from(schema.academyExamVersions)
        .where(eq(schema.academyExamVersions.id, versionId))
        .limit(1);

      if (!version) {
        throw new AcademyBusinessError("Exam version not found.");
      }

      if (version.status !== "draft") {
        throw new AcademyBusinessError(
          `Only draft versions can be published (version status is "${version.status}").`
        );
      }

      // 2. Fetch questions for this version
      const questions = await tx
        .select()
        .from(schema.academyQuestions)
        .where(eq(schema.academyQuestions.versionId, version.id))
        .orderBy(schema.academyQuestions.position);

      if (questions.length < version.questionsServed) {
        throw new AcademyBusinessError(
          `Version requires at least ${version.questionsServed} questions, but only has ${questions.length}.`
        );
      }

      // 3. Fetch all keys for these questions
      const questionIds = questions.map((q) => q.id);
      const keys = await tx
        .select()
        .from(schema.academyQuestionKeys)
        .where(inArray(schema.academyQuestionKeys.questionId, questionIds));

      const keyMap = new Map(keys.map((k) => [k.questionId, k]));

      // 4. Verify every question has a valid key pointing to an option in its options array
      for (const q of questions) {
        const key = keyMap.get(q.id);
        if (!key) {
          throw new AcademyBusinessError(
            `Question position ${q.position} is missing an answer key.`
          );
        }

        const validOptionIds = (
          q.options as Array<{ id: string; text: string }>
        ).map((opt) => opt.id);

        if (!validOptionIds.includes(key.correctOptionId)) {
          throw new AcademyBusinessError(
            `Question position ${q.position} key points to non-existent option id "${key.correctOptionId}".`
          );
        }
      }

      // 5. If an existing published version exists for this exam, retire it first
      const [currentPublished] = await tx
        .select()
        .from(schema.academyExamVersions)
        .where(
          and(
            eq(schema.academyExamVersions.examId, version.examId),
            eq(schema.academyExamVersions.status, "published")
          )
        )
        .limit(1);

      if (currentPublished) {
        await tx
          .update(schema.academyExamVersions)
          .set({ status: "retired" })
          .where(eq(schema.academyExamVersions.id, currentPublished.id));
      }

      // 6. Set new version to published with published_at = now() in SQL
      await tx
        .update(schema.academyExamVersions)
        .set({
          status: "published",
          publishedAt: sql`now()`,
        })
        .where(eq(schema.academyExamVersions.id, version.id));

      // 7. Set exam status to published
      await tx
        .update(schema.academyExams)
        .set({ status: "published" })
        .where(eq(schema.academyExams.id, version.examId));

      return {
        versionId: version.id,
        examId: version.examId,
      };
    });

    return {
      success: true,
      versionId: result.versionId,
      examId: result.examId,
    };
  } catch (err) {
    if (err instanceof AcademyBusinessError) {
      return {
        success: false,
        error: err.message,
      };
    }
    logger.error("publishExamVersionAction unexpected error", err);
    return {
      success: false,
      error: "Something went wrong. Please try again.",
    };
  }
}

export interface StartAcademyAttemptResult {
  success: boolean;
  error?: string;
  resumed?: boolean;
  attemptId?: string;
  cooldownRemainingSeconds?: number;
}

export interface QuestionReviewItem {
  questionId: string;
  selectedOptionId: string | null;
  correctOptionId: string;
  isCorrect: boolean;
  explanation: string | null;
}

export interface SubmitAcademyAttemptResult {
  success: boolean;
  error?: string;
  expired?: boolean;
  scoreCorrect?: number;
  scoreTotal?: number;
  scorePercent?: number;
  passed?: boolean;
  certificationId?: string;
  review?: QuestionReviewItem[];
}

function secureShuffle<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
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
 * 4. Start or resume an academy exam attempt.
 * Validates active user, checks academy enabled, rate limits,
 * marks expired attempts, checks for existing in-progress attempt,
 * checks cooldown using SQL now(), randomly samples and shuffles questions and options,
 * and inserts attempt with SQL expires_at.
 */
export async function startAcademyAttemptAction({
  examSlug,
}: {
  examSlug: string;
}): Promise<StartAcademyAttemptResult> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }
  const session = guard.user;

  const config = await getCachedAcademyConfigSetting();
  if (!config.success || !config.value.enabled) {
    return { success: false, error: "Academy is currently unavailable." };
  }

  const rateLimit = await checkRateLimit({
    key: `user:${session.user.id}:academy:start`,
    maxAttempts: 20,
    windowMs: 60 * 60 * 1000,
  });
  if (!rateLimit.success) {
    return {
      success: false,
      error: "Too many requests. Please try again later.",
    };
  }

  if (
    !examSlug ||
    typeof examSlug !== "string" ||
    examSlug.trim().length === 0
  ) {
    return { success: false, error: "Invalid exam slug." };
  }

  try {
    return await db.transaction(async (tx) => {
      // 1. Fetch published exam
      const [exam] = await tx
        .select()
        .from(schema.academyExams)
        .where(
          and(
            eq(schema.academyExams.slug, examSlug),
            eq(schema.academyExams.status, "published")
          )
        )
        .limit(1);

      if (!exam) {
        throw new AcademyBusinessError("Exam not found or not published.");
      }

      // 2. Fetch published version
      const [version] = await tx
        .select()
        .from(schema.academyExamVersions)
        .where(
          and(
            eq(schema.academyExamVersions.examId, exam.id),
            eq(schema.academyExamVersions.status, "published")
          )
        )
        .limit(1);

      if (!version) {
        throw new AcademyBusinessError(
          "No published version found for this exam."
        );
      }

      // 3. Mark in-progress attempts for this exam with expires_at <= now() as 'expired'
      await tx
        .update(schema.academyAttempts)
        .set({ status: "expired" })
        .where(
          and(
            eq(schema.academyAttempts.userId, session.user.id),
            eq(schema.academyAttempts.examId, exam.id),
            eq(schema.academyAttempts.status, "in_progress"),
            sql`${schema.academyAttempts.expiresAt} <= now()`
          )
        );

      // 4. If unexpired in-progress attempt exists, return it (resume)
      const [existingInProgress] = await tx
        .select({ id: schema.academyAttempts.id })
        .from(schema.academyAttempts)
        .where(
          and(
            eq(schema.academyAttempts.userId, session.user.id),
            eq(schema.academyAttempts.examId, exam.id),
            eq(schema.academyAttempts.status, "in_progress")
          )
        )
        .limit(1);

      if (existingInProgress) {
        return {
          success: true,
          resumed: true,
          attemptId: existingInProgress.id,
        };
      }

      // 5. Cooldown check: latest finished attempt (submitted or expired)
      interface CooldownRow {
        remainingSeconds: number;
      }
      const cooldownRaw = await tx.execute(
        sql`SELECT GREATEST(0, CEIL(EXTRACT(EPOCH FROM ((COALESCE(${schema.academyAttempts.submittedAt}, ${schema.academyAttempts.expiresAt}) + (${version.cooldownSeconds} * interval '1 second')) - now()))))::int AS "remainingSeconds"
            FROM ${schema.academyAttempts}
            WHERE ${schema.academyAttempts.userId} = ${session.user.id}
              AND ${schema.academyAttempts.examId} = ${exam.id}
              AND ${schema.academyAttempts.status} IN ('submitted', 'expired')
            ORDER BY COALESCE(${schema.academyAttempts.submittedAt}, ${schema.academyAttempts.expiresAt}) DESC
            LIMIT 1;`
      );

      const latestFinished = extractRows<CooldownRow>(cooldownRaw)[0];
      if (latestFinished && Number(latestFinished.remainingSeconds) > 0) {
        const remaining = Number(latestFinished.remainingSeconds);
        return {
          success: false,
          error: `Cooldown active. Retake available in ${remaining}s.`,
          cooldownRemainingSeconds: remaining,
        };
      }

      // 6. Pick questions_served questions at random using secure shuffle
      const questions = await tx
        .select({
          id: schema.academyQuestions.id,
          options: schema.academyQuestions.options,
        })
        .from(schema.academyQuestions)
        .where(eq(schema.academyQuestions.versionId, version.id));

      if (questions.length < version.questionsServed) {
        throw new AcademyBusinessError(
          "Not enough questions available for this exam version."
        );
      }

      const shuffledQuestions = secureShuffle(questions).slice(
        0,
        version.questionsServed
      );

      const served: schema.ServedQuestionEntry[] = shuffledQuestions.map(
        (q) => {
          const shuffledOptions = secureShuffle(
            q.options as schema.QuestionOption[]
          );
          return {
            questionId: q.id,
            optionOrder: shuffledOptions.map((opt) => opt.id),
          };
        }
      );

      // 7. Insert attempt with expires_at = now() + timeLimitSeconds computed in SQL
      const inserted = await tx
        .insert(schema.academyAttempts)
        .values({
          userId: session.user.id,
          examId: exam.id,
          versionId: version.id,
          status: "in_progress",
          served,
          expiresAt: sql`now() + (${version.timeLimitSeconds} * interval '1 second')`,
        })
        .onConflictDoNothing()
        .returning({ id: schema.academyAttempts.id });

      if (inserted.length === 0) {
        // Race condition: another concurrent request created in_progress attempt
        const [racedAttempt] = await tx
          .select({ id: schema.academyAttempts.id })
          .from(schema.academyAttempts)
          .where(
            and(
              eq(schema.academyAttempts.userId, session.user.id),
              eq(schema.academyAttempts.examId, exam.id),
              eq(schema.academyAttempts.status, "in_progress")
            )
          )
          .limit(1);

        if (racedAttempt) {
          return {
            success: true,
            resumed: true,
            attemptId: racedAttempt.id,
          };
        }

        throw new AcademyBusinessError(
          "Failed to start exam attempt due to a concurrent request."
        );
      }

      return {
        success: true,
        resumed: false,
        attemptId: inserted[0].id,
      };
    });
  } catch (err) {
    if (err instanceof AcademyBusinessError) {
      return { success: false, error: err.message };
    }
    logger.error("startAcademyAttemptAction unexpected error", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

/**
 * 5. Submit an academy exam attempt.
 * Validates active user, rate limits, locks attempt row FOR UPDATE,
 * checks grace period against SQL now(), validates answers,
 * reads answer keys ONLY for served questions, scores attempt,
 * updates status to 'submitted', conditionally issues certification,
 * and filters review according to reveal policy.
 */
export async function submitAcademyAttemptAction({
  attemptId,
  answers,
}: {
  attemptId: string;
  answers: Record<string, string>;
}): Promise<SubmitAcademyAttemptResult> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }
  const session = guard.user;

  const rateLimit = await checkRateLimit({
    key: `user:${session.user.id}:academy:submit`,
    maxAttempts: 30,
    windowMs: 60 * 60 * 1000,
  });
  if (!rateLimit.success) {
    return {
      success: false,
      error: "Too many requests. Please try again later.",
    };
  }

  if (
    !attemptId ||
    typeof attemptId !== "string" ||
    attemptId.trim().length === 0
  ) {
    return { success: false, error: "Invalid attempt ID." };
  }

  if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
    return { success: false, error: "Invalid answers payload." };
  }

  try {
    return await db.transaction(async (tx) => {
      // 1. Lock attempt for update; must belong to caller
      const [attempt] = await tx
        .select()
        .from(schema.academyAttempts)
        .where(
          and(
            eq(schema.academyAttempts.id, attemptId),
            eq(schema.academyAttempts.userId, session.user.id)
          )
        )
        .for("update")
        .limit(1);

      if (!attempt) {
        throw new AcademyBusinessError("Attempt not found.");
      }

      if (attempt.status !== "in_progress") {
        throw new AcademyBusinessError("Attempt is not in progress.");
      }

      // 2. Grace check: if now() (SQL) is later than expires_at + 5 seconds grace
      interface GraceCheckRow {
        isExpired: boolean;
      }
      const graceRaw = await tx.execute(
        sql`SELECT (now() > ${schema.academyAttempts.expiresAt} + interval '5 seconds') AS "isExpired"
            FROM ${schema.academyAttempts}
            WHERE ${schema.academyAttempts.id} = ${attempt.id};`
      );

      const isGraceExpired = extractRows<GraceCheckRow>(graceRaw)[0]?.isExpired;

      if (isGraceExpired) {
        await tx
          .update(schema.academyAttempts)
          .set({ status: "expired" })
          .where(eq(schema.academyAttempts.id, attempt.id));

        return {
          success: false,
          error: "Time is up.",
          expired: true,
        };
      }

      // 3. Fetch version details
      const [version] = await tx
        .select()
        .from(schema.academyExamVersions)
        .where(eq(schema.academyExamVersions.id, attempt.versionId))
        .limit(1);

      if (!version) {
        throw new AcademyBusinessError("Exam version not found.");
      }

      // 4. Validate answer question IDs and option IDs against served questions
      const servedMap = new Map<string, string[]>();
      for (const entry of attempt.served) {
        servedMap.set(entry.questionId, entry.optionOrder);
      }

      for (const [qId, optId] of Object.entries(answers)) {
        const validOptions = servedMap.get(qId);
        if (!validOptions) {
          throw new AcademyBusinessError(
            `Answer contains unserved question ID: ${qId}`
          );
        }
        if (typeof optId !== "string" || !validOptions.includes(optId)) {
          throw new AcademyBusinessError(
            `Answer for question ${qId} contains invalid option ID: ${optId}`
          );
        }
      }

      // 5. Load keys for served questions ONLY
      const servedQuestionIds = attempt.served.map((s) => s.questionId);
      const keys = await tx
        .select()
        .from(schema.academyQuestionKeys)
        .where(
          inArray(schema.academyQuestionKeys.questionId, servedQuestionIds)
        );

      const keyMap = new Map(keys.map((k) => [k.questionId, k]));

      // 6. Compute scores
      let scoreCorrect = 0;
      const scoreTotal = attempt.served.length;

      for (const s of attempt.served) {
        const userChoice = answers[s.questionId];
        const key = keyMap.get(s.questionId);
        if (key && userChoice && userChoice === key.correctOptionId) {
          scoreCorrect++;
        }
      }

      const scorePercent = Math.round((scoreCorrect * 100) / scoreTotal);
      const passed = scoreCorrect * 100 >= version.passPercent * scoreTotal;

      // 7. Update attempt to 'submitted'
      await tx
        .update(schema.academyAttempts)
        .set({
          status: "submitted",
          submittedAt: sql`now()`,
          answers,
          scoreCorrect,
          scoreTotal,
          scorePercent,
          passed,
        })
        .where(eq(schema.academyAttempts.id, attempt.id));

      // 8. If passed, insert ONE academy_certifications row
      let certificationId: string | undefined;
      if (passed) {
        const certValues = {
          userId: session.user.id,
          examId: attempt.examId,
          versionId: attempt.versionId,
          attemptId: attempt.id,
          scorePercent,
          validUntil:
            version.validityDays !== null
              ? sql`now() + (${version.validityDays} * interval '1 day')`
              : null,
        };

        const certRows = await tx
          .insert(schema.academyCertifications)
          .values(certValues)
          .onConflictDoNothing()
          .returning({ id: schema.academyCertifications.id });

        if (certRows.length > 0) {
          certificationId = certRows[0].id;
        } else {
          const [existingCert] = await tx
            .select({ id: schema.academyCertifications.id })
            .from(schema.academyCertifications)
            .where(eq(schema.academyCertifications.attemptId, attempt.id))
            .limit(1);
          certificationId = existingCert?.id;
        }
      }

      // 9. Prepare review according to reveal policy:
      // - always: reveal for all questions
      // - on_pass: reveal only if passed
      // - never: score only, no review
      let review: QuestionReviewItem[] | undefined;
      const shouldReveal =
        version.revealPolicy === "always" ||
        (version.revealPolicy === "on_pass" && passed);

      if (shouldReveal) {
        review = attempt.served.map((s) => {
          const key = keyMap.get(s.questionId);
          const selected = answers[s.questionId] || null;
          const isCorrect = Boolean(
            key && selected && selected === key.correctOptionId
          );
          return {
            questionId: s.questionId,
            selectedOptionId: selected,
            correctOptionId: key ? key.correctOptionId : "",
            isCorrect,
            explanation: key?.explanation || null,
          };
        });
      }

      return {
        success: true,
        scoreCorrect,
        scoreTotal,
        scorePercent,
        passed,
        certificationId,
        review,
      };
    });
  } catch (err) {
    if (err instanceof AcademyBusinessError) {
      return { success: false, error: err.message };
    }
    logger.error("submitAcademyAttemptAction unexpected error", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}
