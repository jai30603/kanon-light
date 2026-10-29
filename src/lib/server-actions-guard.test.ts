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

interface ActionViolation {
  file: string;
  line: number;
  name: string;
  reason: string;
}

describe("Server Actions Guard (Next.js invalid-use-server-value)", () => {
  it("enforces that all 'use server' files export async functions or types only", () => {
    const rootDir = path.resolve(process.cwd(), "src");
    const allFiles = getSourceFiles(rootDir);
    const useServerFiles = allFiles.filter((file) => {
      const content = fs.readFileSync(file, "utf8");
      return (
        content.includes('"use server"') || content.includes("'use server'")
      );
    });

    expect(useServerFiles.length).toBeGreaterThan(0);

    const violations: ActionViolation[] = [];

    for (const file of useServerFiles) {
      const content = fs.readFileSync(file, "utf8");
      const sourceFile = ts.createSourceFile(
        file,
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

        if (!isExported) return;

        const { line } = sourceFile.getLineAndCharacterOfPosition(
          node.getStart()
        );

        if (ts.isFunctionDeclaration(node)) {
          const fnModifiers = ts.canHaveModifiers(node)
            ? ts.getModifiers(node)
            : undefined;
          const isAsync = Boolean(
            fnModifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword)
          );
          if (!isAsync) {
            violations.push({
              file: path.relative(process.cwd(), file),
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
                initModifiers?.some(
                  (m) => m.kind === ts.SyntaxKind.AsyncKeyword
                )
              );
            }
            if (!isAsyncFn) {
              violations.push({
                file: path.relative(process.cwd(), file),
                line: line + 1,
                name: decl.name.getText(sourceFile),
                reason:
                  "Non-async variable/object exported from 'use server' file",
              });
            }
          }
        } else if (ts.isClassDeclaration(node)) {
          violations.push({
            file: path.relative(process.cwd(), file),
            line: line + 1,
            name: node.name ? node.name.text : "anonymous class",
            reason: "Class exported from 'use server' file",
          });
        } else if (ts.isExportAssignment(node)) {
          violations.push({
            file: path.relative(process.cwd(), file),
            line: line + 1,
            name: "default export",
            reason: "Default export from 'use server' file",
          });
        } else if (ts.isExportDeclaration(node)) {
          if (!node.isTypeOnly) {
            violations.push({
              file: path.relative(process.cwd(), file),
              line: line + 1,
              name: node.getText(sourceFile),
              reason: "Non-type export declaration in 'use server' file",
            });
          }
        } else {
          violations.push({
            file: path.relative(process.cwd(), file),
            line: line + 1,
            name: node.getText(sourceFile).slice(0, 30),
            reason: "Unsupported export in 'use server' file",
          });
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
