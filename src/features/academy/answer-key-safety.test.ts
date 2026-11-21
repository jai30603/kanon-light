import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

function getSourceFiles(dir: string): string[] {
  let results: string[] = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(getSourceFiles(fullPath));
    } else if (/\.(ts|tsx|js|jsx)$/.test(file)) {
      results.push(fullPath);
    }
  }
  return results;
}

const ALLOWED_FILES = new Set([
  "src/db/schema/academy.ts",
  "src/features/academy/actions.ts",
  "src/features/academy/queries.ts",
]);

describe("Answer Key Safety Guard", () => {
  it("academy_question_keys is only referenced by explicit allowlist (admin actions/queries, submit grading)", () => {
    const allFiles = getSourceFiles(path.resolve(process.cwd(), "src"));
    const nonTestFiles = allFiles.filter(
      (f) => !f.endsWith(".test.ts") && !f.endsWith(".test.tsx")
    );

    const violations: { file: string; line: number; match: string }[] = [];

    for (const file of nonTestFiles) {
      const rel = path.relative(process.cwd(), file).replace(/\\/g, "/");
      if (ALLOWED_FILES.has(rel)) {
        continue;
      }

      const content = fs.readFileSync(file, "utf8");
      const lines = content.split("\n");

      lines.forEach((lineText, idx) => {
        if (
          lineText.includes("academyQuestionKeys") ||
          lineText.includes("academy_question_keys")
        ) {
          violations.push({
            file: rel,
            line: idx + 1,
            match: lineText.trim(),
          });
        }
      });
    }

    expect(
      violations,
      `Found unauthorized references to academy_question_keys outside allowed files:\n${JSON.stringify(
        violations,
        null,
        2
      )}`
    ).toEqual([]);
  });
});
