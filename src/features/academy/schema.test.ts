import { describe, it, expect, beforeEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { getTableColumns } from "drizzle-orm";
import fs from "node:fs";
import path from "node:path";
import * as schema from "@/db/schema";

const migrationSql = fs.readFileSync(
  path.join(process.cwd(), "drizzle", "0033_academy.sql"),
  "utf-8"
);

describe("Academy 0033 Migration & Schema Tests (PGlite)", () => {
  let pglite: PGlite;

  const USER_ID = "11111111-1111-4111-8111-111111111111";
  const USER_2_ID = "22222222-2222-4222-8222-222222222222";

  beforeEach(async () => {
    pglite = new PGlite();
    await pglite.exec(`
      CREATE TABLE IF NOT EXISTS public.profiles (
        id uuid PRIMARY KEY
      );
      INSERT INTO public.profiles (id) VALUES ('${USER_ID}'), ('${USER_2_ID}');
    `);
    await pglite.exec(migrationSql);
  });

  it("creates all 6 tables with Row Level Security enabled and zero policies", async () => {
    const tableNames = [
      "academy_exams",
      "academy_exam_versions",
      "academy_questions",
      "academy_question_keys",
      "academy_attempts",
      "academy_certifications",
    ];

    const res = await pglite.query<{
      relname: string;
      relrowsecurity: boolean;
    }>(`
      SELECT c.relname, c.relrowsecurity
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname IN ('${tableNames.join("', '")}')
      ORDER BY c.relname;
    `);

    expect(res.rows).toHaveLength(6);
    for (const row of res.rows) {
      expect(row.relrowsecurity).toBe(true);
    }

    const policiesRes = await pglite.query(`
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename LIKE 'academy_%';
    `);
    expect(policiesRes.rows).toHaveLength(0);
  });

  it("is idempotent and can be executed multiple times without error", async () => {
    await expect(pglite.exec(migrationSql)).resolves.not.toThrow();
  });

  it("rejects invalid slugs, invalid pass_percent, options with 1 item, and invalid reveal_policy", async () => {
    // 1. Slug check rejects "Bad Slug" (uppercase + space)
    await expect(
      pglite.query(
        `INSERT INTO public.academy_exams (slug, tier, status) VALUES ($1, $2, $3)`,
        ["Bad Slug", "bronze", "draft"]
      )
    ).rejects.toThrow(/academy_exams_slug_check/);

    // Valid exam insertion
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('valid-slug', 'bronze', 'draft') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    // 2. pass_percent 0 rejected
    await expect(
      pglite.query(
        `INSERT INTO public.academy_exam_versions (
          exam_id, version_number, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
        ) VALUES ($1, 1, 'Version 1', 600, 0, 10, 'always');`,
        [examId]
      )
    ).rejects.toThrow(/academy_exam_versions_pass_percent_check/);

    // 3. pass_percent 101 rejected
    await expect(
      pglite.query(
        `INSERT INTO public.academy_exam_versions (
          exam_id, version_number, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
        ) VALUES ($1, 1, 'Version 1', 600, 101, 10, 'always');`,
        [examId]
      )
    ).rejects.toThrow(/academy_exam_versions_pass_percent_check/);

    // 4. reveal_policy 'x' rejected
    await expect(
      pglite.query(
        `INSERT INTO public.academy_exam_versions (
          exam_id, version_number, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
        ) VALUES ($1, 1, 'Version 1', 600, 75, 10, 'x');`,
        [examId]
      )
    ).rejects.toThrow(/academy_exam_versions_reveal_policy_check/);

    // Valid version
    const versionRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'Version 1', 600, 75, 10, 'always') RETURNING id;`,
      [examId]
    );
    const versionId = versionRes.rows[0].id;

    // 5. options with 1 item rejected
    await expect(
      pglite.query(
        `INSERT INTO public.academy_questions (version_id, position, prompt, options)
         VALUES ($1, 1, 'Prompt?', $2::jsonb);`,
        [versionId, JSON.stringify([{ id: "a", text: "Only one option" }])]
      )
    ).rejects.toThrow(/academy_questions_options_check/);
  });

  it("enforces at most one published version per exam while allowing multiple drafts", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('exam-versions', 'bronze', 'draft') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    // First published version
    await pglite.query(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'published', 'Version 1', 600, 75, 10, 'always');`,
      [examId]
    );

    // Second published version for same exam rejected
    await expect(
      pglite.query(
        `INSERT INTO public.academy_exam_versions (
          exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
        ) VALUES ($1, 2, 'published', 'Version 2', 600, 75, 10, 'always');`,
        [examId]
      )
    ).rejects.toThrow(/academy_exam_versions_published_idx/);

    // Second exam with multiple draft versions allowed
    const exam2Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('exam-drafts', 'bronze', 'draft') RETURNING id;`
    );
    const exam2Id = exam2Res.rows[0].id;

    await pglite.query(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'draft', 'Draft 1', 600, 75, 10, 'always');`,
      [exam2Id]
    );

    await expect(
      pglite.query(
        `INSERT INTO public.academy_exam_versions (
          exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
        ) VALUES ($1, 2, 'draft', 'Draft 2', 600, 75, 10, 'always');`,
        [exam2Id]
      )
    ).resolves.not.toThrow();
  });

  it("handles version immutability: published version title update fails, retiring succeeds, updating retired version fails", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('immutability-exam', 'bronze', 'draft') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    const versionRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'published', 'Original Title', 600, 75, 10, 'always') RETURNING id;`,
      [examId]
    );
    const versionId = versionRes.rows[0].id;

    // Updating title on published version fails
    await expect(
      pglite.query(
        `UPDATE public.academy_exam_versions SET title = 'Changed Title' WHERE id = $1;`,
        [versionId]
      )
    ).rejects.toThrow(/Published exam versions are immutable/);

    // Setting status to 'retired' succeeds
    await expect(
      pglite.query(
        `UPDATE public.academy_exam_versions SET status = 'retired' WHERE id = $1;`,
        [versionId]
      )
    ).resolves.not.toThrow();

    // Updating a retired version fails on any change
    await expect(
      pglite.query(
        `UPDATE public.academy_exam_versions SET title = 'Changed Again' WHERE id = $1;`,
        [versionId]
      )
    ).rejects.toThrow(/Retired exam versions are immutable/);

    await expect(
      pglite.query(
        `UPDATE public.academy_exam_versions SET status = 'published' WHERE id = $1;`,
        [versionId]
      )
    ).rejects.toThrow(/Retired exam versions are immutable/);
  });

  it("fails question/key insert or update under non-draft version; succeeds under draft", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('question-lock-exam', 'bronze', 'draft') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    // Draft version
    const versionRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'draft', 'Draft Version', 600, 75, 10, 'always') RETURNING id;`,
      [examId]
    );
    const versionId = versionRes.rows[0].id;

    // Under draft: inserting question and question key succeeds
    const qRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_questions (version_id, position, prompt, options)
       VALUES ($1, 1, 'Prompt 1', $2::jsonb) RETURNING id;`,
      [
        versionId,
        JSON.stringify([
          { id: "a", text: "Option A" },
          { id: "b", text: "Option B" },
        ]),
      ]
    );
    const questionId = qRes.rows[0].id;

    await pglite.query(
      `INSERT INTO public.academy_question_keys (question_id, correct_option_id, explanation)
       VALUES ($1, 'a', 'A is correct');`,
      [questionId]
    );

    // Publishing version
    await pglite.query(
      `UPDATE public.academy_exam_versions SET status = 'published' WHERE id = $1;`,
      [versionId]
    );

    // Now inserting another question under published version fails
    await expect(
      pglite.query(
        `INSERT INTO public.academy_questions (version_id, position, prompt, options)
         VALUES ($1, 2, 'Prompt 2', $2::jsonb);`,
        [
          versionId,
          JSON.stringify([
            { id: "a", text: "Option A" },
            { id: "b", text: "Option B" },
          ]),
        ]
      )
    ).rejects.toThrow(
      /Cannot insert or update questions for a non-draft exam version/
    );

    // Updating existing question under published version fails
    await expect(
      pglite.query(
        `UPDATE public.academy_questions SET prompt = 'Updated Prompt' WHERE id = $1;`,
        [questionId]
      )
    ).rejects.toThrow(
      /Cannot update or move questions from a non-draft exam version/
    );

    // Updating existing question key under published version fails
    await expect(
      pglite.query(
        `UPDATE public.academy_question_keys SET correct_option_id = 'b' WHERE question_id = $1;`,
        [questionId]
      )
    ).rejects.toThrow(
      /Cannot update or move question keys from a non-draft exam version/
    );
  });

  it("enforces at most one in_progress attempt per user+exam, allowing new attempt after submission", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('attempts-exam', 'bronze', 'published') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    const exam2Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('attempts-exam-2', 'bronze', 'published') RETURNING id;`
    );
    const exam2Id = exam2Res.rows[0].id;

    const versionRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'published', 'Version 1', 600, 75, 10, 'always') RETURNING id;`,
      [examId]
    );
    const versionId = versionRes.rows[0].id;

    const version2Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'published', 'Version 1', 600, 75, 10, 'always') RETURNING id;`,
      [exam2Id]
    );
    const version2Id = version2Res.rows[0].id;

    const servedPayload = JSON.stringify([
      {
        questionId: "00000000-0000-0000-0000-000000000001",
        optionOrder: ["a", "b"],
      },
    ]);

    // 1. First in_progress attempt for user 1 + exam 1
    const attempt1Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_attempts (
        user_id, exam_id, version_id, status, served, expires_at
      ) VALUES ($1, $2, $3, 'in_progress', $4::jsonb, now() + interval '10 minutes') RETURNING id;`,
      [USER_ID, examId, versionId, servedPayload]
    );
    const attempt1Id = attempt1Res.rows[0].id;

    // 2. Second in_progress attempt for user 1 + exam 1 fails
    await expect(
      pglite.query(
        `INSERT INTO public.academy_attempts (
          user_id, exam_id, version_id, status, served, expires_at
        ) VALUES ($1, $2, $3, 'in_progress', $4::jsonb, now() + interval '10 minutes');`,
        [USER_ID, examId, versionId, servedPayload]
      )
    ).rejects.toThrow(/academy_attempts_user_exam_in_progress_idx/);

    // 3. Different user (user 2) on exam 1 succeeds
    await expect(
      pglite.query(
        `INSERT INTO public.academy_attempts (
          user_id, exam_id, version_id, status, served, expires_at
        ) VALUES ($1, $2, $3, 'in_progress', $4::jsonb, now() + interval '10 minutes');`,
        [USER_2_ID, examId, versionId, servedPayload]
      )
    ).resolves.not.toThrow();

    // 4. Same user (user 1) on different exam 2 succeeds
    await expect(
      pglite.query(
        `INSERT INTO public.academy_attempts (
          user_id, exam_id, version_id, status, served, expires_at
        ) VALUES ($1, $2, $3, 'in_progress', $4::jsonb, now() + interval '10 minutes');`,
        [USER_ID, exam2Id, version2Id, servedPayload]
      )
    ).resolves.not.toThrow();

    // 5. Submit attempt 1
    await pglite.query(
      `UPDATE public.academy_attempts
       SET status = 'submitted', submitted_at = now(), score_correct = 8, score_total = 10, score_percent = 80, passed = true
       WHERE id = $1;`,
      [attempt1Id]
    );

    // 6. Now a new in_progress attempt for user 1 on exam 1 is allowed
    await expect(
      pglite.query(
        `INSERT INTO public.academy_attempts (
          user_id, exam_id, version_id, status, served, expires_at
        ) VALUES ($1, $2, $3, 'in_progress', $4::jsonb, now() + interval '10 minutes');`,
        [USER_ID, examId, versionId, servedPayload]
      )
    ).resolves.not.toThrow();
  });

  it("rejects 'submitted' attempt without score and submission metadata", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('score-check-exam', 'bronze', 'published') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    const versionRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'published', 'Version 1', 600, 75, 10, 'always') RETURNING id;`,
      [examId]
    );
    const versionId = versionRes.rows[0].id;

    const servedPayload = JSON.stringify([
      {
        questionId: "00000000-0000-0000-0000-000000000001",
        optionOrder: ["a", "b"],
      },
    ]);

    await expect(
      pglite.query(
        `INSERT INTO public.academy_attempts (
          user_id, exam_id, version_id, status, served, expires_at
        ) VALUES ($1, $2, $3, 'submitted', $4::jsonb, now() + interval '10 minutes');`,
        [USER_ID, examId, versionId, servedPayload]
      )
    ).rejects.toThrow(/academy_attempts_submission_check/);
  });

  it("ensures certification UPDATE always fails, INSERT works, and profile deletion cascades", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('cert-exam', 'bronze', 'published') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    const versionRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'published', 'Version 1', 600, 75, 10, 'always') RETURNING id;`,
      [examId]
    );
    const versionId = versionRes.rows[0].id;

    const servedPayload = JSON.stringify([
      {
        questionId: "00000000-0000-0000-0000-000000000001",
        optionOrder: ["a", "b"],
      },
    ]);

    const attemptRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_attempts (
        user_id, exam_id, version_id, status, served, expires_at, submitted_at, score_correct, score_total, score_percent, passed
      ) VALUES ($1, $2, $3, 'submitted', $4::jsonb, now() + interval '10 minutes', now(), 10, 10, 100, true) RETURNING id;`,
      [USER_ID, examId, versionId, servedPayload]
    );
    const attemptId = attemptRes.rows[0].id;

    // Inserting certification succeeds
    const certRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_certifications (
        user_id, exam_id, version_id, attempt_id, score_percent
      ) VALUES ($1, $2, $3, $4, 100) RETURNING id;`,
      [USER_ID, examId, versionId, attemptId]
    );
    const certId = certRes.rows[0].id;

    // Updating certification fails (append-only trigger)
    await expect(
      pglite.query(
        `UPDATE public.academy_certifications SET score_percent = 90 WHERE id = $1;`,
        [certId]
      )
    ).rejects.toThrow(/academy_certifications is append-only/);

    // Profile deletion cascades and deletes certifications and attempts
    await pglite.query(`DELETE FROM public.profiles WHERE id = $1;`, [USER_ID]);

    const certCountRes = await pglite.query<{ count: string }>(
      `SELECT count(*) FROM public.academy_certifications WHERE id = $1;`,
      [certId]
    );
    expect(Number(certCountRes.rows[0].count)).toBe(0);

    const attemptCountRes = await pglite.query<{ count: string }>(
      `SELECT count(*) FROM public.academy_attempts WHERE id = $1;`,
      [attemptId]
    );
    expect(Number(attemptCountRes.rows[0].count)).toBe(0);
  });

  it("drift guard: verifies column names and nullability match Drizzle getTableColumns for all 6 tables", async () => {
    const tableMappings = [
      { tableName: "academy_exams", drizzleTable: schema.academyExams },
      {
        tableName: "academy_exam_versions",
        drizzleTable: schema.academyExamVersions,
      },
      { tableName: "academy_questions", drizzleTable: schema.academyQuestions },
      {
        tableName: "academy_question_keys",
        drizzleTable: schema.academyQuestionKeys,
      },
      { tableName: "academy_attempts", drizzleTable: schema.academyAttempts },
      {
        tableName: "academy_certifications",
        drizzleTable: schema.academyCertifications,
      },
    ];

    for (const { tableName, drizzleTable } of tableMappings) {
      const dbColsRes = await pglite.query<{
        column_name: string;
        is_nullable: string;
      }>(`
        SELECT column_name, is_nullable
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = '${tableName}'
        ORDER BY column_name;
      `);

      const dbColMap = new Map(
        dbColsRes.rows.map((row) => [row.column_name, row.is_nullable])
      );

      const drizzleCols = getTableColumns(drizzleTable);
      const drizzleEntries = Object.values(drizzleCols);

      // Verify same count
      expect(
        drizzleEntries.length,
        `Column count mismatch for table ${tableName}`
      ).toBe(dbColsRes.rows.length);

      for (const col of drizzleEntries) {
        expect(
          dbColMap.has(col.name),
          `Column "${col.name}" in Drizzle schema missing from database table ${tableName}`
        ).toBe(true);

        const expectedNullable = col.notNull ? "NO" : "YES";
        const actualNullable = dbColMap.get(col.name);
        expect(
          actualNullable,
          `Nullability mismatch for ${tableName}.${col.name}: expected ${expectedNullable}, got ${actualNullable}`
        ).toBe(expectedNullable);
      }
    }
  });

  it("asserts correct_option_id does not exist on academy_questions", async () => {
    const questionCols = getTableColumns(schema.academyQuestions);
    const colNames = Object.values(questionCols).map((c) => c.name);
    expect(colNames).not.toContain("correct_option_id");

    const dbColsRes = await pglite.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'academy_questions'
        AND column_name = 'correct_option_id';
    `);
    expect(dbColsRes.rows).toHaveLength(0);
  });

  it("fails when moving a question of a published version to a draft version", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('move-q-exam', 'bronze', 'draft') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    // Draft v1
    const v1Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'draft', 'V1', 600, 70, 1, 'always') RETURNING id;`,
      [examId]
    );
    const v1Id = v1Res.rows[0].id;

    // Insert question into v1
    const qRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_questions (version_id, position, prompt, options)
       VALUES ($1, 1, 'Question 1', '[{"id":"a","text":"A"},{"id":"b","text":"B"}]'::jsonb)
       RETURNING id;`,
      [v1Id]
    );
    const qId = qRes.rows[0].id;

    // Publish v1
    await pglite.query(
      `UPDATE public.academy_exam_versions SET status = 'published' WHERE id = $1;`,
      [v1Id]
    );

    // Create v2 as draft
    const v2Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 2, 'draft', 'V2', 600, 70, 1, 'always') RETURNING id;`,
      [examId]
    );
    const v2Id = v2Res.rows[0].id;

    // Attempting to move q from published v1 to draft v2 must fail
    await expect(
      pglite.query(
        `UPDATE public.academy_questions SET version_id = $1 WHERE id = $2;`,
        [v2Id, qId]
      )
    ).rejects.toThrow(
      /Cannot update or move questions from a non-draft exam version/
    );
  });

  it("fails when moving a key to another question under a draft/published pair", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('move-k-exam', 'bronze', 'draft') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    // Draft v1
    const v1Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'draft', 'V1', 600, 70, 1, 'always') RETURNING id;`,
      [examId]
    );
    const v1Id = v1Res.rows[0].id;

    const q1Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_questions (version_id, position, prompt, options)
       VALUES ($1, 1, 'Q1', '[{"id":"a","text":"A"},{"id":"b","text":"B"}]'::jsonb)
       RETURNING id;`,
      [v1Id]
    );
    const q1Id = q1Res.rows[0].id;

    await pglite.query(
      `INSERT INTO public.academy_question_keys (question_id, correct_option_id) VALUES ($1, 'a');`,
      [q1Id]
    );

    // Publish v1
    await pglite.query(
      `UPDATE public.academy_exam_versions SET status = 'published' WHERE id = $1;`,
      [v1Id]
    );

    // Draft v2
    const v2Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 2, 'draft', 'V2', 600, 70, 1, 'always') RETURNING id;`,
      [examId]
    );
    const v2Id = v2Res.rows[0].id;

    const q2Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_questions (version_id, position, prompt, options)
       VALUES ($1, 1, 'Q2', '[{"id":"a","text":"A"},{"id":"b","text":"B"}]'::jsonb)
       RETURNING id;`,
      [v2Id]
    );
    const q2Id = q2Res.rows[0].id;

    // Attempting to move key from q1 (published) to q2 (draft) must fail (OLD is published)
    await expect(
      pglite.query(
        `UPDATE public.academy_question_keys SET question_id = $1 WHERE question_id = $2;`,
        [q2Id, q1Id]
      )
    ).rejects.toThrow(
      /Cannot update or move question keys from a non-draft exam version/
    );

    // Draft question key moved to published question must fail (NEW is published)
    await pglite.query(
      `INSERT INTO public.academy_question_keys (question_id, correct_option_id) VALUES ($1, 'b');`,
      [q2Id]
    );
    await expect(
      pglite.query(
        `UPDATE public.academy_question_keys SET question_id = $1 WHERE question_id = $2;`,
        [q1Id, q2Id]
      )
    ).rejects.toThrow(
      /Cannot insert or update question keys for a non-draft exam version/
    );
  });

  it("fails when deleting a question or key of a published or retired version", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('del-pub-exam', 'bronze', 'draft') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    const v1Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'draft', 'V1', 600, 70, 1, 'always') RETURNING id;`,
      [examId]
    );
    const v1Id = v1Res.rows[0].id;

    const q1Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_questions (version_id, position, prompt, options)
       VALUES ($1, 1, 'Q1', '[{"id":"a","text":"A"},{"id":"b","text":"B"}]'::jsonb)
       RETURNING id;`,
      [v1Id]
    );
    const q1Id = q1Res.rows[0].id;

    await pglite.query(
      `INSERT INTO public.academy_question_keys (question_id, correct_option_id) VALUES ($1, 'a');`,
      [q1Id]
    );

    // Publish v1
    await pglite.query(
      `UPDATE public.academy_exam_versions SET status = 'published' WHERE id = $1;`,
      [v1Id]
    );

    // Deleting key of published version fails
    await expect(
      pglite.query(
        `DELETE FROM public.academy_question_keys WHERE question_id = $1;`,
        [q1Id]
      )
    ).rejects.toThrow(
      /Cannot delete question keys belonging to a non-draft exam version/
    );

    // Deleting question of published version fails
    await expect(
      pglite.query(`DELETE FROM public.academy_questions WHERE id = $1;`, [
        q1Id,
      ])
    ).rejects.toThrow(
      /Cannot delete questions belonging to a non-draft exam version/
    );

    // Retire v1
    await pglite.query(
      `UPDATE public.academy_exam_versions SET status = 'retired' WHERE id = $1;`,
      [v1Id]
    );

    // Deleting key of retired version fails
    await expect(
      pglite.query(
        `DELETE FROM public.academy_question_keys WHERE question_id = $1;`,
        [q1Id]
      )
    ).rejects.toThrow(
      /Cannot delete question keys belonging to a non-draft exam version/
    );

    // Deleting question of retired version fails
    await expect(
      pglite.query(`DELETE FROM public.academy_questions WHERE id = $1;`, [
        q1Id,
      ])
    ).rejects.toThrow(
      /Cannot delete questions belonging to a non-draft exam version/
    );
  });

  it("succeeds when deleting a question or key of a draft version", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('del-draft-exam', 'bronze', 'draft') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    const v1Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'draft', 'V1', 600, 70, 1, 'always') RETURNING id;`,
      [examId]
    );
    const v1Id = v1Res.rows[0].id;

    const q1Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_questions (version_id, position, prompt, options)
       VALUES ($1, 1, 'Q1', '[{"id":"a","text":"A"},{"id":"b","text":"B"}]'::jsonb)
       RETURNING id;`,
      [v1Id]
    );
    const q1Id = q1Res.rows[0].id;

    await pglite.query(
      `INSERT INTO public.academy_question_keys (question_id, correct_option_id) VALUES ($1, 'a');`,
      [q1Id]
    );

    // Delete key succeeds
    await expect(
      pglite.query(
        `DELETE FROM public.academy_question_keys WHERE question_id = $1;`,
        [q1Id]
      )
    ).resolves.not.toThrow();

    // Delete question succeeds
    await expect(
      pglite.query(`DELETE FROM public.academy_questions WHERE id = $1;`, [
        q1Id,
      ])
    ).resolves.not.toThrow();
  });

  it("cascades questions and keys without error when deleting a draft version", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('cascade-draft-exam', 'bronze', 'draft') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    const v1Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'draft', 'V1', 600, 70, 1, 'always') RETURNING id;`,
      [examId]
    );
    const v1Id = v1Res.rows[0].id;

    const q1Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_questions (version_id, position, prompt, options)
       VALUES ($1, 1, 'Q1', '[{"id":"a","text":"A"},{"id":"b","text":"B"}]'::jsonb)
       RETURNING id;`,
      [v1Id]
    );
    const q1Id = q1Res.rows[0].id;

    await pglite.query(
      `INSERT INTO public.academy_question_keys (question_id, correct_option_id) VALUES ($1, 'a');`,
      [q1Id]
    );

    // Deleting draft version succeeds and cascades
    await expect(
      pglite.query(`DELETE FROM public.academy_exam_versions WHERE id = $1;`, [
        v1Id,
      ])
    ).resolves.not.toThrow();

    // Verify questions and keys are gone
    const qCount = await pglite.query<{ count: string }>(
      `SELECT count(*) FROM public.academy_questions WHERE id = $1;`,
      [q1Id]
    );
    expect(Number(qCount.rows[0].count)).toBe(0);

    const kCount = await pglite.query<{ count: string }>(
      `SELECT count(*) FROM public.academy_question_keys WHERE question_id = $1;`,
      [q1Id]
    );
    expect(Number(kCount.rows[0].count)).toBe(0);
  });

  it("fails when deleting a published or retired version", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('del-ver-exam', 'bronze', 'draft') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    const v1Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'draft', 'V1', 600, 70, 1, 'always') RETURNING id;`,
      [examId]
    );
    const v1Id = v1Res.rows[0].id;

    // Publish
    await pglite.query(
      `UPDATE public.academy_exam_versions SET status = 'published' WHERE id = $1;`,
      [v1Id]
    );

    // Deleting published version fails
    await expect(
      pglite.query(`DELETE FROM public.academy_exam_versions WHERE id = $1;`, [
        v1Id,
      ])
    ).rejects.toThrow(/Cannot delete a non-draft exam version/);

    // Retire
    await pglite.query(
      `UPDATE public.academy_exam_versions SET status = 'retired' WHERE id = $1;`,
      [v1Id]
    );

    // Deleting retired version fails
    await expect(
      pglite.query(`DELETE FROM public.academy_exam_versions WHERE id = $1;`, [
        v1Id,
      ])
    ).rejects.toThrow(/Cannot delete a non-draft exam version/);
  });

  it("fails when deleting an exam that has a published version", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('del-exam-with-pub', 'bronze', 'published') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    const v1Res = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'draft', 'V1', 600, 70, 1, 'always') RETURNING id;`,
      [examId]
    );
    const v1Id = v1Res.rows[0].id;

    // Publish version
    await pglite.query(
      `UPDATE public.academy_exam_versions SET status = 'published' WHERE id = $1;`,
      [v1Id]
    );

    // Deleting exam cascades to published version which triggers delete check and fails
    await expect(
      pglite.query(`DELETE FROM public.academy_exams WHERE id = $1;`, [examId])
    ).rejects.toThrow(/Cannot delete a non-draft exam version/);
  });

  it("rejects attempt where expires_at <= started_at", async () => {
    const examRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status) VALUES ('expiry-check-exam', 'bronze', 'published') RETURNING id;`
    );
    const examId = examRes.rows[0].id;

    const versionRes = await pglite.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
        exam_id, version_number, status, title, time_limit_seconds, pass_percent, questions_served, reveal_policy
      ) VALUES ($1, 1, 'published', 'Version 1', 600, 75, 10, 'always') RETURNING id;`,
      [examId]
    );
    const versionId = versionRes.rows[0].id;

    const servedPayload = JSON.stringify([
      {
        questionId: "00000000-0000-0000-0000-000000000001",
        optionOrder: ["a", "b"],
      },
    ]);

    // 1. expires_at < started_at rejected
    await expect(
      pglite.query(
        `INSERT INTO public.academy_attempts (
          user_id, exam_id, version_id, status, served, started_at, expires_at
        ) VALUES ($1, $2, $3, 'in_progress', $4::jsonb, now(), now() - interval '1 second');`,
        [USER_ID, examId, versionId, servedPayload]
      )
    ).rejects.toThrow(/academy_attempts_expiry_check/);

    // 2. expires_at = started_at rejected
    const ts = new Date().toISOString();
    await expect(
      pglite.query(
        `INSERT INTO public.academy_attempts (
          user_id, exam_id, version_id, status, served, started_at, expires_at
        ) VALUES ($1, $2, $3, 'in_progress', $4::jsonb, $5, $5);`,
        [USER_ID, examId, versionId, servedPayload, ts]
      )
    ).rejects.toThrow(/academy_attempts_expiry_check/);
  });
});
