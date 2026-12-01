import { describe, it, expect, vi, beforeEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";
import fs from "node:fs";
import path from "node:path";
import { getOwnCertificates, getOwnCertificate } from "./queries";

const migrationSql = fs.readFileSync(
  path.join(process.cwd(), "drizzle", "0033_academy.sql"),
  "utf-8"
);

const { configState } = vi.hoisted(() => ({
  configState: { enabled: true },
}));

let pgliteRaw: PGlite;
let pgliteDb: ReturnType<typeof drizzle<typeof schema>>;

vi.mock("@/db", () => ({
  get db() {
    return pgliteDb;
  },
}));

vi.mock("@/features/admin/settings-query", () => ({
  getCachedAcademyConfigSetting: vi.fn().mockImplementation(async () => ({
    success: true,
    value: { enabled: configState.enabled },
  })),
}));

describe("Academy Owner-Only Certificate Queries (PGlite)", () => {
  const OWNER_ID = "11111111-1111-4111-8111-111111111111";
  const OTHER_ID = "22222222-2222-4222-8222-222222222222";
  const UNKNOWN_CERT_ID = "99999999-9999-4999-8999-999999999999";

  let examId: string;
  let versionId: string;

  beforeEach(async () => {
    configState.enabled = true;
    pgliteRaw = new PGlite();
    await pgliteRaw.exec(`
      CREATE TABLE IF NOT EXISTS public.profiles (
        id uuid PRIMARY KEY,
        username text NOT NULL,
        display_name text,
        role text NOT NULL DEFAULT 'user',
        is_suspended boolean NOT NULL DEFAULT false
      );
      INSERT INTO public.profiles (id, username, display_name, role, is_suspended) VALUES
        ('${OWNER_ID}', 'owner_user', 'Sakura Fan', 'user', false),
        ('${OTHER_ID}', 'other_user', NULL, 'user', false);
    `);
    await pgliteRaw.exec(migrationSql);
    pgliteDb = drizzle(pgliteRaw, { schema });

    const examRes = await pgliteRaw.query<{ id: string }>(
      `INSERT INTO public.academy_exams (slug, tier, status, created_by)
       VALUES ('shonen-foundations', 'bronze', 'published', $1)
       RETURNING id;`,
      [OWNER_ID]
    );
    examId = examRes.rows[0].id;

    const verRes = await pgliteRaw.query<{ id: string }>(
      `INSERT INTO public.academy_exam_versions (
         exam_id, version_number, status, title, description,
         time_limit_seconds, pass_percent, questions_served,
         reveal_policy, cooldown_seconds, validity_days, published_at
       ) VALUES (
         $1, 1, 'published', 'Shonen Foundations Exam', 'Desc',
         600, 70, 2, 'on_pass', 3600, NULL, now()
       ) RETURNING id;`,
      [examId]
    );
    versionId = verRes.rows[0].id;
  });

  async function seedCert(
    userId: string,
    validUntilExpr: string,
    scorePercent = 85
  ): Promise<string> {
    const attRes = await pgliteRaw.query<{ id: string }>(
      `INSERT INTO public.academy_attempts (
         user_id, exam_id, version_id, status, served,
         started_at, expires_at, submitted_at,
         score_correct, score_total, score_percent, passed
       ) VALUES (
         $1, $2, $3, 'submitted', '[]'::jsonb,
         now() - interval '5 minutes', now() + interval '5 minutes', now(),
         2, 2, $4, true
       ) RETURNING id;`,
      [userId, examId, versionId, scorePercent]
    );

    const certRes = await pgliteRaw.query<{ id: string }>(
      `INSERT INTO public.academy_certifications (
         user_id, exam_id, version_id, attempt_id, score_percent, valid_until
       ) VALUES (
         $1, $2, $3, $4, $5, ${validUntilExpr}
       ) RETURNING id;`,
      [userId, examId, versionId, attRes.rows[0].id, scorePercent]
    );

    return certRes.rows[0].id;
  }

  it("returns null for another user's certificate and for an unknown id (identical result)", async () => {
    const ownerCertId = await seedCert(OWNER_ID, "NULL");

    const asOther = await getOwnCertificate(OTHER_ID, ownerCertId);
    const asUnknown = await getOwnCertificate(OWNER_ID, UNKNOWN_CERT_ID);

    expect(asOther).toBeNull();
    expect(asUnknown).toBeNull();
    expect(asOther).toBe(asUnknown);
  });

  it("returns joined exam, version, and holder profile data for the owner", async () => {
    const certId = await seedCert(OWNER_ID, "NULL", 92);

    const single = await getOwnCertificate(OWNER_ID, certId);
    expect(single).not.toBeNull();
    expect(single?.id).toBe(certId);
    expect(single?.referenceCode).toBe(certId.slice(0, 8).toUpperCase());
    expect(single?.examSlug).toBe("shonen-foundations");
    expect(single?.examTier).toBe("bronze");
    expect(single?.examTitle).toBe("Shonen Foundations Exam");
    expect(single?.holderName).toBe("Sakura Fan");
    expect(single?.scorePercent).toBe(92);

    const list = await getOwnCertificates(OWNER_ID);
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(certId);

    // Fallback to username when display_name is null
    const otherCertId = await seedCert(OTHER_ID, "NULL", 80);
    const otherCert = await getOwnCertificate(OTHER_ID, otherCertId);
    expect(otherCert?.holderName).toBe("other_user");
  });

  it("computes validity: valid when valid_until is null or future, expired when past", async () => {
    const permId = await seedCert(OWNER_ID, "NULL");
    const futureId = await seedCert(OWNER_ID, "now() + interval '30 days'");
    const pastId = await seedCert(OWNER_ID, "now() - interval '1 day'");

    const perm = await getOwnCertificate(OWNER_ID, permId);
    const future = await getOwnCertificate(OWNER_ID, futureId);
    const past = await getOwnCertificate(OWNER_ID, pastId);

    expect(perm?.isValid).toBe(true);
    expect(perm?.validUntil).toBeNull();
    expect(future?.isValid).toBe(true);
    expect(future?.validUntil).not.toBeNull();
    expect(past?.isValid).toBe(false);
  });
});
