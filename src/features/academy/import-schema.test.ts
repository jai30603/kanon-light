import { describe, it, expect } from "vitest";
import { validateExamJson } from "./import-schema";

function makeValidPayload() {
  return {
    schemaVersion: 1,
    exam: {
      slug: "kanon-foundations",
      tier: "bronze",
    },
    version: {
      title: "Kanon Foundations",
      description: "Testing core mechanics of Kanon Light.",
      timeLimitSeconds: 600,
      passPercent: 70,
      questionsServed: 2,
      revealPolicy: "on_pass",
      cooldownSeconds: 3600,
      validityDays: null,
    },
    questions: [
      {
        prompt: "What is Tier 4 on Kanon Light?",
        options: [
          { id: "opt_a", text: "Masterpiece" },
          { id: "opt_b", text: "Recommended" },
          { id: "opt_c", text: "Decent" },
          { id: "opt_d", text: "Skip" },
        ],
        correctOptionId: "opt_a",
        explanation: "Masterpiece is Tier 4.",
      },
      {
        prompt: "What is Tier 1 on Kanon Light?",
        options: [
          { id: "opt_a", text: "Masterpiece" },
          { id: "opt_b", text: "Skip" },
        ],
        correctOptionId: "opt_b",
        explanation: null,
      },
    ],
  };
}

describe("Academy Import Schema Validation", () => {
  it("validates a complete, valid payload successfully with summary", () => {
    const raw = JSON.stringify(makeValidPayload());
    const res = validateExamJson(raw);
    expect(res.ok).toBe(true);
    expect(res.errors).toHaveLength(0);
    expect(res.warnings).toHaveLength(0);
    expect(res.summary).toEqual({
      questions: 2,
      optionsPerQuestion: { min: 2, max: 4 },
    });
    expect(res.data?.exam.slug).toBe("kanon-foundations");
    expect(res.data?.version.questionsServed).toBe(2);
  });

  it("strips leading UTF-8 BOM cleanly", () => {
    const raw = "\uFEFF" + JSON.stringify(makeValidPayload());
    const res = validateExamJson(raw);
    expect(res.ok).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("rejects payloads exceeding 200 KB before JSON.parse", () => {
    const largeStr = "a".repeat(201 * 1024);
    const res = validateExamJson(largeStr);
    expect(res.ok).toBe(false);
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0].path).toBe("payload");
    expect(res.errors[0].message).toContain("exceeds 200 KB");
  });

  it("handles malformed JSON with a single clear error", () => {
    const res = validateExamJson("{ invalid json: ");
    expect(res.ok).toBe(false);
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0].path).toBe("json");
    expect(res.errors[0].message).toContain("Invalid JSON format");
  });

  it("rejects non-object root", () => {
    const res = validateExamJson("[]");
    expect(res.ok).toBe(false);
    expect(res.errors[0].path).toBe("root");
  });

  it("rejects invalid schemaVersion", () => {
    const payload = makeValidPayload();
    // @ts-expect-error testing invalid version
    payload.schemaVersion = 2;
    const res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "schemaVersion")).toBe(true);
  });

  it("enforces slug regex ^[a-z0-9]+(-[a-z0-9]+)*$", () => {
    const payload = makeValidPayload();
    payload.exam.slug = "Invalid Slug!";
    const res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "exam.slug")).toBe(true);
  });

  it("rejects invalid tier", () => {
    const payload = makeValidPayload();
    // @ts-expect-error testing invalid tier
    payload.exam.tier = "diamond";
    const res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "exam.tier")).toBe(true);
  });

  it("enforces title length (1..120)", () => {
    const payload = makeValidPayload();
    payload.version.title = "";
    let res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "version.title")).toBe(true);

    payload.version.title = "a".repeat(121);
    res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "version.title")).toBe(true);
  });

  it("enforces description max 2000 chars", () => {
    const payload = makeValidPayload();
    payload.version.description = "a".repeat(2001);
    const res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "version.description")).toBe(true);
  });

  it("enforces timeLimitSeconds range (60..14400)", () => {
    const payload = makeValidPayload();
    payload.version.timeLimitSeconds = 59;
    let res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "version.timeLimitSeconds")).toBe(
      true
    );

    payload.version.timeLimitSeconds = 14401;
    res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "version.timeLimitSeconds")).toBe(
      true
    );
  });

  it("enforces passPercent range (1..100)", () => {
    const payload = makeValidPayload();
    payload.version.passPercent = 0;
    let res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "version.passPercent")).toBe(true);

    payload.version.passPercent = 101;
    res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "version.passPercent")).toBe(true);
  });

  it("enforces cooldownSeconds range (0..2592000)", () => {
    const payload = makeValidPayload();
    payload.version.cooldownSeconds = -1;
    let res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "version.cooldownSeconds")).toBe(
      true
    );

    payload.version.cooldownSeconds = 2592001;
    res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "version.cooldownSeconds")).toBe(
      true
    );
  });

  it("enforces validityDays (null or 1..3650)", () => {
    const payload = makeValidPayload();
    payload.version.validityDays = 0;
    let res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "version.validityDays")).toBe(
      true
    );

    payload.version.validityDays = 3651;
    res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "version.validityDays")).toBe(
      true
    );

    payload.version.validityDays = 365;
    res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(true);
  });

  it("enforces revealPolicy ('always' | 'on_pass' | 'never')", () => {
    const payload = makeValidPayload();
    // @ts-expect-error testing invalid reveal policy
    payload.version.revealPolicy = "sometimes";
    const res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "version.revealPolicy")).toBe(
      true
    );
  });

  it("enforces questionsServed <= questions.length", () => {
    const payload = makeValidPayload();
    payload.version.questionsServed = 3; // only 2 questions exist
    const res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "version.questionsServed")).toBe(
      true
    );
  });

  it("enforces prompt length (1..1000)", () => {
    const payload = makeValidPayload();
    payload.questions[0].prompt = "";
    let res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "questions[0].prompt")).toBe(true);

    payload.questions[0].prompt = "x".repeat(1001);
    res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "questions[0].prompt")).toBe(true);
  });

  it("rejects duplicate prompts within one exam", () => {
    const payload = makeValidPayload();
    payload.questions[1].prompt = payload.questions[0].prompt;
    const res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(
      res.errors.some((e) => e.message.includes("Duplicate prompt text"))
    ).toBe(true);
  });

  it("enforces option count between 2 and 6", () => {
    const payload = makeValidPayload();
    payload.questions[0].options = [{ id: "opt_a", text: "Solo Option" }];
    payload.questions[0].correctOptionId = "opt_a";
    let res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "questions[0].options")).toBe(
      true
    );

    payload.questions[0].options = [
      { id: "1", text: "1" },
      { id: "2", text: "2" },
      { id: "3", text: "3" },
      { id: "4", text: "4" },
      { id: "5", text: "5" },
      { id: "6", text: "6" },
      { id: "7", text: "7" },
    ];
    payload.questions[0].correctOptionId = "1";
    res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "questions[0].options")).toBe(
      true
    );
  });

  it("enforces option id regex and uniqueness within question", () => {
    const payload = makeValidPayload();
    payload.questions[0].options[0].id = "INVALID ID!";
    let res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(
      res.errors.some((e) => e.path === "questions[0].options[0].id")
    ).toBe(true);

    // Duplicate option id
    payload.questions[0].options[0].id = "duplicate";
    payload.questions[0].options[1].id = "duplicate";
    res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(
      res.errors.some((e) => e.message.includes("Duplicate option id"))
    ).toBe(true);
  });

  it("enforces option text length and uniqueness within question", () => {
    const payload = makeValidPayload();
    payload.questions[0].options[0].text = "";
    let res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(
      res.errors.some((e) => e.path === "questions[0].options[0].text")
    ).toBe(true);

    // Duplicate option text
    payload.questions[0].options[0].text = "Identical Choice";
    payload.questions[0].options[1].text = "Identical Choice";
    res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(
      res.errors.some((e) => e.message.includes("Duplicate option text"))
    ).toBe(true);
  });

  it("requires correctOptionId to match one of the question's option ids", () => {
    const payload = makeValidPayload();
    payload.questions[0].correctOptionId = "non_existent_id";
    const res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(
      res.errors.some((e) => e.path === "questions[0].correctOptionId")
    ).toBe(true);
  });

  it("enforces explanation max length 1000", () => {
    const payload = makeValidPayload();
    payload.questions[0].explanation = "e".repeat(1001);
    const res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.path === "questions[0].explanation")).toBe(
      true
    );
  });

  it("rejects forbidden control characters in strings", () => {
    const payload = makeValidPayload();
    payload.questions[0].prompt = "Hello\x00World";
    const res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(
      res.errors.some((e) => e.message.includes("control characters"))
    ).toBe(true);
  });

  it("emits warnings when strings contain http:// or https:// links without blocking ok status", () => {
    const payload = makeValidPayload();
    payload.questions[0].explanation =
      "For details see https://example.com/guide";
    const res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(true);
    expect(res.warnings).toHaveLength(1);
    expect(res.warnings[0].path).toBe("questions[0].explanation");
    expect(res.warnings[0].message).toContain("Contains web URL");
  });

  it("caps reported errors at 50", () => {
    const payload = makeValidPayload();
    // Generate 60 questions with invalid empty prompts
    payload.questions = Array.from({ length: 60 }, (_, i) => ({
      prompt: "",
      options: [
        { id: "a", text: "A" },
        { id: "b", text: "B" },
      ],
      correctOptionId: "a",
      explanation: null,
    }));
    payload.version.questionsServed = 10;
    const res = validateExamJson(JSON.stringify(payload));
    expect(res.ok).toBe(false);
    expect(res.errors).toHaveLength(50);
  });
});
