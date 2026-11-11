import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TasteCircleSetting } from "./taste-circle-setting";
import { DEFAULT_TASTE_CIRCLE_CONFIG } from "@/lib/validation/settings";
import type { TasteValidationResult } from "@/features/taste/validation";

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/features/admin/settings", () => ({
  updateAppSettingAction: vi.fn(),
}));

vi.mock("@/features/taste/actions", () => ({
  runTasteValidationAction: vi.fn(),
}));

describe("TasteCircleSetting - Statistical Validation Render States", () => {
  it("renders validation tool trigger and explanation copy", () => {
    const html = renderToStaticMarkup(
      <TasteCircleSetting initialConfig={DEFAULT_TASTE_CIRCLE_CONFIG} />
    );

    expect(html).toContain("Match Validation Tool (Real vs Shuffled Baseline)");
    expect(html).toContain("Run validation");
    expect(html).toContain(
      "Validates scoring by comparing real user pairs against a randomized baseline"
    );
  });

  it("renders not_enough_data state with reason and required counts", () => {
    const notEnoughDataResult: TasteValidationResult = {
      status: "not_enough_data",
      reason:
        "Fewer than 50 eligible users have 10+ ratings (12 found, 50 required).",
      usersWithTenRatingsCount: 12,
      qualifyingPairsCount: 45,
    };

    const html = renderToStaticMarkup(
      <TasteCircleSetting
        initialConfig={DEFAULT_TASTE_CIRCLE_CONFIG}
        initialValidationResult={notEnoughDataResult}
      />
    );

    expect(html).toContain("Not enough data yet");
    expect(html).toContain(
      "Fewer than 50 eligible users have 10+ ratings (12 found, 50 required)."
    );
    expect(html).toContain("Users with 10+ ratings");
    expect(html).toContain("12 / 50 required");
    expect(html).toContain("Qualifying shared pairs");
    expect(html).toContain("45 / 200 required");
  });

  it("renders ready state with metrics, distributions, and suggested threshold", () => {
    const readyResult: TasteValidationResult = {
      status: "ready",
      sampleSize: 320,
      minMatchPercent: 75,
      realShareAtOrAboveMinMatch: 0.185,
      shuffledShareAtOrAboveMinMatch: 0.038,
      suggestedThreshold: 78,
      usersWithTenRatingsCount: 85,
      qualifyingPairsCount: 410,
      histogram: [
        {
          bucket: "0-9",
          realCount: 5,
          realPercent: 1.6,
          shuffledCount: 20,
          shuffledPercent: 6.3,
        },
        {
          bucket: "70-79",
          realCount: 80,
          realPercent: 25.0,
          shuffledCount: 30,
          shuffledPercent: 9.4,
        },
        {
          bucket: "80-89",
          realCount: 50,
          realPercent: 15.6,
          shuffledCount: 10,
          shuffledPercent: 3.1,
        },
      ],
    };

    const html = renderToStaticMarkup(
      <TasteCircleSetting
        initialConfig={DEFAULT_TASTE_CIRCLE_CONFIG}
        initialValidationResult={readyResult}
      />
    );

    // Metrics summary cards
    expect(html).toContain("Sample Size");
    expect(html).toContain("320 pairs");
    expect(html).toContain("Real At/Above 75%");
    expect(html).toContain("18.5%");
    expect(html).toContain("Shuffled At/Above 75%");
    expect(html).toContain("3.8%");
    expect(html).toContain("Suggested Threshold (≤5% noise)");
    expect(html).toContain("78%");

    // Distribution histogram
    expect(html).toContain("Real vs Shuffled Distribution (10-point buckets)");
    expect(html).toContain("0-9");
    expect(html).toContain("70-79");
    expect(html).toContain("80-89");
    expect(html).toContain("25%");
    expect(html).toContain("15.6%");
    expect(html).toContain("9.4%");
    expect(html).toContain("3.1%");
    expect(html).toContain("Real");
    expect(html).toContain("Shuffled (noise)");
  });
});
