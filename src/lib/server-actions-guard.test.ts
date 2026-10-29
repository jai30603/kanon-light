import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import ts from "typescript";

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

export interface ActionViolation {
  file: string;
  line: number;
  name: string;
  reason: string;
}

/**
 * Pure AST inspector checking that a 'use server' file only exports async functions or types.
 */
export function findServerActionViolations(
  content: string,
  filePath = "virtual.ts"
): ActionViolation[] {
  const violations: ActionViolation[] = [];
  const sourceFile = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true
  );

  ts.forEachChild(sourceFile, (node) => {
    const modifiers = ts.canHaveModifiers(node)
      ? ts.getModifiers(node)
      : undefined;
    const isExported = Boolean(
      modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    );

    if (ts.isExportAssignment(node)) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(
        node.getStart()
      );
      violations.push({
        file: filePath,
        line: line + 1,
        name: "default export",
        reason: "Default export from 'use server' file",
      });
      return;
    }

    const hasDefault = Boolean(
      modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)
    );
    if (hasDefault) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(
        node.getStart()
      );
      violations.push({
        file: filePath,
        line: line + 1,
        name: "default export",
        reason: "Default export from 'use server' file",
      });
      return;
    }

    if (ts.isExportDeclaration(node)) {
      if (!node.isTypeOnly) {
        const { line } = sourceFile.getLineAndCharacterOfPosition(
          node.getStart()
        );
        violations.push({
          file: filePath,
          line: line + 1,
          name: node.getText(sourceFile),
          reason: "Non-type export declaration in 'use server' file",
        });
      }
      return;
    }

    if (!isExported) return;

    const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart());

    if (ts.isFunctionDeclaration(node)) {
      const fnModifiers = ts.canHaveModifiers(node)
        ? ts.getModifiers(node)
        : undefined;
      const isAsync = Boolean(
        fnModifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword)
      );
      if (!isAsync) {
        violations.push({
          file: filePath,
          line: line + 1,
          name: node.name ? node.name.text : "anonymous function",
          reason: "Sync function exported from 'use server' file",
        });
      }
    } else if (
      ts.isInterfaceDeclaration(node) ||
      ts.isTypeAliasDeclaration(node)
    ) {
      // Type-only exports are stripped at compile-time and valid
    } else if (ts.isVariableStatement(node)) {
      for (const decl of node.declarationList.declarations) {
        let isAsyncFn = false;
        if (
          decl.initializer &&
          (ts.isArrowFunction(decl.initializer) ||
            ts.isFunctionExpression(decl.initializer))
        ) {
          const initModifiers = ts.canHaveModifiers(decl.initializer)
            ? ts.getModifiers(decl.initializer)
            : undefined;
          isAsyncFn = Boolean(
            initModifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword)
          );
        }
        if (!isAsyncFn) {
          violations.push({
            file: filePath,
            line: line + 1,
            name: decl.name.getText(sourceFile),
            reason: "Non-async variable/object exported from 'use server' file",
          });
        }
      }
    } else if (ts.isClassDeclaration(node)) {
      violations.push({
        file: filePath,
        line: line + 1,
        name: node.name ? node.name.text : "anonymous class",
        reason: "Class exported from 'use server' file",
      });
    } else {
      violations.push({
        file: filePath,
        line: line + 1,
        name: node.getText(sourceFile).slice(0, 30),
        reason: "Unsupported export in 'use server' file",
      });
    }
  });

  return violations;
}

describe("Server Actions Guard (Next.js invalid-use-server-value)", () => {
  it("enforces that all codebase 'use server' files export async functions or types only", () => {
    const rootDir = path.resolve(process.cwd(), "src");
    const allFiles = getSourceFiles(rootDir);
    const useServerFiles = allFiles.filter((file) => {
      // Skip test files themselves
      if (file.endsWith(".test.ts") || file.endsWith(".test.tsx")) return false;
      const content = fs.readFileSync(file, "utf8");
      return (
        content.includes('"use server"') || content.includes("'use server'")
      );
    });

    expect(useServerFiles.length).toBeGreaterThan(0);

    const violations: ActionViolation[] = [];

    for (const file of useServerFiles) {
      const content = fs.readFileSync(file, "utf8");
      const relativePath = path.relative(process.cwd(), file);
      const fileViolations = findServerActionViolations(content, relativePath);
      violations.push(...fileViolations);
    }

    expect(violations).toEqual([]);
  });

  describe("Server Actions Guard: Negative Pattern Proofs", () => {
    it("fails on export default", () => {
      const fnCode = `
        "use server";
        export default async function myDefault() {}
      `;
      const fnViolations = findServerActionViolations(fnCode);
      expect(fnViolations.length).toBeGreaterThan(0);
      expect(fnViolations[0].reason).toBe(
        "Default export from 'use server' file"
      );

      const exprCode = `
        "use server";
        const val = 42;
        export default val;
      `;
      const exprViolations = findServerActionViolations(exprCode);
      expect(exprViolations.length).toBeGreaterThan(0);
      expect(exprViolations[0].reason).toBe(
        "Default export from 'use server' file"
      );
    });

    it("fails on export { x } from re-exports", () => {
      const code = `
        "use server";
        export { helper } from "./other";
      `;
      const violations = findServerActionViolations(code);
      expect(violations.length).toBeGreaterThan(0);
      expect(violations[0].reason).toBe(
        "Non-type export declaration in 'use server' file"
      );
    });

    it("fails on export * from re-exports", () => {
      const code = `
        "use server";
        export * from "./other";
      `;
      const violations = findServerActionViolations(code);
      expect(violations.length).toBeGreaterThan(0);
      expect(violations[0].reason).toBe(
        "Non-type export declaration in 'use server' file"
      );
    });

    it("fails on export const/let variables and objects", () => {
      const code = `
        "use server";
        export const mySchema = { parse: () => {} };
        export let counter = 0;
      `;
      const violations = findServerActionViolations(code);
      expect(violations.length).toBe(2);
      expect(violations[0].reason).toBe(
        "Non-async variable/object exported from 'use server' file"
      );
      expect(violations[1].reason).toBe(
        "Non-async variable/object exported from 'use server' file"
      );
    });

    it("fails on export class", () => {
      const code = `
        "use server";
        export class UserService {}
      `;
      const violations = findServerActionViolations(code);
      expect(violations.length).toBe(1);
      expect(violations[0].reason).toBe(
        "Class exported from 'use server' file"
      );
    });

    it("fails on exported non-async functions", () => {
      const code = `
        "use server";
        export function syncHelper() {
          return 42;
        }
      `;
      const violations = findServerActionViolations(code);
      expect(violations.length).toBe(1);
      expect(violations[0].reason).toBe(
        "Sync function exported from 'use server' file"
      );
    });

    it("allows valid async functions and compile-time types/interfaces", () => {
      const code = `
        "use server";
        export interface MyPayload { id: string; }
        export type MyId = string;
        export async function myAction(id: MyId): Promise<MyPayload> {
          return { id };
        }
        export const myArrowAction = async (id: string) => {
          return { id };
        };
      `;
      const violations = findServerActionViolations(code);
      expect(violations).toEqual([]);
    });
  });
});
