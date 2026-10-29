"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/get-user";
import { isAdmin } from "./auth";
import {
  suspendUserSchema,
  unsuspendUserSchema,
  listUsersSchema,
} from "@/lib/validation/admin";
import { eq, sql, desc, or, ilike, inArray, isNull, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { logger } from "@/lib/logger";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface UserSuspensionHistoryItem {
  id: string;
  reason: string;
  suspendedAt: Date;
  suspendedBy: string | null;
  liftedAt: Date | null;
  liftedBy: string | null;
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
  activeSuspensionReason?: string | null;
  activeSuspensionAt?: Date | null;
  suspensionHistory?: UserSuspensionHistoryItem[];
  createdAt: Date;
}

/**
 * Admin action to list and search users with full admin metadata (role, suspended state).
 */
export async function listUsersAction(
  options: unknown = {}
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

  const parseResult = listUsersSchema.safeParse(options);
  if (!parseResult.success) {
    return {
      success: false,
      error: "Invalid users query parameters.",
    };
  }

  const { page, limit, status, query } = parseResult.data;
  const offset = (page - 1) * limit;

  try {
    const conditions = [];

    if (status === "suspended") {
      conditions.push(eq(schema.profiles.isSuspended, true));
    } else if (status === "active") {
      conditions.push(eq(schema.profiles.isSuspended, false));
    }

    if (query && query.trim().length > 0) {
      const q = `%${query.trim()}%`;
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

    // Query active suspensions and history for returned users
    const userIds = rows.map((r) => r.id);
    const suspensionsMap = new Map<
      string,
      {
        activeReason?: string;
        activeAt?: Date;
        history: UserSuspensionHistoryItem[];
      }
    >();

    if (userIds.length > 0) {
      try {
        const allSuspensions = await db
          .select()
          .from(schema.userSuspensions)
          .where(inArray(schema.userSuspensions.userId, userIds))
          .orderBy(desc(schema.userSuspensions.suspendedAt));

        for (const s of allSuspensions) {
          const item: UserSuspensionHistoryItem = {
            id: s.id,
            reason: s.reason,
            suspendedAt: s.suspendedAt,
            suspendedBy: s.suspendedBy,
            liftedAt: s.liftedAt,
            liftedBy: s.liftedBy,
          };
          const cur = suspensionsMap.get(s.userId) || { history: [] };
          if (!s.liftedAt && !cur.activeReason) {
            cur.activeReason = s.reason;
            cur.activeAt = s.suspendedAt;
          }
          cur.history.push(item);
          suspensionsMap.set(s.userId, cur);
        }
      } catch (err) {
        logger.error("Failed to fetch user suspensions history", err);
      }
    }

    const enrichedUsers: AdminUserRow[] = rows.map((r) => {
      const susInfo = suspensionsMap.get(r.id);
      return {
        ...r,
        activeSuspensionReason: susInfo?.activeReason ?? null,
        activeSuspensionAt: susInfo?.activeAt ?? null,
        suspensionHistory: susInfo?.history ?? [],
      };
    });

    return {
      success: true,
      data: {
        users: enrichedUsers,
        total: countResult?.count ?? 0,
      },
    };
  } catch (err) {
    logger.error("listUsersAction error", err);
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

  const { userId, reason } = parsed.data;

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
    // 1. Record in user_suspensions history table
    await db.insert(schema.userSuspensions).values({
      userId,
      reason,
      suspendedBy: session.user.id,
      suspendedAt: new Date(),
    });

    // 2. Set fast flag on profiles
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
    logger.error("suspendUserAction error", err);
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
    // 1. Mark active suspension as lifted
    await db
      .update(schema.userSuspensions)
      .set({
        liftedAt: new Date(),
        liftedBy: session.user.id,
      })
      .where(
        and(
          eq(schema.userSuspensions.userId, userId),
          isNull(schema.userSuspensions.liftedAt)
        )
      );

    // 2. Clear fast flag on profiles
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
    logger.error("unsuspendUserAction error", err);
    return { success: false, error: "Failed to unsuspend user." };
  }
}
