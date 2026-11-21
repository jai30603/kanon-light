"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, sql, inArray } from "drizzle-orm";
import { requireAdmin } from "@/features/admin/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import {
  validateExamJson,
  type ValidationError,
  type ValidationSummary,
} from "./import-schema";

export class AcademyBusinessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AcademyBusinessError";
  }
}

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
      versions.length > 0 ? Math.max(...versions.map((v) => v.versionNumber)) : 0;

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
