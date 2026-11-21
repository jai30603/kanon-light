import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AcademyClient, KANON_SAMPLE_EXAM_JSON } from "./academy-client";
import type { AdminExamListItem } from "@/features/academy/queries";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/features/academy/actions", () => ({
  validateExamJsonAction: vi.fn(),
  saveExamDraftAction: vi.fn(),
  publishExamVersionAction: vi.fn(),
}));

describe("AcademyClient Component Tests", () => {
  const sampleExams: AdminExamListItem[] = [
    {
      id: "exam-1",
      slug: "kanon-verdict-foundations",
      tier: "bronze",
      status: "published",
      createdAt: new Date("2026-11-20T10:00:00Z"),
      versions: [
        {
          id: "ver-1",
          versionNumber: 1,
          status: "published",
          title: "Kanon Light Verdict Foundations",
          description: "Platform core principles.",
          timeLimitSeconds: 600,
          passPercent: 70,
          questionsServed: 3,
          revealPolicy: "on_pass",
          cooldownSeconds: 3600,
          validityDays: null,
          publishedAt: new Date("2026-11-20T10:05:00Z"),
          createdAt: new Date("2026-11-20T10:00:00Z"),
          questionCount: 3,
          questions: [
            {
              id: "q-1",
              position: 1,
              prompt: "What is Tier 4 on Kanon Light?",
              options: [
                { id: "a", text: "Masterpiece" },
                { id: "b", text: "Skip" },
              ],
              correctOptionId: "a",
              explanation: "Masterpiece is Tier 4.",
            },
          ],
        },
        {
          id: "ver-2",
          versionNumber: 2,
          status: "draft",
          title: "Kanon Light Foundations V2",
          description: "Draft iteration.",
          timeLimitSeconds: 600,
          passPercent: 70,
          questionsServed: 3,
          revealPolicy: "on_pass",
          cooldownSeconds: 3600,
          validityDays: null,
          publishedAt: null,
          createdAt: new Date("2026-11-21T10:00:00Z"),
          questionCount: 3,
          questions: [
            {
              id: "q-2",
              position: 1,
              prompt: "What is Tier 1 on Kanon Light?",
              options: [
                { id: "a", text: "Skip" },
                { id: "b", text: "Decent" },
              ],
              correctOptionId: "a",
              explanation: "Skip is Tier 1.",
            },
          ],
        },
      ],
    },
  ];

  it("renders editor, action buttons, and empty state when initialExams is empty", () => {
    const html = renderToStaticMarkup(<AcademyClient initialExams={[]} />);

    expect(html).toContain("JSON Import Editor");
    expect(html).toContain("Insert sample");
    expect(html).toContain("Validate (dry run)");
    expect(html).toContain("Save draft");
    expect(html).toContain("No exams found in database");
  });

  it("renders curated exams and version table with Publish button on draft", () => {
    const html = renderToStaticMarkup(
      <AcademyClient initialExams={sampleExams} />
    );

    expect(html).toContain("kanon-verdict-foundations");
    expect(html).toContain("bronze");
    expect(html).toContain("v1");
    expect(html).toContain("v2");
    expect(html).toContain("Preview");
    expect(html).toContain("Publish");
  });

  it("verifies KANON_SAMPLE_EXAM_JSON contains original Kanon Light questions and valid schema", () => {
    const parsed = JSON.parse(KANON_SAMPLE_EXAM_JSON);
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.exam.slug).toBe("kanon-verdict-foundations");
    expect(parsed.exam.tier).toBe("bronze");
    expect(parsed.questions).toHaveLength(3);

    const prompts = parsed.questions.map(
      (q: { prompt: string }) => q.prompt
    );
    expect(prompts.some((p: string) => p.includes("pinnacle honor"))).toBe(
      true
    );
    expect(prompts.some((p: string) => p.includes("four fixed verdict tiers"))).toBe(
      true
    );
  });

  it("renders validation errors list when errors exist", () => {
    const html = renderToStaticMarkup(
      <AcademyClient
        initialExams={[]}
        initialErrors={[
          {
            path: "exam.slug",
            message: "Slug must be lowercase alphanumeric.",
          },
          {
            path: "version.timeLimitSeconds",
            message: "Must be between 60 and 14400.",
          },
        ]}
      />
    );

    expect(html).toContain("Validation Errors (2)");
    expect(html).toContain("[exam.slug]:");
    expect(html).toContain("Slug must be lowercase alphanumeric.");
    expect(html).toContain("[version.timeLimitSeconds]:");
  });

  it("renders warnings list when warnings exist", () => {
    const html = renderToStaticMarkup(
      <AcademyClient
        initialExams={[]}
        initialWarnings={[
          {
            path: "questions[0].explanation",
            message: "Contains web URL; exam content should be original text.",
          },
        ]}
      />
    );

    expect(html).toContain("Validation Warnings (1)");
    expect(html).toContain("[questions[0].explanation]:");
    expect(html).toContain("Contains web URL");
  });

  it("renders confirm replace draft checkbox when showConfirmCheckbox is true", () => {
    const html = renderToStaticMarkup(
      <AcademyClient
        initialExams={[]}
        initialShowConfirmCheckbox={true}
      />
    );

    expect(html).toContain("Replace existing draft version");
  });

  it("renders dry-run summary card when dryRun result is present", () => {
    const html = renderToStaticMarkup(
      <AcademyClient
        initialExams={[]}
        initialDryRun={{
          status: "replace_draft",
          message: "Will replace existing draft version 1.",
          targetVersionNumber: 1,
          requiresConfirmation: true,
        }}
      />
    );

    expect(html).toContain("Dry Run Result: replace draft");
    expect(html).toContain("Will replace existing draft version 1.");
  });
});
