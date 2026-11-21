import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, desc, asc } from "drizzle-orm";
import { requireAdmin } from "@/features/admin/auth";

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
