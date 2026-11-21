import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AttemptClient } from "./attempt-client";
import type {
  TakingScreenData,
  ResultScreenData,
  ExpiredScreenData,
} from "@/features/academy/queries";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({
    showToast: vi.fn(),
  }),
}));

vi.mock("@/features/academy/actions", () => ({
  submitAcademyAttemptAction: vi.fn(),
}));

const mockTakingData: TakingScreenData = {
  status: "in_progress",
  id: "11111111-1111-4111-8111-111111111111",
  examSlug: "shonen-trivia",
  examTier: "bronze",
  versionTitle: "Shonen Trivia Exam",
  timeLimitSeconds: 600,
  startedAt: new Date(Date.now() - 60000),
  expiresAt: new Date(Date.now() + 540000), // 9 minutes left
  questions: [
    {
      id: "q1",
      position: 1,
      prompt: "Who is the protagonist of Dragon Ball?",
      options: [
        { id: "opt_goku", text: "Goku" },
        { id: "opt_vegeta", text: "Vegeta" },
      ],
    },
    {
      id: "q2",
      position: 2,
      prompt: "What is Naruto's signature jutsu?",
      options: [
        { id: "opt_chidori", text: "Chidori" },
        { id: "opt_rasengan", text: "Rasengan" },
      ],
    },
  ],
  initialAnswers: {},
};

describe("AttemptClient Component (SSR / Static Markup)", () => {
  it("renders taking screen: shows first question, options, progress, and timer", () => {
    const html = renderToStaticMarkup(
      <AttemptClient initialData={mockTakingData} />
    );

    expect(html).toContain("Shonen Trivia Exam");
    expect(html).toContain("Question 1 of 2");
    expect(html).toContain("Who is the protagonist of Dragon Ball?");
    expect(html).toContain("Goku");
    expect(html).toContain("Vegeta");
    expect(html).toContain("Submit Exam");
  });

  it("renders expired view when initialData is expired", () => {
    const expiredData: ExpiredScreenData = {
      status: "expired",
      id: "att-expired",
      examSlug: "shonen-trivia",
      examTier: "bronze",
      versionTitle: "Shonen Trivia Exam",
      expiresAt: new Date(Date.now() - 10000),
    };

    const html = renderToStaticMarkup(
      <AttemptClient initialData={expiredData} />
    );

    expect(html).toContain("Time Has Expired");
    expect(html).toContain("bronze tier attempt");
    expect(html).toContain("Back to Academy Catalog");
  });

  it("renders result screen with passed status and score", () => {
    const submittedData: ResultScreenData = {
      status: "submitted",
      id: "att-submitted",
      examSlug: "shonen-trivia",
      examTier: "bronze",
      versionTitle: "Shonen Trivia Exam",
      passPercent: 70,
      scoreCorrect: 2,
      scoreTotal: 2,
      scorePercent: 100,
      passed: true,
      submittedAt: new Date(),
      expiresAt: new Date(),
      certification: {
        id: "cert-123",
        issuedAt: new Date(),
        validUntil: null,
      },
      review: [
        {
          id: "q1",
          position: 1,
          prompt: "Who is Goku?",
          options: [
            { id: "opt_a", text: "Saiyan" },
            { id: "opt_b", text: "Namekian" },
          ],
          selectedOptionId: "opt_a",
          correctOptionId: "opt_a",
          isCorrect: true,
          explanation: "Goku is a Saiyan.",
        },
      ],
    };

    const html = renderToStaticMarkup(
      <AttemptClient initialData={submittedData} />
    );

    expect(html).toContain("Exam Passed!");
    expect(html).toContain("100%");
    expect(html).toContain("2 / 2");
    expect(html).toContain("Certification Credential Issued");
    expect(html).toContain("Permanent credential (no expiration date)");
    expect(html).toContain("Question Review");
    expect(html).toContain("Who is Goku?");
    expect(html).toContain("Goku is a Saiyan.");
  });

  it("renders result screen with failed status", () => {
    const failedData: ResultScreenData = {
      status: "submitted",
      id: "att-failed",
      examSlug: "shonen-trivia",
      examTier: "bronze",
      versionTitle: "Shonen Trivia Exam",
      passPercent: 70,
      scoreCorrect: 0,
      scoreTotal: 2,
      scorePercent: 0,
      passed: false,
      submittedAt: new Date(),
      expiresAt: new Date(),
      certification: null,
      review: null,
    };

    const html = renderToStaticMarkup(
      <AttemptClient initialData={failedData} />
    );

    expect(html).toContain("Exam Not Passed");
    expect(html).toContain("0%");
    expect(html).toContain("0 / 2");
    expect(html).not.toContain("Certification Credential Issued");
    expect(html).not.toContain("Question Review");
  });
});
