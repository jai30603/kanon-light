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

export interface ServerActionInfo {
  file: string;
  line: number;
  name: string;
  firstAuthCall: "requireActiveUser" | "requireAdmin" | "getUser" | "none";
}

export function findFirstAuthCall(
  fnNode: ts.Node
): "requireActiveUser" | "requireAdmin" | "getUser" | "none" {
  const calls: {
    pos: number;
    type: "requireActiveUser" | "requireAdmin" | "getUser";
  }[] = [];

  function visit(node: ts.Node) {
    if (ts.isCallExpression(node)) {
      let callName: string | null = null;
      if (ts.isIdentifier(node.expression)) {
        callName = node.expression.text;
      } else if (ts.isPropertyAccessExpression(node.expression)) {
        callName = node.expression.name.text;
      }

      if (callName === "requireActiveUser") {
        calls.push({ pos: node.getStart(), type: "requireActiveUser" });
      } else if (callName === "requireAdmin") {
        calls.push({ pos: node.getStart(), type: "requireAdmin" });
      } else if (callName === "getCurrentUser" || callName === "getUser") {
        calls.push({ pos: node.getStart(), type: "getUser" });
      }
    }
    ts.forEachChild(node, visit);
  }

  ts.forEachChild(fnNode, visit);

  if (calls.length === 0) return "none";
  calls.sort((a, b) => a.pos - b.pos);
  return calls[0].type;
}

export function scanExportedServerActions(
  content: string,
  filePath: string
): ServerActionInfo[] {
  const actions: ServerActionInfo[] = [];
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
    if (!isExported) return;

    if (ts.isFunctionDeclaration(node) && node.name) {
      const isAsync = Boolean(
        modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword)
      );
      if (isAsync) {
        const { line } = sourceFile.getLineAndCharacterOfPosition(
          node.getStart()
        );
        const firstAuthCall = findFirstAuthCall(node);
        actions.push({
          file: filePath,
          line: line + 1,
          name: node.name.text,
          firstAuthCall,
        });
      }
    } else if (ts.isVariableStatement(node)) {
      for (const decl of node.declarationList.declarations) {
        if (
          decl.initializer &&
          (ts.isArrowFunction(decl.initializer) ||
            ts.isFunctionExpression(decl.initializer))
        ) {
          const initModifiers = ts.canHaveModifiers(decl.initializer)
            ? ts.getModifiers(decl.initializer)
            : undefined;
          const isAsync = Boolean(
            initModifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword)
          );
          if (isAsync && ts.isIdentifier(decl.name)) {
            const { line } = sourceFile.getLineAndCharacterOfPosition(
              decl.getStart()
            );
            const firstAuthCall = findFirstAuthCall(decl.initializer);
            actions.push({
              file: filePath,
              line: line + 1,
              name: decl.name.text,
              firstAuthCall,
            });
          }
        }
      }
    }
  });

  return actions;
}

export const PUBLIC_ACTIONS: Record<string, string> = {
  "src/features/auth/actions.ts:checkUsernameAvailabilityAction":
    "Public rate-limited username availability check with Zod validation",
  "src/features/auth/actions.ts:signupAction":
    "Public user registration with Zod schema, rate limiting, and safe next parameter",
  "src/features/auth/actions.ts:loginAction":
    "Public password authentication with rate limiting and sanitized redirect URL",
  "src/features/auth/actions.ts:logoutAction":
    "Public session signout redirecting to /login",
  "src/features/auth/actions.ts:forgotPasswordAction":
    "Public password reset dispatch with rate limiting and enumeration-safe response",
  "src/features/auth/actions.ts:resetPasswordAction":
    "Public password update using recovery session",
  "src/features/catalog/actions.ts:loadMoreTrailersAction":
    "Public trailer pagination with Zod validation, rights-gating, and unpublished filtering",
  "src/features/collections/actions.ts:loadCollectionsDirectoryAction":
    "Public collections directory with server-resolved viewerId and rights/privacy filtering",
  "src/features/comments/actions.ts:loadCommentsAction":
    "Public comments reader with server-resolved viewerId, visibility and block masking",
  "src/features/comments/actions.ts:loadRepliesAction":
    "Public comment replies reader with server-resolved viewerId and block masking",
  "src/features/comments/actions.ts:loadCommentContextAction":
    "Public thread context reader with server-resolved viewerId and target visibility check",
  "src/features/feed/actions.ts:loadMoreFeedAction":
    "Public feed pagination applying guest preview limits when unauthenticated via getUser",
  "src/features/news/actions.ts:loadMoreNewsAction":
    "Public news articles reader with Zod pagination and approved-only status filtering",
};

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

export function generateRawActionAuditTable(): string {
  const rootDir = path.resolve(process.cwd(), "src");
  const allFiles = getSourceFiles(rootDir);
  const useServerFiles = allFiles
    .filter((file) => {
      if (file.endsWith(".test.ts") || file.endsWith(".test.tsx")) return false;
      const content = fs.readFileSync(file, "utf8");
      return (
        content.includes('"use server"') || content.includes("'use server'")
      );
    })
    .sort();

  const rows: string[] = [];
  rows.push("| File | Line | Exported Action | First Auth Call |");
  rows.push("| :--- | :--- | :--- | :--- |");

  for (const file of useServerFiles) {
    const content = fs.readFileSync(file, "utf8");
    const relativePath = path.relative(process.cwd(), file).replace(/\\/g, "/");
    const actions = scanExportedServerActions(content, relativePath);
    for (const a of actions) {
      rows.push(
        `| \`${a.file}\` | ${a.line} | \`${a.name}\` | \`${a.firstAuthCall}\` |`
      );
    }
  }

  return rows.join("\n");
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

  describe("Server Actions Auth Guard", () => {
    it("every exported server action authenticates or is explicitly public", () => {
      const rootDir = path.resolve(process.cwd(), "src");
      const allFiles = getSourceFiles(rootDir);
      const useServerFiles = allFiles.filter((file) => {
        if (file.endsWith(".test.ts") || file.endsWith(".test.tsx"))
          return false;
        const content = fs.readFileSync(file, "utf8");
        return (
          content.includes('"use server"') || content.includes("'use server'")
        );
      });

      expect(useServerFiles.length).toBeGreaterThan(0);

      const allActions: ServerActionInfo[] = [];
      const unauthenticatedActions: Array<
        ServerActionInfo & { reason: string }
      > = [];

      for (const file of useServerFiles) {
        const content = fs.readFileSync(file, "utf8");
        const relativePath = path
          .relative(process.cwd(), file)
          .replace(/\\/g, "/");
        const actions = scanExportedServerActions(content, relativePath);
        allActions.push(...actions);

        for (const action of actions) {
          const actionKey = `${action.file}:${action.name}`;
          const isAuthed =
            action.firstAuthCall === "requireActiveUser" ||
            action.firstAuthCall === "requireAdmin";
          const isPublic = actionKey in PUBLIC_ACTIONS;

          if (!isAuthed && !isPublic) {
            unauthenticatedActions.push({
              ...action,
              reason: `Action has firstAuthCall="${action.firstAuthCall}" and is not listed in PUBLIC_ACTIONS allowlist`,
            });
          }
        }
      }

      expect(unauthenticatedActions).toEqual([]);
    });

    it("prints the raw action audit table", () => {
      const table = generateRawActionAuditTable();
      expect(table).toContain(
        "| File | Line | Exported Action | First Auth Call |"
      );
      console.log(
        "\nRAW_AUDIT_TABLE_START\n" + table + "\nRAW_AUDIT_TABLE_END\n"
      );
    });

    it("fails when an exported action has no auth call and is not allowlisted", () => {
      const code = `
        "use server";
        export async function myUnprotectedAction(input: string) {
          return { data: input };
        }
      `;
      const actions = scanExportedServerActions(
        code,
        "src/features/example/actions.ts"
      );
      expect(actions).toHaveLength(1);
      expect(actions[0].firstAuthCall).toBe("none");

      const action = actions[0];
      const actionKey = `${action.file}:${action.name}`;
      const isAuthed =
        action.firstAuthCall === "requireActiveUser" ||
        action.firstAuthCall === "requireAdmin";
      const isPublic = actionKey in PUBLIC_ACTIONS;

      expect(isAuthed).toBe(false);
      expect(isPublic).toBe(false);
    });
  });
});
