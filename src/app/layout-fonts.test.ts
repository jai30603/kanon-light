import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";

// The @theme font tokens (--font-sans, --font-heading, --font-display) are
// emitted at :root, so the next/font variables they reference must be set on
// <html>. If they sit on <body>, the root value is invalid and every element
// (portals and dialogs included) falls back to the system font.

const layoutSource = fs.readFileSync(
  path.join(process.cwd(), "src/app/layout.tsx"),
  "utf8"
);
const globalsSource = fs.readFileSync(
  path.join(process.cwd(), "src/app/globals.css"),
  "utf8"
);

function openingTags(source: string, tag: string): string[] {
  return source.match(new RegExp(`<${tag}\\b[^>]*>`, "g")) ?? [];
}

function themeBlock(css: string): string {
  const match = css.match(/@theme\s*\{([\s\S]*?)\n\}/);
  if (!match) throw new Error("No @theme block in globals.css");
  return match[1];
}

function nextFontVariable(source: string, fontName: string): string {
  const match = source.match(
    new RegExp(`${fontName}\\(\\{[\\s\\S]*?variable:\\s*"(--[a-z-]+)"`)
  );
  if (!match) throw new Error(`No variable for ${fontName} in layout.tsx`);
  return match[1];
}

describe("root layout fonts", () => {
  it("puts the next/font variable classes on every <html> element", () => {
    const htmlTags = openingTags(layoutSource, "html");
    expect(htmlTags.length).toBeGreaterThan(0);
    for (const tag of htmlTags) {
      expect(tag).toContain("${inter.variable}");
      expect(tag).toContain("${sora.variable}");
    }
  });

  it("does not put the next/font variable classes on <body>", () => {
    const bodyTags = openingTags(layoutSource, "body");
    expect(bodyTags.length).toBeGreaterThan(0);
    for (const tag of bodyTags) {
      expect(tag).not.toContain(".variable");
    }
  });

  it("theme font tokens reference the next/font variables and never themselves", () => {
    const interVar = nextFontVariable(layoutSource, "Inter");
    const soraVar = nextFontVariable(layoutSource, "Sora");
    const theme = themeBlock(globalsSource);

    const decl = (name: string) => {
      const match = theme.match(new RegExp(`${name}:\\s*([^;]+);`));
      if (!match) throw new Error(`${name} missing from @theme`);
      return match[1];
    };

    expect(decl("--font-sans")).toContain(`var(${interVar})`);
    expect(decl("--font-heading")).toContain(`var(${soraVar})`);
    expect(decl("--font-display")).toContain(`var(${soraVar})`);

    for (const token of [
      "--font-sans",
      "--font-heading",
      "--font-display",
      "--font-mono",
    ]) {
      expect(decl(token)).not.toContain(`var(${token})`);
      // A next/font variable must not share a name with a theme token, or the
      // theme declaration at :root would reference itself.
      expect([interVar, soraVar]).not.toContain(token);
    }
  });
});
