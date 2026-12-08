import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { VerdictBadge } from "./badge";
import { VerdictSelector } from "./verdict-selector";
import { VerdictMeter } from "./verdict-meter";
import { listVerdictsInOrder } from "@/lib/verdict-config";

describe("Six-Verdict Shared UI Components", () => {
  it("VerdictBadge renders icon + label + accessible name for all 6 tiers and sizes", () => {
    for (const tier of listVerdictsInOrder("best")) {
      const htmlSm = renderToStaticMarkup(
        <VerdictBadge verdict={tier.level} size="sm" />
      );
      const htmlMd = renderToStaticMarkup(
        <VerdictBadge verdict={tier.level} size="md" />
      );

      expect(htmlSm).toContain(`aria-label="${tier.label}"`);
      expect(htmlSm).toContain(tier.label);
      expect(htmlSm).toContain("<svg");
      expect(htmlSm).toContain('aria-hidden="true"');
      expect(htmlMd).toContain(tier.label);
      expect(htmlMd).toContain("px-2.5");
    }
  });

  it("VerdictSelector renders all 6 icon buttons with 44px touch targets, tooltips, aria-pressed, and selected word", () => {
    const onChange = vi.fn();
    const html = renderToStaticMarkup(
      <VerdictSelector value={6} onChange={onChange} />
    );

    expect(html).toContain('role="group"');
    expect(html).toContain('aria-label="Select your verdict"');

    for (const tier of listVerdictsInOrder("best")) {
      expect(html).toContain(`aria-label="${tier.label}"`);
      expect(html).toContain(`title="${tier.label}"`);
    }

    // Selected tier (Goated=6) has aria-pressed="true" and shows its word
    const pressedTrueMatches = html.match(/aria-pressed="true"/g) ?? [];
    const pressedFalseMatches = html.match(/aria-pressed="false"/g) ?? [];
    expect(pressedTrueMatches).toHaveLength(1);
    expect(pressedFalseMatches).toHaveLength(5);
    expect(html).toContain("Goated");
    expect(html).toContain("min-h-[44px]");
    expect(html).toContain("min-w-[44px]");
  });

  it("VerdictMeter renders all 6 verdict tiers in the breakdown legend", () => {
    const html = renderToStaticMarkup(
      <VerdictMeter distribution={{ 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 5 }} />
    );

    for (const tier of listVerdictsInOrder("best")) {
      expect(html).toContain(tier.label);
    }
    expect(html).toContain("20 total verdicts logged");
  });
});
