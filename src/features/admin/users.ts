"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/get-user";
import { isAdmin } from "./auth";
import { suspendUserSchema, unsuspendUserSchema } from "@/lib/validation/admin";
import { eq, sql, desc, or, ilike } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface AdminUserRow {
  id: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarColor: string;
  isPrivate: boolean;
  role: string;
  isSuspended: boolean;
  createdAt: Date;
}

/**
 * Admin action to list and search users with full admin metadata (role, suspended state).
 */
export async function listUsersAction(
  options: {
    query?: string;
    status?: "all" | "active" | "suspended";
    page?: number;
    limit?: number;
  } = {}
): Promise<ActionResponse<{ users: AdminUserRow[]; total: number }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const callerIsAdmin = await isAdmin(session.user.id);
  if (!callerIsAdmin) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  const page = Math.max(options.page ?? 1, 1);
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 100);
  const offset = (page - 1) * limit;

  try {
    const conditions = [];

    if (options.status === "suspended") {
      conditions.push(eq(schema.profiles.isSuspended, true));
    } else if (options.status === "active") {
      conditions.push(eq(schema.profiles.isSuspended, false));
    }

    if (options.query && options.query.trim().length > 0) {
      const q = `%${options.query.trim()}%`;
      conditions.push(
        or(
          ilike(schema.profiles.username, q),
          ilike(schema.profiles.displayName, q)
        )
      );
    }

    const whereClause =
      conditions.length === 0
        ? undefined
        : conditions.length === 1
          ? conditions[0]
          : sql`${conditions[0]} AND ${conditions[1]}`;

    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.profiles)
      .where(whereClause);

    const rows = await db
      .select({
        id: schema.profiles.id,
        username: schema.profiles.username,
        displayName: schema.profiles.displayName,
        bio: schema.profiles.bio,
        avatarColor: schema.profiles.avatarColor,
        isPrivate: schema.profiles.isPrivate,
        role: schema.profiles.role,
        isSuspended: schema.profiles.isSuspended,
        createdAt: schema.profiles.createdAt,
      })
      .from(schema.profiles)
      .where(whereClause)
      .orderBy(desc(schema.profiles.createdAt))
      .limit(limit)
      .offset(offset);

    return {
      success: true,
      data: {
        users: rows,
        total: countResult?.count ?? 0,
      },
    };
  } catch (err) {
    console.error("listUsersAction error:", err);
    return { success: false, error: "Failed to query users." };
  }
}

/**
 * Suspend a user account.
 * Caller must be an admin. Cannot suspend self or another admin.
 */
export async function suspendUserAction(
  input: unknown
): Promise<ActionResponse<{ userId: string; isSuspended: boolean }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const callerIsAdmin = await isAdmin(session.user.id);
  if (!callerIsAdmin) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  const parsed = suspendUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid input.",
    };
  }

  const { userId } = parsed.data;

  // Cannot suspend self
  if (userId === session.user.id) {
    return {
      success: false,
      error: "You cannot suspend your own account.",
    };
  }

  // Check target user's role
  const [target] = await db
    .select({
      id: schema.profiles.id,
      role: schema.profiles.role,
      username: schema.profiles.username,
    })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, userId))
    .limit(1);

  if (!target) {
    return { success: false, error: "Target user not found." };
  }

  if (target.role === "admin") {
    return {
      success: false,
      error: "Cannot suspend another administrator.",
    };
  }

  try {
    await db
      .update(schema.profiles)
      .set({
        isSuspended: true,
        updatedAt: new Date(),
      })
      .where(eq(schema.profiles.id, userId));

    revalidatePath(`/u/${target.username}`);
    revalidatePath("/admin/users");

    return {
      success: true,
      data: { userId, isSuspended: true },
    };
  } catch (err) {
    console.error("suspendUserAction error:", err);
    return { success: false, error: "Failed to suspend user." };
  }
}

/**
 * Unsuspend a user account.
 * Caller must be an admin.
 */
export async function unsuspendUserAction(
  input: unknown
): Promise<ActionResponse<{ userId: string; isSuspended: boolean }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const callerIsAdmin = await isAdmin(session.user.id);
  if (!callerIsAdmin) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  const parsed = unsuspendUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid input.",
    };
  }

  const { userId } = parsed.data;

  const [target] = await db
    .select({
      id: schema.profiles.id,
      username: schema.profiles.username,
    })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, userId))
    .limit(1);

  if (!target) {
    return { success: false, error: "Target user not found." };
  }

  try {
    await db
      .update(schema.profiles)
      .set({
        isSuspended: false,
        updatedAt: new Date(),
      })
      .where(eq(schema.profiles.id, userId));

    revalidatePath(`/u/${target.username}`);
    revalidatePath("/admin/users");

    return {
      success: true,
      data: { userId, isSuspended: false },
    };
  } catch (err) {
    console.error("unsuspendUserAction error:", err);
    return { success: false, error: "Failed to unsuspend user." };
  }
}
