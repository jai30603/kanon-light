import { describe, it, expect, vi, beforeEach } from "vitest";
import { getCurrentUser } from "./get-user";
import { requireActiveUser } from "./active-user";
import { requireAdmin } from "@/features/admin/auth";
import { db } from "@/db";
import { createClient } from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";
import type { Profile } from "@/db/schema";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/db", () => {
  const mockDb = {
    select: vi.fn(),
    insert: vi.fn(),
  };
  return { db: mockDb };
});

describe("Authentication Security: Fail-Closed Profile Loading (Mock-only)", () => {
  const mockUser = {
    id: "11111111-1111-1111-1111-111111111111",
    email: "user@kanon.test",
    created_at: new Date().toISOString(),
    user_metadata: {
      username: "testuser",
      display_name: "Test User",
    },
  } as unknown as User;

  const baseProfile: Profile = {
    id: "11111111-1111-1111-1111-111111111111",
    username: "testuser",
    displayName: "Test User",
    avatarColor: "text-primary",
    bio: null,
    isPrivate: false,
    role: "user",
    isSuspended: false,
    shareLikesWithFollowers: true,
    searchIndexingOptOut: false,
    tasteCircleOptOut: false,
    tasteRatingsChangedAt: new Date(),
    tasteComputedAt: null,
    tasteMatchNotifications: false,
    tasteLastNotifiedAt: null,
    feedSeenAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockedCreateClient = vi.mocked(createClient);
  const mockedDb = vi.mocked(db);

  beforeEach(() => {
    vi.clearAllMocks();
    mockedCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: mockUser },
          error: null,
        }),
      },
    } as unknown as ReturnType<typeof createClient> extends Promise<infer T>
      ? T
      : never);
  });

  it("select throws gives null (fails closed without fabricating active profile)", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    // Mock db.select throwing an error (e.g. database disconnect, timeout, missing column)
    mockedDb.select.mockImplementationOnce(() => {
      throw new Error("Connection pool timeout / column does not exist");
    });

    const session = await getCurrentUser();

    expect(session).toBeNull();
    expect(consoleErrorSpy).toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  it("zero rows gives the fallback with least privilege (role: 'user', isSuspended: false)", async () => {
    // 1. db.select succeeds and returns 0 rows (brand-new user)
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        where: vi.fn().mockReturnValueOnce({
          limit: vi.fn().mockResolvedValueOnce([]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    // 2. insert returns empty (simulating delayed write)
    mockedDb.insert.mockReturnValueOnce({
      values: vi.fn().mockReturnValueOnce({
        onConflictDoNothing: vi.fn().mockReturnValueOnce({
          returning: vi.fn().mockResolvedValueOnce([]),
        }),
      }),
    } as unknown as ReturnType<typeof db.insert>);

    // 3. refetch returns empty
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        where: vi.fn().mockReturnValueOnce({
          limit: vi.fn().mockResolvedValueOnce([]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    const session = await getCurrentUser();

    expect(session).not.toBeNull();
    expect(session?.profile.role).toBe("user");
    expect(session?.profile.isSuspended).toBe(false);
    expect(session?.profile.username).toBe("testuser");
  });

  it("a row with isSuspended true gives isSuspended true", async () => {
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        where: vi.fn().mockReturnValueOnce({
          limit: vi.fn().mockResolvedValueOnce([
            {
              ...baseProfile,
              isSuspended: true,
            },
          ]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    const session = await getCurrentUser();

    expect(session).not.toBeNull();
    expect(session?.profile.isSuspended).toBe(true);
  });

  it("a row with role 'admin' gives admin", async () => {
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        where: vi.fn().mockReturnValueOnce({
          limit: vi.fn().mockResolvedValueOnce([
            {
              ...baseProfile,
              role: "admin",
            },
          ]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    const session = await getCurrentUser();

    expect(session).not.toBeNull();
    expect(session?.profile.role).toBe("admin");
  });

  it("requireActiveUser and requireAdmin reject when getCurrentUser returns null", async () => {
    // Supabase auth returns no authenticated user
    mockedCreateClient.mockResolvedValueOnce({
      auth: {
        getUser: vi.fn().mockResolvedValueOnce({
          data: { user: null },
          error: new Error("No session"),
        }),
      },
    } as unknown as ReturnType<typeof createClient> extends Promise<infer T>
      ? T
      : never);

    const activeUserRes = await requireActiveUser();
    expect(activeUserRes).toEqual({
      ok: false,
      error: "Authentication required.",
      code: "unauthenticated",
    });

    const adminRes = await requireAdmin();
    expect(adminRes).toEqual({
      ok: false,
      error: "Authentication required.",
    });
  });
});
