import { describe, it, expect, vi, beforeEach } from "vitest";
import { requireAdminPage } from "./require-admin-page";
import { getCurrentUser } from "@/lib/auth/get-user";
import { isAdmin } from "@/features/admin/auth";
import { redirect } from "next/navigation";

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/features/admin/auth", () => ({
  isAdmin: vi.fn(),
}));

vi.mock("@/lib/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

const mockedGetCurrentUser = vi.mocked(getCurrentUser);
const mockedIsAdmin = vi.mocked(isAdmin);

function session(opts: { isSuspended?: boolean } = {}) {
  return {
    user: { id: "user-1" },
    profile: { id: "user-1", role: "admin", isSuspended: !!opts.isSuspended },
  } as unknown as Awaited<ReturnType<typeof getCurrentUser>>;
}

describe("requireAdminPage (fail-closed admin page guard)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects a logged-out visitor to / without checking the admin role", async () => {
    mockedGetCurrentUser.mockResolvedValue(null);
    await expect(requireAdminPage()).rejects.toThrow("REDIRECT:/");
    expect(redirect).toHaveBeenCalledWith("/");
    expect(mockedIsAdmin).not.toHaveBeenCalled();
  });

  it("redirects a signed-in non-admin to /", async () => {
    mockedGetCurrentUser.mockResolvedValue(session());
    mockedIsAdmin.mockResolvedValue(false);
    await expect(requireAdminPage()).rejects.toThrow("REDIRECT:/");
    expect(mockedIsAdmin).toHaveBeenCalledWith("user-1");
  });

  it("redirects a suspended admin to /", async () => {
    mockedGetCurrentUser.mockResolvedValue(session({ isSuspended: true }));
    mockedIsAdmin.mockResolvedValue(true);
    await expect(requireAdminPage()).rejects.toThrow("REDIRECT:/");
  });

  it("redirects to / when the auth call throws", async () => {
    mockedGetCurrentUser.mockRejectedValue(new Error("auth down"));
    await expect(requireAdminPage()).rejects.toThrow("REDIRECT:/");
  });

  it("redirects to / when the admin role lookup throws", async () => {
    mockedGetCurrentUser.mockResolvedValue(session());
    mockedIsAdmin.mockRejectedValue(new Error("db down"));
    await expect(requireAdminPage()).rejects.toThrow("REDIRECT:/");
  });

  it("returns the session for an active admin without redirecting", async () => {
    const s = session();
    mockedGetCurrentUser.mockResolvedValue(s);
    mockedIsAdmin.mockResolvedValue(true);
    await expect(requireAdminPage()).resolves.toBe(s);
    expect(redirect).not.toHaveBeenCalled();
  });
});
