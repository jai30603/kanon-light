import { describe, it, expect } from "vitest";
import { evaluateBadgeRules, type BadgeStats } from "./rules";
import type { BadgesConfig } from "@/lib/validation/settings";

const BASE_CONFIG: BadgesConfig = {
  enabled: true,
  disabledKeys: [],
  foundingCutoff: "2026-06-01T00:00:00.000Z",
};

function createMockStats(overrides: Partial<BadgeStats> = {}): BadgeStats {
  return {
    profileCreatedAt: new Date("2026-01-01T00:00:00.000Z"),
    isSuspended: false,
    firstRatingAt: null,
    qualifyingReviewCount: 0,
    review1At: null,
    review10At: null,
    approvedNewsCount: 0,
    news1At: null,
    news5At: null,
    publicCollection5At: null,
    ...overrides,
  };
}

describe("Badges Pure Rules (evaluateBadgeRules)", () => {
  it("returns empty array if config.enabled is false", () => {
    const stats = createMockStats({
      firstRatingAt: new Date("2026-01-05T00:00:00.000Z"),
    });
    const config = { ...BASE_CONFIG, enabled: false };
    expect(evaluateBadgeRules(stats, config)).toEqual([]);
  });

  it("returns empty array if user is suspended even if all stats qualify", () => {
    const stats = createMockStats({
      isSuspended: true,
      firstRatingAt: new Date("2026-01-05T00:00:00.000Z"),
      qualifyingReviewCount: 15,
      review1At: new Date("2026-01-06T00:00:00.000Z"),
      review10At: new Date("2026-01-10T00:00:00.000Z"),
      approvedNewsCount: 6,
      news1At: new Date("2026-01-07T00:00:00.000Z"),
      news5At: new Date("2026-01-11T00:00:00.000Z"),
      publicCollection5At: new Date("2026-01-08T00:00:00.000Z"),
    });
    expect(evaluateBadgeRules(stats, BASE_CONFIG)).toEqual([]);
  });

  it("skips disabled badge keys while awarding remaining qualifying badges", () => {
    const ratingDate = new Date("2026-01-05T00:00:00.000Z");
    const reviewDate = new Date("2026-01-06T00:00:00.000Z");
    const stats = createMockStats({
      firstRatingAt: ratingDate,
      qualifyingReviewCount: 1,
      review1At: reviewDate,
    });
    const config: BadgesConfig = {
      ...BASE_CONFIG,
      disabledKeys: ["first_verdict"],
      foundingCutoff: null,
    };

    const badges = evaluateBadgeRules(stats, config);
    expect(badges).toHaveLength(1);
    expect(badges[0]).toEqual({
      key: "first_review",
      earnedAt: reviewDate,
    });
  });

  describe("First Verdict Badge", () => {
    it("is not awarded if firstRatingAt is null", () => {
      const stats = createMockStats({ firstRatingAt: null });
      const badges = evaluateBadgeRules(stats, {
        ...BASE_CONFIG,
        foundingCutoff: null,
      });
      expect(badges.find((b) => b.key === "first_verdict")).toBeUndefined();
    });

    it("is awarded with earnedAt = firstRatingAt when 1 rating exists", () => {
      const date = new Date("2026-02-01T12:00:00.000Z");
      const stats = createMockStats({ firstRatingAt: date });
      const badges = evaluateBadgeRules(stats, {
        ...BASE_CONFIG,
        foundingCutoff: null,
      });
      expect(badges.find((b) => b.key === "first_verdict")).toEqual({
        key: "first_verdict",
        earnedAt: date,
      });
    });
  });

  describe("Review Badges (first_review, reviewer)", () => {
    it("awards neither if qualifyingReviewCount is 0", () => {
      const stats = createMockStats({ qualifyingReviewCount: 0 });
      const badges = evaluateBadgeRules(stats, {
        ...BASE_CONFIG,
        foundingCutoff: null,
      });
      expect(
        badges.filter((b) => b.key === "first_review" || b.key === "reviewer")
      ).toEqual([]);
    });

    it("awards first_review but NOT reviewer at 1..9 reviews", () => {
      const r1Date = new Date("2026-02-01T00:00:00.000Z");
      const stats9 = createMockStats({
        qualifyingReviewCount: 9,
        review1At: r1Date,
        review10At: null,
      });
      const badges = evaluateBadgeRules(stats9, {
        ...BASE_CONFIG,
        foundingCutoff: null,
      });
      expect(badges.find((b) => b.key === "first_review")).toEqual({
        key: "first_review",
        earnedAt: r1Date,
      });
      expect(badges.find((b) => b.key === "reviewer")).toBeUndefined();
    });

    it("awards both first_review and reviewer at 10 reviews", () => {
      const r1Date = new Date("2026-02-01T00:00:00.000Z");
      const r10Date = new Date("2026-02-15T00:00:00.000Z");
      const stats10 = createMockStats({
        qualifyingReviewCount: 10,
        review1At: r1Date,
        review10At: r10Date,
      });
      const badges = evaluateBadgeRules(stats10, {
        ...BASE_CONFIG,
        foundingCutoff: null,
      });
      expect(badges.find((b) => b.key === "first_review")).toEqual({
        key: "first_review",
        earnedAt: r1Date,
      });
      expect(badges.find((b) => b.key === "reviewer")).toEqual({
        key: "reviewer",
        earnedAt: r10Date,
      });
    });
  });

  describe("Collection Starter Badge", () => {
    it("is not awarded if publicCollection5At is null (< 5 items)", () => {
      const stats = createMockStats({ publicCollection5At: null });
      const badges = evaluateBadgeRules(stats, {
        ...BASE_CONFIG,
        foundingCutoff: null,
      });
      expect(
        badges.find((b) => b.key === "collection_starter")
      ).toBeUndefined();
    });

    it("is awarded with earnedAt = publicCollection5At when reaching 5 items", () => {
      const colDate = new Date("2026-03-01T15:30:00.000Z");
      const stats = createMockStats({ publicCollection5At: colDate });
      const badges = evaluateBadgeRules(stats, {
        ...BASE_CONFIG,
        foundingCutoff: null,
      });
      expect(badges.find((b) => b.key === "collection_starter")).toEqual({
        key: "collection_starter",
        earnedAt: colDate,
      });
    });
  });

  describe("News Badges (news_scout, news_contributor)", () => {
    it("awards neither if approvedNewsCount is 0", () => {
      const stats = createMockStats({ approvedNewsCount: 0 });
      const badges = evaluateBadgeRules(stats, {
        ...BASE_CONFIG,
        foundingCutoff: null,
      });
      expect(
        badges.filter(
          (b) => b.key === "news_scout" || b.key === "news_contributor"
        )
      ).toEqual([]);
    });

    it("awards news_scout but NOT news_contributor at 1..4 approved news items", () => {
      const n1Date = new Date("2026-01-10T00:00:00.000Z");
      const stats4 = createMockStats({
        approvedNewsCount: 4,
        news1At: n1Date,
        news5At: null,
      });
      const badges = evaluateBadgeRules(stats4, {
        ...BASE_CONFIG,
        foundingCutoff: null,
      });
      expect(badges.find((b) => b.key === "news_scout")).toEqual({
        key: "news_scout",
        earnedAt: n1Date,
      });
      expect(badges.find((b) => b.key === "news_contributor")).toBeUndefined();
    });

    it("awards both news_scout and news_contributor at 5 approved news items", () => {
      const n1Date = new Date("2026-01-10T00:00:00.000Z");
      const n5Date = new Date("2026-01-25T00:00:00.000Z");
      const stats5 = createMockStats({
        approvedNewsCount: 5,
        news1At: n1Date,
        news5At: n5Date,
      });
      const badges = evaluateBadgeRules(stats5, {
        ...BASE_CONFIG,
        foundingCutoff: null,
      });
      expect(badges.find((b) => b.key === "news_scout")).toEqual({
        key: "news_scout",
        earnedAt: n1Date,
      });
      expect(badges.find((b) => b.key === "news_contributor")).toEqual({
        key: "news_contributor",
        earnedAt: n5Date,
      });
    });
  });

  describe("Founding Member Badge", () => {
    it("is not awarded if foundingCutoff is null", () => {
      const stats = createMockStats({
        profileCreatedAt: new Date("2025-01-01T00:00:00.000Z"),
      });
      const badges = evaluateBadgeRules(stats, {
        ...BASE_CONFIG,
        foundingCutoff: null,
      });
      expect(badges.find((b) => b.key === "founding_member")).toBeUndefined();
    });

    it("is awarded if profile was created strictly before cutoff", () => {
      const cutoff = "2026-01-01T00:00:00.000Z";
      const beforeDate = new Date("2025-12-31T23:59:59.999Z");
      const stats = createMockStats({ profileCreatedAt: beforeDate });
      const badges = evaluateBadgeRules(stats, {
        ...BASE_CONFIG,
        foundingCutoff: cutoff,
      });
      expect(badges.find((b) => b.key === "founding_member")).toEqual({
        key: "founding_member",
        earnedAt: beforeDate,
      });
    });

    it("is not awarded if profile was created exactly at or after cutoff", () => {
      const cutoff = "2026-01-01T00:00:00.000Z";
      const exactDate = new Date(cutoff);
      const afterDate = new Date("2026-01-01T00:00:00.001Z");

      const statsExact = createMockStats({ profileCreatedAt: exactDate });
      expect(
        evaluateBadgeRules(statsExact, {
          ...BASE_CONFIG,
          foundingCutoff: cutoff,
        })
      ).toEqual([]);

      const statsAfter = createMockStats({ profileCreatedAt: afterDate });
      expect(
        evaluateBadgeRules(statsAfter, {
          ...BASE_CONFIG,
          foundingCutoff: cutoff,
        })
      ).toEqual([]);
    });
  });
});
