import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("Verdict System Strict Isolation", () => {
  const rootDir = process.cwd();
  const tokensPath = path.join(rootDir, "src/styles/tokens.css");

  it("asserts the four verdict hexes are exactly #C54646, #C87A1E, #2A8C9E, #7B5EC0 in both dark and light blocks", () => {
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
      "--verdict-skip": "#c54646",
      "--verdict-decent": "#c87a1e",
      "--verdict-recommended": "#2a8c9e",
      "--verdict-masterpiece": "#7b5ec0",
    };

    // Assert Dark Mode verdict colors
    for (const [token, hex] of Object.entries(expectedHexes)) {
      const regex = new RegExp(`${token}:\\s*(${hex});`, "i");
      expect(
        regex.test(rootBlock),
        `Dark mode :root must have ${token}: ${hex};`
      ).toBe(true);
    }

    // Assert Light Mode verdict colors
    for (const [token, hex] of Object.entries(expectedHexes)) {
      const regex = new RegExp(`${token}:\\s*(${hex});`, "i");
      expect(
        regex.test(lightBlock),
        `Light mode .light must have ${token}: ${hex};`
      ).toBe(true);
    }
  });

  it("ensures verdict configuration and components only read dedicated verdict tokens and never generic status tokens", () => {
    // 1. Check verdict-config.ts
    const configPath = path.join(rootDir, "src/lib/verdict-config.ts");
    const configContent = fs.readFileSync(configPath, "utf-8");

    expect(configContent).toContain("var(--verdict-skip)");
    expect(configContent).toContain("var(--verdict-decent)");
    expect(configContent).toContain("var(--verdict-recommended)");
    expect(configContent).toContain("var(--verdict-masterpiece)");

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

    expect(verdictBadgeSection).toContain("bg-verdict-skip");
    expect(verdictBadgeSection).toContain("bg-verdict-decent");
    expect(verdictBadgeSection).toContain("bg-verdict-recommended");
    expect(verdictBadgeSection).toContain("bg-verdict-masterpiece");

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
});
