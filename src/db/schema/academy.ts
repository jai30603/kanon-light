import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { profiles } from "./schema";

export const academyExams = pgTable(
  "academy_exams",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    tier: text("tier").notNull(), // 'bronze' | 'silver' | 'gold'
    status: text("status").notNull().default("draft"), // 'draft' | 'published' | 'archived'
    createdBy: uuid("created_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "academy_exams_slug_check",
      sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`
    ),
    check(
      "academy_exams_tier_check",
      sql`${table.tier} IN ('bronze', 'silver', 'gold')`
    ),
    check(
      "academy_exams_status_check",
      sql`${table.status} IN ('draft', 'published', 'archived')`
    ),
  ]
);

export type AcademyExam = typeof academyExams.$inferSelect;
export type NewAcademyExam = typeof academyExams.$inferInsert;

export const academyExamVersions = pgTable(
  "academy_exam_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    examId: uuid("exam_id")
      .notNull()
      .references(() => academyExams.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    status: text("status").notNull().default("draft"), // 'draft' | 'published' | 'retired'
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    timeLimitSeconds: integer("time_limit_seconds").notNull(),
    passPercent: smallint("pass_percent").notNull(),
    questionsServed: integer("questions_served").notNull(),
    revealPolicy: text("reveal_policy").notNull(), // 'always' | 'on_pass' | 'never'
    cooldownSeconds: integer("cooldown_seconds").notNull().default(0),
    validityDays: integer("validity_days"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    unique("academy_exam_versions_exam_version_unique").on(
      table.examId,
      table.versionNumber
    ),
    uniqueIndex("academy_exam_versions_published_idx")
      .on(table.examId)
      .where(sql`${table.status} = 'published'`),
    check(
      "academy_exam_versions_version_number_check",
      sql`${table.versionNumber} >= 1`
    ),
    check(
      "academy_exam_versions_status_check",
      sql`${table.status} IN ('draft', 'published', 'retired')`
    ),
    check(
      "academy_exam_versions_title_check",
      sql`char_length(${table.title}) BETWEEN 1 AND 120`
    ),
    check(
      "academy_exam_versions_time_limit_check",
      sql`${table.timeLimitSeconds} BETWEEN 60 AND 14400`
    ),
    check(
      "academy_exam_versions_pass_percent_check",
      sql`${table.passPercent} BETWEEN 1 AND 100`
    ),
    check(
      "academy_exam_versions_questions_served_check",
      sql`${table.questionsServed} >= 1`
    ),
    check(
      "academy_exam_versions_reveal_policy_check",
      sql`${table.revealPolicy} IN ('always', 'on_pass', 'never')`
    ),
    check(
      "academy_exam_versions_cooldown_check",
      sql`${table.cooldownSeconds} >= 0`
    ),
    check(
      "academy_exam_versions_validity_days_check",
      sql`${table.validityDays} > 0`
    ),
  ]
);

export type AcademyExamVersion = typeof academyExamVersions.$inferSelect;
export type NewAcademyExamVersion = typeof academyExamVersions.$inferInsert;

export interface QuestionOption {
  id: string;
  text: string;
}

export const academyQuestions = pgTable(
  "academy_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    versionId: uuid("version_id")
      .notNull()
      .references(() => academyExamVersions.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    prompt: text("prompt").notNull(),
    options: jsonb("options").$type<QuestionOption[]>().notNull(),
  },
  (table) => [
    unique("academy_questions_version_position_unique").on(
      table.versionId,
      table.position
    ),
    check("academy_questions_position_check", sql`${table.position} >= 1`),
    check(
      "academy_questions_prompt_check",
      sql`char_length(${table.prompt}) BETWEEN 1 AND 1000`
    ),
    check(
      "academy_questions_options_check",
      sql`jsonb_typeof(${table.options}) = 'array' AND jsonb_array_length(${table.options}) BETWEEN 2 AND 6`
    ),
  ]
);

export type AcademyQuestion = typeof academyQuestions.$inferSelect;
export type NewAcademyQuestion = typeof academyQuestions.$inferInsert;

export const academyQuestionKeys = pgTable("academy_question_keys", {
  questionId: uuid("question_id")
    .primaryKey()
    .references(() => academyQuestions.id, { onDelete: "cascade" }),
  correctOptionId: text("correct_option_id").notNull(),
  explanation: text("explanation"),
});

export type AcademyQuestionKey = typeof academyQuestionKeys.$inferSelect;
export type NewAcademyQuestionKey = typeof academyQuestionKeys.$inferInsert;

export interface ServedQuestionEntry {
  questionId: string;
  optionOrder: string[];
}

export const academyAttempts = pgTable(
  "academy_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    examId: uuid("exam_id")
      .notNull()
      .references(() => academyExams.id),
    versionId: uuid("version_id")
      .notNull()
      .references(() => academyExamVersions.id),
    status: text("status").notNull().default("in_progress"), // 'in_progress' | 'submitted' | 'expired'
    served: jsonb("served").$type<ServedQuestionEntry[]>().notNull(),
    answers: jsonb("answers").$type<Record<string, string>>(),
    startedAt: timestamp("started_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    scoreCorrect: smallint("score_correct"),
    scoreTotal: smallint("score_total"),
    scorePercent: smallint("score_percent"),
    passed: boolean("passed"),
  },
  (table) => [
    uniqueIndex("academy_attempts_user_exam_in_progress_idx")
      .on(table.userId, table.examId)
      .where(sql`${table.status} = 'in_progress'`),
    index("academy_attempts_user_exam_started_idx").on(
      table.userId,
      table.examId,
      table.startedAt.desc()
    ),
    check(
      "academy_attempts_status_check",
      sql`${table.status} IN ('in_progress', 'submitted', 'expired')`
    ),
    check(
      "academy_attempts_score_percent_check",
      sql`${table.scorePercent} BETWEEN 0 AND 100`
    ),
    check(
      "academy_attempts_expiry_check",
      sql`${table.expiresAt} > ${table.startedAt}`
    ),
    check(
      "academy_attempts_submission_check",
      sql`${table.status} <> 'submitted' OR (${table.submittedAt} IS NOT NULL AND ${table.scorePercent} IS NOT NULL AND ${table.passed} IS NOT NULL)`
    ),
  ]
);

export type AcademyAttempt = typeof academyAttempts.$inferSelect;
export type NewAcademyAttempt = typeof academyAttempts.$inferInsert;

export const academyCertifications = pgTable(
  "academy_certifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    examId: uuid("exam_id")
      .notNull()
      .references(() => academyExams.id),
    versionId: uuid("version_id")
      .notNull()
      .references(() => academyExamVersions.id),
    attemptId: uuid("attempt_id")
      .notNull()
      .unique()
      .references(() => academyAttempts.id),
    scorePercent: smallint("score_percent").notNull(),
    issuedAt: timestamp("issued_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    validUntil: timestamp("valid_until", { withTimezone: true }),
  },
  (table) => [
    index("academy_certifications_user_issued_idx").on(
      table.userId,
      table.issuedAt.desc()
    ),
    check(
      "academy_certifications_score_percent_check",
      sql`${table.scorePercent} BETWEEN 0 AND 100`
    ),
  ]
);

export type AcademyCertification = typeof academyCertifications.$inferSelect;
export type NewAcademyCertification = typeof academyCertifications.$inferInsert;
