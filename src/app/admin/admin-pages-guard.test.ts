import { describe, it, expect, vi, beforeEach } from "vitest";
import { getCurrentUser } from "@/lib/auth/get-user";
import { isAdmin } from "@/features/admin/auth";
import { getAdminExamsList } from "@/features/academy/queries";
import { listCatalogTitlesAction } from "@/features/admin/catalog";
import { listPendingNewsAction } from "@/features/admin/news";
import { listReportsAction } from "@/features/admin/reports";
import { listUsersAction } from "@/features/admin/users";
import { getAdminStatsAction } from "@/features/admin/stats";
import { getAppSetting } from "@/features/admin/settings-query";
import { getTasteDiagnostics } from "@/features/taste/diagnostics";

import AdminDashboardPage from "./page";
import AdminAcademyPage from "./academy/page";
import AdminCatalogPage from "./catalog/page";
import AdminContentPage from "./content/page";
import AdminNewsPage from "./news/page";
import AdminReportsPage from "./reports/page";
import AdminUsersPage from "./users/page";

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/features/admin/auth", () => ({
  isAdmin: vi.fn(),
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

vi.mock("@/db", () => ({ db: {} }));

// Every data source an admin page fetches. None may run for a non-admin.
vi.mock("@/features/academy/queries", () => ({
  getAdminExamsList: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/features/admin/catalog", () => ({
  listCatalogTitlesAction: vi
    .fn()
    .mockResolvedValue({ data: { titles: [], total: 0 } }),
  adminSetPublishableAction: vi.fn(),
  adminUpdateTitleAction: vi.fn(),
}));
vi.mock("@/features/admin/news", () => ({
  listPendingNewsAction: vi.fn().mockResolvedValue({ data: [] }),
  approveNewsItemAction: vi.fn(),
  rejectNewsItemAction: vi.fn(),
}));
vi.mock("@/features/admin/reports", () => ({
  listReportsAction: vi
    .fn()
    .mockResolvedValue({ data: { reports: [], total: 0 } }),
  resolveReportAction: vi.fn(),
  dismissReportAction: vi.fn(),
}));
vi.mock("@/features/admin/users", () => ({
  listUsersAction: vi.fn().mockResolvedValue({ data: { users: [], total: 0 } }),
  suspendUserAction: vi.fn(),
  unsuspendUserAction: vi.fn(),
}));
vi.mock("@/features/admin/stats", () => ({
  getAdminStatsAction: vi.fn().mockResolvedValue({ data: null }),
}));
vi.mock("@/features/admin/settings-query", () => ({
  getAppSetting: vi.fn(async (_key: string, fallback: unknown) => ({
    success: true,
    value: fallback,
  })),
}));
vi.mock("@/features/taste/diagnostics", () => ({
  getTasteDiagnostics: vi
    .fn()
    .mockResolvedValue({ status: "error", message: "x" }),
}));

const dataFunctions = [
  getAdminExamsList,
  listCatalogTitlesAction,
  listPendingNewsAction,
  listReportsAction,
  listUsersAction,
  getAdminStatsAction,
  getAppSetting,
  getTasteDiagnostics,
].map((fn) => vi.mocked(fn as (...args: unknown[]) => unknown));

const adminPages: Array<[string, () => Promise<unknown>]> = [
  ["/admin", AdminDashboardPage],
  ["/admin/academy", AdminAcademyPage],
  ["/admin/catalog", AdminCatalogPage],
  ["/admin/content", AdminContentPage],
  ["/admin/news", AdminNewsPage],
  ["/admin/reports", AdminReportsPage],
  ["/admin/users", AdminUsersPage],
];

const mockedGetCurrentUser = vi.mocked(getCurrentUser);
const mockedIsAdmin = vi.mocked(isAdmin);

function signedInSession() {
  return {
    user: { id: "user-1" },
    profile: { id: "user-1", role: "user", isSuspended: false },
  } as unknown as Awaited<ReturnType<typeof getCurrentUser>>;
}

function expectNoDataFetched() {
  for (const fn of dataFunctions) {
    expect(fn).not.toHaveBeenCalled();
  }
}

describe("Admin pages guard every request themselves (no parallel render leak)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe.each(adminPages)("%s", (_route, Page) => {
    it("redirects a logged-out visitor and fetches no data", async () => {
      mockedGetCurrentUser.mockResolvedValue(null);
      await expect(Page()).rejects.toThrow("REDIRECT:/");
      expectNoDataFetched();
    });

    it("redirects a signed-in non-admin and fetches no data", async () => {
      mockedGetCurrentUser.mockResolvedValue(signedInSession());
      mockedIsAdmin.mockResolvedValue(false);
      await expect(Page()).rejects.toThrow("REDIRECT:/");
      expectNoDataFetched();
    });

    it("redirects and fetches no data when the auth check throws", async () => {
      mockedGetCurrentUser.mockRejectedValue(new Error("auth down"));
      await expect(Page()).rejects.toThrow("REDIRECT:/");
      expectNoDataFetched();
    });

    it("renders for an admin", async () => {
      mockedGetCurrentUser.mockResolvedValue(signedInSession());
      mockedIsAdmin.mockResolvedValue(true);
      await expect(Page()).resolves.toBeTruthy();
    });
  });
});
