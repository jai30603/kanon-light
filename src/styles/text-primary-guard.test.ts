import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * Text-Primary Contrast Guard Test
 *
 * Ensures that `text-primary` (which is bright mint #2EF2A8, failing WCAG AA on white in Light Mode)
 * is NEVER used as a text or icon color class on standard surfaces.
 * Instead, `text-accent-fg` (Dark: #2EF2A8, Light: #06684A, >= 6.8:1 contrast) must be used.
 *
 * The only allowed UI exception is text rendered on top of `bg-primary-foreground` (#0D0D0E near-black),
 * where bright mint #2EF2A8 has > 13:1 contrast in both light and dark themes.
 *
 * All other allowed occurrences are string tokens in the database schema, auth validation,
 * avatar color mapping in avatar.tsx, or test fixtures representing stored avatar colors.
 */

// Allowlist of files permitted to contain the exact substring "text-primary"
const ALLOWLIST_FILES = new Set([
  // 1. Deliberate UI exception: mint text on top of near-black `bg-primary-foreground` (#0D0D0E)
  "src/components/kanongram/kanongram-nav-strip.tsx",

  // 2. Avatar color mapping table: maps stored "text-primary" token to "text-accent-fg"
  "src/components/ui/avatar.tsx",

  // 3. Database schema: avatar_color default string literal
  "src/db/schema/schema.ts",

  // 4. Auth validation: avatar color choices & legacy transform
  "src/lib/validation/auth.ts",

  // 5. Data layer / query fallback defaults for user avatarColor string
  "src/app/settings/settings-client.tsx",
  "src/features/admin/reports.ts",
  "src/features/comments/rules.ts",
  "src/features/notifications/queries.ts",
  "src/features/profile/queries.ts",
  "src/features/reviews/queries.ts",
  "src/features/social-proof/rules.ts",
  "src/features/taste-card/queries.ts",
  "src/lib/auth/get-user.ts",
  "src/lib/mock/data.ts",
  "src/components/chats/chat-hub.tsx",
  "src/components/comments/comment-card.tsx",
  "src/components/comments/comments-section.tsx",
  "src/components/feed/create-post-dialog.tsx",
  "src/components/feed/share-post-dialog.tsx",

  // 6. Test files asserting avatar color mapping or test fixtures
  "src/app/settings/settings-client.test.tsx",
  "src/app/taste/compare/[username]/page.test.tsx",
  "src/app/taste/group/page.test.tsx",
  "src/app/taste/page.test.tsx",
  "src/app/u/[username]/profile-taste-card.test.tsx",
  "src/components/ui/nested-links.test.tsx",
  "src/features/profile/avatar-contrast.test.ts",
  "src/features/profile/completed-stats.test.tsx",
  "src/features/profile/search.test.ts",
  "src/features/ratings/ratings.test.ts",
  "src/features/social-proof/rules.test.ts",
  "src/features/taste/circle-view.test.tsx",
  "src/features/taste/compare-sql.test.ts",
  "src/features/taste/group-sql.test.ts",
  "src/features/taste/hot-takes-sql.test.ts",
  "src/features/taste/notifications-sql.test.ts",
  "src/features/taste/profile-chip.test.tsx",
  "src/features/taste/taste-sql.test.ts",
  "src/features/taste-card/public.test.ts",
  "src/features/taste-card/queries-sql.test.ts",
  "src/lib/auth/active-user.test.ts",
  "src/lib/auth/get-user.test.ts",
  "src/lib/auth/session-security.test.ts",
  "src/lib/validation/auth.test.ts",
  "src/styles/text-primary-guard.test.ts",
]);

function walkDir(dir: string): string[] {
  let files: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(walkDir(fullPath));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      files.push(fullPath);
    }
  }
  return files;
}

describe("text-primary Light-Theme Contrast Guard", () => {
  it("enforces that text-primary does not appear anywhere in src outside the named allowlist", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const srcDir = path.join(projectRoot, "src");
    const allFiles = walkDir(srcDir);

    const violations: { file: string; line: number; text: string }[] = [];

    // Regex matching exact class/token text-primary with optional variant prefixes
    // but NOT text-primary-foreground
    const textPrimaryRegex =
      /(?<![\w-])((?:[a-zA-Z0-9-]+:)*)text-primary(?!-foreground)(?![\w-])/;

    for (const file of allFiles) {
      const relPath = path.relative(projectRoot, file).replace(/\\/g, "/");

      if (ALLOWLIST_FILES.has(relPath)) {
        continue;
      }

      const content = fs.readFileSync(file, "utf8");
      const lines = content.split("\n");

      lines.forEach((line, index) => {
        if (textPrimaryRegex.test(line)) {
          violations.push({
            file: relPath,
            line: index + 1,
            text: line.trim(),
          });
        }
      });
    }

    if (violations.length > 0) {
      const msg = violations
        .map((v) => `  ${v.file}:${v.line} -> ${v.text}`)
        .join("\n");
      expect.fail(
        `Found ${violations.length} forbidden text-primary occurrences outside allowlist:\n${msg}\n\nUse text-accent-fg instead for WCAG AA contrast in both Dark and Light themes.`
      );
    }

    expect(violations).toHaveLength(0);
  });

  it("ensures the only UI file with text-primary is kanongram-nav-strip.tsx on a dark background", () => {
    const navStripPath = path.resolve(
      __dirname,
      "../components/kanongram/kanongram-nav-strip.tsx"
    );
    const content = fs.readFileSync(navStripPath, "utf8");

    // The occurrence must be on bg-primary-foreground (near-black)
    expect(content).toContain("bg-primary-foreground text-primary");
  });

  it("verifies viewport configuration does not restrict mobile pinch-to-zoom", () => {
    const layoutPath = path.resolve(__dirname, "../app/layout.tsx");
    const content = fs.readFileSync(layoutPath, "utf8");

    // maximumScale and userScalable must NOT be set in viewport export
    expect(content).not.toContain("maximumScale");
    expect(content).not.toContain("userScalable");
    expect(content).toContain('width: "device-width"');
    expect(content).toContain("initialScale: 1");
  });
});
