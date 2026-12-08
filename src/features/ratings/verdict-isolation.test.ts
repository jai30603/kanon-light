import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("Verdict System Strict Isolation", () => {
  const rootDir = process.cwd();
  const tokensPath = path.join(rootDir, "src/styles/tokens.css");

  it("asserts the six verdict hexes are exact in both dark and light blocks", () => {
    const css = fs.readFileSync(tokensPath, "utf-8");

    // Extract :root block (Dark Mode)
    const rootMatch = css.match(/:root\s*\{([\s\S]*?)\}/);
    expect(rootMatch, ":root CSS block must exist").not.toBeNull();
    const rootBlock = rootMatch![1];

    // Extract light block (Light Mode)
    const lightMatch = css.match(/\.light[\s\S]*?\{([\s\S]*?)\}/);
    expect(lightMatch, "Light theme CSS block must exist").not.toBeNull();
    const lightBlock = lightMatch![1];

    const expectedHexes = {
      "--verdict-skip": "#f07478",
      "--verdict-not-for-me": "#f5aa74",
      "--verdict-one-time": "#bdc5d3",
      "--verdict-solid": "#86cbff",
      "--verdict-masterpiece": "#c9b8ff",
      "--verdict-goated": "#ffd166",
    };

    // Assert Dark Mode verdict fill colors
    for (const [token, hex] of Object.entries(expectedHexes)) {
      const regex = new RegExp(`${token}:\\s*(${hex});`, "i");
      expect(
        regex.test(rootBlock),
        `Dark mode :root must have ${token}: ${hex};`
      ).toBe(true);
    }

    // Assert Light Mode verdict fill colors
    for (const [token, hex] of Object.entries(expectedHexes)) {
      const regex = new RegExp(`${token}:\\s*(${hex});`, "i");
      expect(
        regex.test(lightBlock),
        `Light mode .light must have ${token}: ${hex};`
      ).toBe(true);
    }

    // Assert dedicated text tokens exist for all 6 tiers in both themes
    const tierNames = [
      "skip",
      "not-for-me",
      "one-time",
      "solid",
      "masterpiece",
      "goated",
    ] as const;
    for (const tier of tierNames) {
      const regex = new RegExp(`--verdict-${tier}-text:\\s*#[0-9a-fA-F]{6};`);
      expect(
        regex.test(rootBlock),
        `Dark mode :root must define --verdict-${tier}-text`
      ).toBe(true);
      expect(
        regex.test(lightBlock),
        `Light mode .light must define --verdict-${tier}-text`
      ).toBe(true);
    }
  });

  it("ensures verdict configuration and components only read dedicated verdict tokens and never generic status tokens", () => {
    // 1. Check verdict-config.ts
    const configPath = path.join(rootDir, "src/lib/verdict-config.ts");
    const configContent = fs.readFileSync(configPath, "utf-8");

    expect(configContent).toContain("var(--verdict-skip)");
    expect(configContent).toContain("var(--verdict-not-for-me)");
    expect(configContent).toContain("var(--verdict-one-time)");
    expect(configContent).toContain("var(--verdict-solid)");
    expect(configContent).toContain("var(--verdict-masterpiece)");
    expect(configContent).toContain("var(--verdict-goated)");

    expect(configContent).toContain("text-verdict-skip-text");
    expect(configContent).toContain("text-verdict-not-for-me-text");
    expect(configContent).toContain("text-verdict-one-time-text");
    expect(configContent).toContain("text-verdict-solid-text");
    expect(configContent).toContain("text-verdict-masterpiece-text");
    expect(configContent).toContain("text-verdict-goated-text");

    expect(configContent).not.toContain("var(--danger)");
    expect(configContent).not.toContain("var(--warning)");
    expect(configContent).not.toContain("var(--amber)");
    expect(configContent).not.toContain("var(--cyan)");
    expect(configContent).not.toContain("var(--purple)");
    expect(configContent).not.toContain("bg-danger");
    expect(configContent).not.toContain("text-danger");

    // 2. Check VerdictBadge in badge.tsx
    const badgePath = path.join(rootDir, "src/components/ui/badge.tsx");
    const badgeContent = fs.readFileSync(badgePath, "utf-8");
    const verdictBadgeSection = badgeContent.slice(
      badgeContent.indexOf("export function VerdictBadge"),
      badgeContent.indexOf("export function RatingBadge")
    );

    expect(verdictBadgeSection).toContain("getVerdict(verdict)");
    expect(verdictBadgeSection).toContain("cfg.badgeClass");

    expect(verdictBadgeSection).not.toContain("bg-danger");
    expect(verdictBadgeSection).not.toContain("text-danger");
    expect(verdictBadgeSection).not.toContain("bg-amber");
    expect(verdictBadgeSection).not.toContain("text-amber");
    expect(verdictBadgeSection).not.toContain("bg-cyan");
    expect(verdictBadgeSection).not.toContain("text-cyan");
    expect(verdictBadgeSection).not.toContain("bg-purple");
    expect(verdictBadgeSection).not.toContain("text-purple");

    // 3. Check VerdictMeter
    const meterPath = path.join(rootDir, "src/components/ui/verdict-meter.tsx");
    const meterContent = fs.readFileSync(meterPath, "utf-8");
    expect(meterContent).not.toContain("text-danger");
    expect(meterContent).not.toContain("text-amber");
    expect(meterContent).not.toContain("text-cyan");
    expect(meterContent).not.toContain("text-purple");

    // 4. Check VerdictSelector
    const selectorPath = path.join(
      rootDir,
      "src/components/ui/verdict-selector.tsx"
    );
    const selectorContent = fs.readFileSync(selectorPath, "utf-8");
    expect(selectorContent).not.toContain("text-danger");
    expect(selectorContent).not.toContain("text-amber");
    expect(selectorContent).not.toContain("text-cyan");
    expect(selectorContent).not.toContain("text-purple");

    // 5. Check VerdictSharePostCard
    const shareCardPath = path.join(
      rootDir,
      "src/components/feed/verdict-share-post-card.tsx"
    );
    const shareCardContent = fs.readFileSync(shareCardPath, "utf-8");
    expect(shareCardContent).not.toContain("bg-amber");
    expect(shareCardContent).not.toContain("bg-cyan");
    expect(shareCardContent).not.toContain("bg-purple");

    // 6. Check VerdictExportTemplates
    const exportPath = path.join(
      rootDir,
      "src/components/share/verdict-export-templates.tsx"
    );
    const exportContent = fs.readFileSync(exportPath, "utf-8");
    expect(exportContent).not.toContain("bg-amber");
    expect(exportContent).not.toContain("bg-cyan");
    expect(exportContent).not.toContain("bg-purple");
  });

  it("computes WCAG AA contrast pairs from tokens.css and fails below 4.5:1", () => {
    const css = fs.readFileSync(tokensPath, "utf-8");

    // Helper functions for WCAG 2.1 relative luminance and contrast calculation
    function hexToRgb(hex: string): [number, number, number] {
      const clean = hex.replace("#", "").trim();
      const num = parseInt(clean, 16);
      return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    }

    function relativeLuminance([r, g, b]: [number, number, number]): number {
      const channel = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    }

    function contrastRatio(
      rgb1: [number, number, number],
      rgb2: [number, number, number]
    ): number {
      const l1 = relativeLuminance(rgb1);
      const l2 = relativeLuminance(rgb2);
      const lighter = Math.max(l1, l2);
      const darker = Math.min(l1, l2);
      return (lighter + 0.05) / (darker + 0.05);
    }

    function blend(
      fg: [number, number, number],
      bg: [number, number, number],
      alpha = 0.15
    ): [number, number, number] {
      return [
        Math.round(fg[0] * alpha + bg[0] * (1 - alpha)),
        Math.round(fg[1] * alpha + bg[1] * (1 - alpha)),
        Math.round(fg[2] * alpha + bg[2] * (1 - alpha)),
      ];
    }

    // Extract dark and light CSS blocks
    const rootMatch = css.match(/:root\s*\{([\s\S]*?)\}/);
    expect(rootMatch).not.toBeNull();
    const darkBlock = rootMatch![1];

    const lightMatch = css.match(/\.light[\s\S]*?\{([\s\S]*?)\}/);
    expect(lightMatch).not.toBeNull();
    const lightBlock = lightMatch![1];

    function extractToken(block: string, token: string): string {
      const match = block.match(new RegExp(`${token}:\\s*(#[0-9a-fA-F]{6})`));
      expect(match, `Token ${token} must be found in CSS block`).not.toBeNull();
      return match![1];
    }

    const tiers = [
      "skip",
      "not-for-me",
      "one-time",
      "solid",
      "masterpiece",
      "goated",
    ] as const;

    // Test Dark Theme
    const darkSurfaces = [
      extractToken(darkBlock, "--background"),
      extractToken(darkBlock, "--surface"),
      extractToken(darkBlock, "--surface-2"),
    ].map(hexToRgb);

    for (const tier of tiers) {
      const fillHex = extractToken(darkBlock, `--verdict-${tier}`);
      const textHex = extractToken(darkBlock, `--verdict-${tier}-text`);
      const fillRgb = hexToRgb(fillHex);
      const textRgb = hexToRgb(textHex);

      for (const surfaceRgb of darkSurfaces) {
        const badgeBgRgb = blend(fillRgb, surfaceRgb, 0.15);
        const ratio = contrastRatio(textRgb, badgeBgRgb);
        expect(
          ratio,
          `Dark theme tier "${tier}" text (${textHex}) on 15% tinted badge background must pass WCAG AA (>= 4.5:1), got ${ratio.toFixed(2)}:1`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }

    // Test Light Theme
    const lightSurfaces = [
      extractToken(lightBlock, "--background"),
      extractToken(lightBlock, "--surface"),
      extractToken(lightBlock, "--surface-2"),
    ].map(hexToRgb);

    for (const tier of tiers) {
      const fillHex = extractToken(lightBlock, `--verdict-${tier}`);
      const textHex = extractToken(lightBlock, `--verdict-${tier}-text`);
      const fillRgb = hexToRgb(fillHex);
      const textRgb = hexToRgb(textHex);

      for (const surfaceRgb of lightSurfaces) {
        const badgeBgRgb = blend(fillRgb, surfaceRgb, 0.15);
        const ratio = contrastRatio(textRgb, badgeBgRgb);
        expect(
          ratio,
          `Light theme tier "${tier}" text (${textHex}) on 15% tinted badge background must pass WCAG AA (>= 4.5:1), got ${ratio.toFixed(2)}:1`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
