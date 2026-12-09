import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { VerdictBadge } from "./badge";
import {
  VerdictSelector,
  handleVerdictSelectorKeyDown,
} from "./verdict-selector";
import { VerdictMeter } from "./verdict-meter";
import { listVerdictsInOrder } from "@/lib/verdict-config";

describe("Six-Verdict Shared UI Components", () => {
  it("VerdictBadge renders dot + label + accessible name for all 6 tiers and sizes", () => {
    for (const tier of listVerdictsInOrder("best")) {
      const htmlSm = renderToStaticMarkup(
        <VerdictBadge verdict={tier.level} size="sm" />
      );
      const htmlMd = renderToStaticMarkup(
        <VerdictBadge verdict={tier.level} size="md" />
      );

      expect(htmlSm).toContain(`aria-label="${tier.label}"`);
      expect(htmlSm).toContain(tier.label);
      expect(htmlSm).toContain('aria-hidden="true"');
      expect(htmlSm).toContain("bg-current");
      expect(htmlSm).toContain("h-[22px]");
      expect(htmlMd).toContain(tier.label);
      expect(htmlMd).toContain("px-2.5");
      expect(htmlMd).toContain("h-[26px]");
    }
  });

  it("VerdictBadge uses the tier's chip tokens: tinted fill, tinted border, verdict text token", () => {
    const keys: Record<number, string> = {
      6: "goated",
      5: "masterpiece",
      4: "solid",
      3: "one-time",
      2: "not-for-me",
      1: "skip",
    };
    for (const tier of listVerdictsInOrder("best")) {
      const key = keys[tier.level];
      const html = renderToStaticMarkup(<VerdictBadge verdict={tier.level} />);
      expect(html).toContain(`bg-verdict-${key}-chip-bg`);
      expect(html).toContain(`border-verdict-${key}-chip-border`);
      expect(html).toContain(`text-verdict-${key}-text`);
      // Chip uses a dot, not the tier icon.
      expect(html).not.toContain("<svg");
      expect(html).not.toMatch(/#[0-9a-f]{3,8}/i);
    }
  });

  it("VerdictBadge keeps its short label and className props", () => {
    const html = renderToStaticMarkup(
      <VerdictBadge verdict={5} short className="extra-class" />
    );
    expect(html).toContain(">Peak<");
    expect(html).toContain('aria-label="Masterpiece"');
    expect(html).toContain("extra-class");
  });

  it("VerdictSelector renders all 6 icon buttons with min-h/min-w 44px size classes, title tooltips, aria-pressed, and selected word", () => {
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

  it("VerdictSelector keyboard handler moves focus for ArrowLeft/Right/Up/Down/Home/End, selects with Enter/Space, and updates aria-pressed on value change", () => {
    const tiers = listVerdictsInOrder("best");
    const focusCalls: number[] = [];
    const buttonRefs = tiers.map((_, idx) => ({
      focus: () => focusCalls.push(idx),
    }));
    const onChange = vi.fn();
    const makeEvent = (key: string) => ({
      key,
      preventDefault: vi.fn(),
    });

    // ArrowRight wraps 5 -> 0 and moves linearly 0 -> 1
    expect(
      handleVerdictSelectorKeyDown(
        makeEvent("ArrowRight"),
        0,
        tiers,
        buttonRefs,
        onChange
      )
    ).toBe(1);
    expect(
      handleVerdictSelectorKeyDown(
        makeEvent("ArrowRight"),
        5,
        tiers,
        buttonRefs,
        onChange
      )
    ).toBe(0);

    // ArrowDown moves forward
    expect(
      handleVerdictSelectorKeyDown(
        makeEvent("ArrowDown"),
        2,
        tiers,
        buttonRefs,
        onChange
      )
    ).toBe(3);

    // ArrowLeft wraps 0 -> 5, ArrowUp moves backward
    expect(
      handleVerdictSelectorKeyDown(
        makeEvent("ArrowLeft"),
        0,
        tiers,
        buttonRefs,
        onChange
      )
    ).toBe(5);
    expect(
      handleVerdictSelectorKeyDown(
        makeEvent("ArrowUp"),
        3,
        tiers,
        buttonRefs,
        onChange
      )
    ).toBe(2);

    // Home -> 0, End -> 5
    expect(
      handleVerdictSelectorKeyDown(
        makeEvent("Home"),
        4,
        tiers,
        buttonRefs,
        onChange
      )
    ).toBe(0);
    expect(
      handleVerdictSelectorKeyDown(
        makeEvent("End"),
        1,
        tiers,
        buttonRefs,
        onChange
      )
    ).toBe(5);

    expect(focusCalls).toEqual([1, 0, 3, 5, 2, 0, 5]);

    // Enter and Space select the focused tier
    handleVerdictSelectorKeyDown(
      makeEvent("Enter"),
      2,
      tiers,
      buttonRefs,
      onChange
    );
    handleVerdictSelectorKeyDown(
      makeEvent(" "),
      4,
      tiers,
      buttonRefs,
      onChange
    );
    expect(onChange).toHaveBeenNthCalledWith(1, tiers[2].level);
    expect(onChange).toHaveBeenNthCalledWith(2, tiers[4].level);

    // Re-rendering with the newly selected value updates aria-pressed="true" to that tier
    const htmlUpdated = renderToStaticMarkup(
      <VerdictSelector value={tiers[2].level} onChange={onChange} />
    );
    expect(htmlUpdated).toContain(
      `aria-pressed="true" aria-label="${tiers[2].label}"`
    );
    expect(htmlUpdated).toContain(tiers[2].label);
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
