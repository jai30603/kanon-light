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
  guardVerification?: {
    isAssigned: boolean;
    varName?: string;
    hasOkCheck: boolean;
    hasSideEffectsBeforeCheck: boolean;
    error?: string;
  };
}

export function verifyGuardCheck(fnNode: ts.Node): {
  isAssigned: boolean;
  varName?: string;
  hasOkCheck: boolean;
  hasSideEffectsBeforeCheck: boolean;
  error?: string;
} {
  let authCall: ts.CallExpression | null = null;
  function findAuth(node: ts.Node) {
    if (authCall) return;
    if (ts.isCallExpression(node)) {
      let name: string | null = null;
      if (ts.isIdentifier(node.expression)) {
        name = node.expression.text;
      } else if (ts.isPropertyAccessExpression(node.expression)) {
        name = node.expression.name.text;
      }
      if (name === "requireActiveUser" || name === "requireAdmin") {
        authCall = node;
        return;
      }
    }
    ts.forEachChild(node, findAuth);
  }
  findAuth(fnNode);

  if (!authCall) {
    return {
      isAssigned: true,
      hasOkCheck: true,
      hasSideEffectsBeforeCheck: false,
    };
  }

  let curr: ts.Node = authCall;
  let varDecl: ts.VariableDeclaration | null = null;
  while (curr.parent) {
    if (ts.isVariableDeclaration(curr.parent)) {
      varDecl = curr.parent;
      break;
    }
    if (ts.isStatement(curr.parent) && !ts.isVariableStatement(curr.parent)) {
      break;
    }
    curr = curr.parent;
  }

  if (!varDecl || !ts.isIdentifier(varDecl.name)) {
    return {
      isAssigned: false,
      hasOkCheck: false,
      hasSideEffectsBeforeCheck: false,
      error:
        "Call to requireActiveUser/requireAdmin is not assigned to a variable",
    };
  }

  const varName = varDecl.name.text;

  let varStatement: ts.VariableStatement | null = null;
  let block: ts.Block | null = null;
  curr = varDecl;
  while (curr.parent) {
    if (ts.isVariableStatement(curr.parent)) {
      varStatement = curr.parent;
      if (ts.isBlock(varStatement.parent)) {
        block = varStatement.parent;
      }
      break;
    }
    curr = curr.parent;
  }

  if (!varStatement || !block) {
    return {
      isAssigned: true,
      varName,
      hasOkCheck: false,
      hasSideEffectsBeforeCheck: false,
      error: `Could not find containing statement block for variable "${varName}"`,
    };
  }

  const declIndex = block.statements.indexOf(varStatement);
  let hasOkCheck = false;
  let hasSideEffectsBeforeCheck = false;

  function hasDbAccessOrSideEffects(node: ts.Node): boolean {
    let sideEffect = false;
    function checkNode(n: ts.Node) {
      if (sideEffect) return;
      if (ts.isCallExpression(n)) {
        if (ts.isPropertyAccessExpression(n.expression)) {
          if (
            ts.isIdentifier(n.expression.expression) &&
            n.expression.expression.text === "db"
          ) {
            sideEffect = true;
            return;
          }
        }
      }
      ts.forEachChild(n, checkNode);
    }
    checkNode(node);
    return sideEffect;
  }

  function conditionChecksOk(expr: ts.Expression, name: string): boolean {
    let found = false;
    function walk(n: ts.Node) {
      if (found) return;
      if (
        ts.isPropertyAccessExpression(n) &&
        ts.isIdentifier(n.expression) &&
        n.expression.text === name &&
        n.name.text === "ok"
      ) {
        found = true;
        return;
      }
      ts.forEachChild(n, walk);
    }
    walk(expr);
    return found;
  }

  for (let i = declIndex + 1; i < block.statements.length; i++) {
    const stmt = block.statements[i];

    if (ts.isIfStatement(stmt)) {
      if (conditionChecksOk(stmt.expression, varName)) {
        hasOkCheck = true;
        break;
      }
    }

    if (hasDbAccessOrSideEffects(stmt)) {
      hasSideEffectsBeforeCheck = true;
      break;
    }
  }

  if (hasSideEffectsBeforeCheck) {
    return {
      isAssigned: true,
      varName,
      hasOkCheck: false,
      hasSideEffectsBeforeCheck: true,
      error: `Database access or side effects detected before checking ${varName}.ok`,
    };
  }

  if (!hasOkCheck) {
    return {
      isAssigned: true,
      varName,
      hasOkCheck: false,
      hasSideEffectsBeforeCheck: false,
      error: `Variable "${varName}" is never checked for .ok in an if statement`,
    };
  }

  return {
    isAssigned: true,
    varName,
    hasOkCheck: true,
    hasSideEffectsBeforeCheck: false,
  };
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
        const guardVerification =
          firstAuthCall === "requireActiveUser" ||
          firstAuthCall === "requireAdmin"
            ? verifyGuardCheck(node)
            : undefined;
        actions.push({
          file: filePath,
          line: line + 1,
          name: node.name.text,
          firstAuthCall,
          guardVerification,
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
            const guardVerification =
              firstAuthCall === "requireActiveUser" ||
              firstAuthCall === "requireAdmin"
                ? verifyGuardCheck(decl.initializer)
                : undefined;
            actions.push({
              file: filePath,
              line: line + 1,
              name: decl.name.text,
              firstAuthCall,
              guardVerification,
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

export const CLIENT_ACTION_GATING_ALLOWLIST: Record<string, string> = {
  // Admin-only surfaces: server-side protected by requireAdmin middleware and route redirects
  "src/app/admin/academy-setting.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/academy/academy-client.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/badges-setting.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/catalog/catalog-client.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/catalog/publish-all-card.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/platform-features-setting.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/safety/word-filter-editor.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/safety/appeals-client.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/components/safety/appeal-form.tsx":
    "Rendered only on /suspended for a signed-in suspended member; submitAppealAction re-checks the session",
  "src/components/tiers/tier-admin-delete.tsx":
    "Rendered only for admins; deleteTierListAction re-checks isAdmin",
  "src/components/vibe/vibe-card.tsx":
    "Remove button renders only for admins; adminRemoveVibeAction re-checks isAdmin",
  "src/app/admin/collections-directory-feature-switch.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/comments-feature-switch.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/content/content-client.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/feed-ordering-settings.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/guest-feed-preview-setting.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/news/news-client.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/permalink-pages-setting.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/reports/reports-client.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/seo-indexing-setting.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/social-proof-feature-switch.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/taste-card-setting.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/taste-circle-setting.tsx":
    "Admin surface protected by requireAdmin route layout",
  "src/app/admin/users/users-client.tsx":
    "Admin surface protected by requireAdmin route layout",

  // Authenticated-only route pages: redirect unauthenticated guests to /login
  "src/app/academy/[slug]/exam-detail-client.tsx":
    "Protected route (/academy) redirects guests to /login",
  "src/app/academy/attempt/[id]/attempt-client.tsx":
    "Protected route (/academy) redirects guests to /login",
  "src/app/badges/badges-client.tsx":
    "Protected route (/badges) redirects guests to /login",
  "src/app/library/library-client.tsx":
    "Protected route (/library) redirects guests to /login",
  "src/app/settings/settings-client.tsx":
    "Protected route (/settings) redirects guests to /login",

  // Chats subsystem: unreachable for guests (server-side redirected from /kanongram?tab=chats)
  "src/components/chats/chat-hub.tsx":
    "Mounted only on /kanongram?tab=chats which redirects guests to community",
  "src/components/chats/new-chat-dialog.tsx":
    "Mounted exclusively inside ChatHub for authenticated conversations",

  // Contexts: guarded by user session checks
  "src/features/notifications/notifications-context.tsx":
    "Short-circuits all notification queries with if (!currentUser) return",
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
          } else if (isAuthed && !action.guardVerification?.hasOkCheck) {
            unauthenticatedActions.push({
              ...action,
              reason:
                action.guardVerification?.error ||
                "Auth guard result was not assigned to a variable or .ok was not checked before side effects",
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
      if (process.env.AUDIT_TABLE === "1") {
        console.log(
          "\nRAW_AUDIT_TABLE_START\n" + table + "\nRAW_AUDIT_TABLE_END\n"
        );
      }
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

    it("fails when requireActiveUser/requireAdmin call is unassigned (ignored result)", () => {
      const code = `
        "use server";
        export async function unassignedAction() {
          await requireActiveUser();
          return { done: true };
        }
      `;
      const actions = scanExportedServerActions(
        code,
        "src/features/example/actions.ts"
      );
      expect(actions).toHaveLength(1);
      expect(actions[0].firstAuthCall).toBe("requireActiveUser");
      expect(actions[0].guardVerification?.isAssigned).toBe(false);
      expect(actions[0].guardVerification?.hasOkCheck).toBe(false);
      expect(actions[0].guardVerification?.error).toContain(
        "not assigned to a variable"
      );
    });

    it("fails when guard variable is assigned but .ok is never checked", () => {
      const code = `
        "use server";
        export async function uncheckedAction() {
          const guard = await requireActiveUser();
          return { done: true };
        }
      `;
      const actions = scanExportedServerActions(
        code,
        "src/features/example/actions.ts"
      );
      expect(actions).toHaveLength(1);
      expect(actions[0].firstAuthCall).toBe("requireActiveUser");
      expect(actions[0].guardVerification?.isAssigned).toBe(true);
      expect(actions[0].guardVerification?.hasOkCheck).toBe(false);
      expect(actions[0].guardVerification?.error).toContain(
        "is never checked for .ok"
      );
    });

    it("fails when database access occurs before the guard .ok check", () => {
      const code = `
        "use server";
        export async function prematureDbAccessAction() {
          const guard = await requireActiveUser();
          await db.select().from(schema.users);
          if (!guard.ok) return { error: guard.error };
          return { done: true };
        }
      `;
      const actions = scanExportedServerActions(
        code,
        "src/features/example/actions.ts"
      );
      expect(actions).toHaveLength(1);
      expect(actions[0].firstAuthCall).toBe("requireActiveUser");
      expect(actions[0].guardVerification?.isAssigned).toBe(true);
      expect(actions[0].guardVerification?.hasOkCheck).toBe(false);
      expect(actions[0].guardVerification?.hasSideEffectsBeforeCheck).toBe(
        true
      );
      expect(actions[0].guardVerification?.error).toContain(
        "Database access or side effects detected before checking"
      );
    });

    it("passes when guard is assigned and .ok is checked before side effects", () => {
      const code = `
        "use server";
        export async function validGuardedAction() {
          const guard = await requireActiveUser();
          if (!guard.ok) {
            return { success: false, error: guard.error };
          }
          await db.select().from(schema.users);
          return { success: true };
        }
      `;
      const actions = scanExportedServerActions(
        code,
        "src/features/example/actions.ts"
      );
      expect(actions).toHaveLength(1);
      expect(actions[0].firstAuthCall).toBe("requireActiveUser");
      expect(actions[0].guardVerification?.isAssigned).toBe(true);
      expect(actions[0].guardVerification?.hasOkCheck).toBe(true);
      expect(actions[0].guardVerification?.hasSideEffectsBeforeCheck).toBe(
        false
      );
      expect(actions[0].guardVerification?.error).toBeUndefined();
    });

    it("enforces that client components importing auth-required actions use useRequireAuth or have an explicit allowlist entry", () => {
      // 1. Gather all codebase server actions
      const allActionFiles = getSourceFiles(
        path.resolve(process.cwd(), "src/features")
      ).filter(
        (f) =>
          !f.endsWith(".test.ts") &&
          !f.endsWith(".test.tsx") &&
          (f.endsWith("actions.ts") ||
            (f.includes("admin") && f.endsWith(".ts")))
      );

      const authRequiredActionNames = new Set<string>();
      for (const file of allActionFiles) {
        const content = fs.readFileSync(file, "utf8");
        if (
          !content.includes('"use server"') &&
          !content.includes("'use server'")
        ) {
          continue;
        }
        const rel = path.relative(process.cwd(), file).replace(/\\/g, "/");
        const actions = scanExportedServerActions(content, rel);
        for (const action of actions) {
          const key = `${rel}:${action.name}`;
          if (!PUBLIC_ACTIONS[key]) {
            authRequiredActionNames.add(action.name);
          }
        }
      }

      // 2. Scan all client components in src
      const allClientFiles = getSourceFiles(
        path.resolve(process.cwd(), "src")
      ).filter((f) => {
        if (f.endsWith(".test.ts") || f.endsWith(".test.tsx")) return false;
        const content = fs.readFileSync(f, "utf8");
        return (
          content.includes('"use client"') || content.includes("'use client'")
        );
      });

      const violations: { file: string; action: string }[] = [];

      for (const file of allClientFiles) {
        const rel = path.relative(process.cwd(), file).replace(/\\/g, "/");
        const content = fs.readFileSync(file, "utf8");

        for (const actionName of authRequiredActionNames) {
          const importPattern = new RegExp(`\\b${actionName}\\b`);
          if (importPattern.test(content)) {
            // Check if uses useRequireAuth or is in allowlist
            const usesRequireAuth = content.includes("useRequireAuth");
            const isAllowlisted = Boolean(CLIENT_ACTION_GATING_ALLOWLIST[rel]);

            if (!usesRequireAuth && !isAllowlisted) {
              violations.push({ file: rel, action: actionName });
            }
          }
        }
      }

      expect(
        violations,
        `Found client components importing auth-required actions without useRequireAuth or an explicit allowlist reason:\n${JSON.stringify(
          violations,
          null,
          2
        )}`
      ).toEqual([]);
    }, 15000);
  });
});
