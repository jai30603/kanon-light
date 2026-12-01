import { describe, it, expect } from "vitest";
import { resolveUserExamStatus, getExamStatusPresentation } from "./status";

describe("Academy Exam Status Resolution & Presentation", () => {
  const now = new Date("2026-12-01T12:00:00Z");

  it("Start (available): returns available when no attempt, cert, or cooldown exists", () => {
    const status = resolveUserExamStatus({
      inProgressAttemptId: null,
      certifications: [],
      cooldownRemainingSeconds: 0,
      now,
    });

    expect(status).toEqual({ type: "available" });
    const ui = getExamStatusPresentation(status);
    expect(ui.catalogCtaLabel).toBe("Take Exam");
    expect(ui.detailCtaLabel).toBe("Start Exam Now");
  });

  it("Resume (in_progress): returns in_progress when an attempt is active", () => {
    const status = resolveUserExamStatus({
      inProgressAttemptId: "attempt-abc",
      certifications: [{ validUntil: null }],
      cooldownRemainingSeconds: 300,
      now,
    });

    expect(status).toEqual({ type: "in_progress", attemptId: "attempt-abc" });
    const ui = getExamStatusPresentation(status);
    expect(ui.statusText).toBe("Attempt In Progress");
    expect(ui.catalogCtaLabel).toBe("Resume Exam");
    expect(ui.detailCtaLabel).toBe("Resume Exam");
  });

  it("Cooldown (Retake available in X): returns cooldown when no cert/in_progress and remaining > 0", () => {
    const status = resolveUserExamStatus({
      inProgressAttemptId: null,
      certifications: [],
      cooldownRemainingSeconds: 3900,
      now,
    });

    expect(status).toEqual({ type: "cooldown", remainingSeconds: 3900 });
    const ui = getExamStatusPresentation(status);
    expect(ui.statusText).toBe("Retake available in 1h 5m");
    expect(ui.catalogCtaLabel).toBe("On Cooldown");
    expect(ui.detailCtaLabel).toBe("On Cooldown");
  });

  it("Certified (valid until future date or no expiry): returns certified for active certs", () => {
    const futureDate = new Date("2027-06-01T12:00:00Z");
    const statusWithDate = resolveUserExamStatus({
      certifications: [{ validUntil: futureDate }],
      now,
    });
    expect(statusWithDate).toEqual({
      type: "certified",
      validUntil: futureDate,
    });
    const uiWithDate = getExamStatusPresentation(statusWithDate);
    expect(uiWithDate.statusText).toContain("Certified (until");
    expect(uiWithDate.detailCtaLabel).toBe("Retake Exam");

    const statusPermanent = resolveUserExamStatus({
      certifications: [{ validUntil: null }],
      now,
    });
    expect(statusPermanent).toEqual({ type: "certified", validUntil: null });
    const uiPermanent = getExamStatusPresentation(statusPermanent);
    expect(uiPermanent.statusText).toBe("Certified (no expiry)");
  });

  it("Expired: returns expired when certification valid_until is in the past", () => {
    const pastDate = new Date("2026-11-01T12:00:00Z");
    const status = resolveUserExamStatus({
      inProgressAttemptId: null,
      certifications: [{ validUntil: pastDate }],
      cooldownRemainingSeconds: 0,
      now,
    });

    expect(status).toEqual({ type: "expired" });
    const ui = getExamStatusPresentation(status);
    expect(ui.statusText).toBe("Certification Expired");
    expect(ui.catalogCtaLabel).toBe("Retake");
    expect(ui.detailCtaLabel).toBe("Start Exam Now");
  });
});
