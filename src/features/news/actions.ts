"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/get-user";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  submitUserNewsSchema,
  submitAdminNewsSchema,
  moderateNewsItemSchema,
  type SubmitUserNewsInput,
  type SubmitAdminNewsInput,
} from "@/lib/validation/news";
import { eq, desc } from "drizzle-orm";

import { isUserAdmin } from "./admin";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Submit user news dispatch.
 * Creates a row with source_type='user' and status='pending'.
 * Awaiting admin review before surfacing publicly in the feed.
 */
export async function submitUserNewsAction(
  input: SubmitUserNewsInput
): Promise<ActionResponse<{ id: string; status: string }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required to submit news." };
  }

  // 1. Validate payload
  const parsed = submitUserNewsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid submission data.",
    };
  }

  // 2. Rate limiting (max 5 submissions per hour per user)
  const rateLimitResult = await checkRateLimit({
    key: `news_submission:${session.user.id}`,
    maxAttempts: 5,
    windowMs: 60 * 60 * 1000,
  });

  if (!rateLimitResult.success) {
    return {
      success: false,
      error:
        "Submission rate limit reached. You can submit up to 5 items per hour.",
    };
  }

  // 3. Fetch user profile for source_name
  const [profile] = await db
    .select({
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
    })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, session.user.id))
    .limit(1);

  const sourceName =
    profile?.displayName ||
    profile?.username ||
    session.user.email?.split("@")[0] ||
    "User";

  // 4. Insert news_items row with 'pending' status
  const [inserted] = await db
    .insert(schema.newsItems)
    .values({
      sourceType: "user",
      headline: parsed.data.headline,
      excerpt: parsed.data.excerpt,
      sourceName,
      sourceUrl: parsed.data.sourceUrl,
      submittedBy: session.user.id,
      status: "pending",
      publishedAt: new Date(),
    })
    .returning({ id: schema.newsItems.id, status: schema.newsItems.status });

  return {
    success: true,
    data: {
      id: inserted.id,
      status: inserted.status,
    },
  };
}

/**
 * Submit official admin announcement / news dispatch.
 * Gated to admin users only. Creates row with source_type='admin' and status='approved' immediately.
 */
export async function submitAdminNewsAction(
  input: SubmitAdminNewsInput
): Promise<ActionResponse<{ id: string; status: string }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  // Fetch profile to verify username
  const [profile] = await db
    .select({
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
    })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, session.user.id))
    .limit(1);

  const isAdmin = isUserAdmin({
    id: session.user.id,
    email: session.user.email,
    username: profile?.username,
  });

  if (!isAdmin) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  const parsed = submitAdminNewsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid announcement data.",
    };
  }

  const sourceName = profile?.displayName || profile?.username || "Kanon Staff";

  const [inserted] = await db
    .insert(schema.newsItems)
    .values({
      sourceType: "admin",
      headline: parsed.data.headline,
      excerpt: parsed.data.excerpt,
      sourceName,
      sourceUrl: parsed.data.sourceUrl || null,
      submittedBy: session.user.id,
      status: "approved",
      publishedAt: new Date(),
    })
    .returning({ id: schema.newsItems.id, status: schema.newsItems.status });

  return {
    success: true,
    data: {
      id: inserted.id,
      status: inserted.status,
    },
  };
}

/**
 * Approve a pending user news submission.
 * Gated to admin users only.
 */
export async function approveNewsItemAction(
  newsItemId: string
): Promise<ActionResponse<{ id: string; status: string }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const [profile] = await db
    .select({ username: schema.profiles.username })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, session.user.id))
    .limit(1);

  if (
    !isUserAdmin({
      id: session.user.id,
      email: session.user.email,
      username: profile?.username,
    })
  ) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  const parsed = moderateNewsItemSchema.safeParse({ id: newsItemId });
  if (!parsed.success) {
    return { success: false, error: "Invalid news item ID." };
  }

  const [updated] = await db
    .update(schema.newsItems)
    .set({
      status: "approved",
      publishedAt: new Date(), // Set publish time to approval time
    })
    .where(eq(schema.newsItems.id, parsed.data.id))
    .returning({ id: schema.newsItems.id, status: schema.newsItems.status });

  if (!updated) {
    return { success: false, error: "News item not found." };
  }

  return {
    success: true,
    data: {
      id: updated.id,
      status: updated.status,
    },
  };
}

/**
 * Reject a pending user news submission.
 * Gated to admin users only.
 */
export async function rejectNewsItemAction(
  newsItemId: string
): Promise<ActionResponse<{ id: string; status: string }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const [profile] = await db
    .select({ username: schema.profiles.username })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, session.user.id))
    .limit(1);

  if (
    !isUserAdmin({
      id: session.user.id,
      email: session.user.email,
      username: profile?.username,
    })
  ) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  const parsed = moderateNewsItemSchema.safeParse({ id: newsItemId });
  if (!parsed.success) {
    return { success: false, error: "Invalid news item ID." };
  }

  const [updated] = await db
    .update(schema.newsItems)
    .set({ status: "rejected" })
    .where(eq(schema.newsItems.id, parsed.data.id))
    .returning({ id: schema.newsItems.id, status: schema.newsItems.status });

  if (!updated) {
    return { success: false, error: "News item not found." };
  }

  return {
    success: true,
    data: {
      id: updated.id,
      status: updated.status,
    },
  };
}

/**
 * List pending user submissions awaiting moderation.
 * Gated to admin users only.
 */
export async function listPendingSubmissionsAction(): Promise<
  ActionResponse<
    Array<{
      id: string;
      headline: string;
      excerpt: string | null;
      sourceName: string;
      sourceUrl: string | null;
      createdAt: string;
      submittedBy: {
        id: string;
        username: string;
        displayName: string | null;
        avatarColor: string | null;
      } | null;
    }>
  >
> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const [profile] = await db
    .select({ username: schema.profiles.username })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, session.user.id))
    .limit(1);

  if (
    !isUserAdmin({
      id: session.user.id,
      email: session.user.email,
      username: profile?.username,
    })
  ) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  const rows = await db
    .select({
      id: schema.newsItems.id,
      headline: schema.newsItems.headline,
      excerpt: schema.newsItems.excerpt,
      sourceName: schema.newsItems.sourceName,
      sourceUrl: schema.newsItems.sourceUrl,
      createdAt: schema.newsItems.createdAt,
      authorId: schema.profiles.id,
      authorUsername: schema.profiles.username,
      authorDisplayName: schema.profiles.displayName,
      authorAvatarColor: schema.profiles.avatarColor,
    })
    .from(schema.newsItems)
    .leftJoin(
      schema.profiles,
      eq(schema.newsItems.submittedBy, schema.profiles.id)
    )
    .where(eq(schema.newsItems.status, "pending"))
    .orderBy(desc(schema.newsItems.createdAt))
    .limit(50);

  const items = rows.map((r) => ({
    id: r.id,
    headline: r.headline,
    excerpt: r.excerpt,
    sourceName: r.sourceName,
    sourceUrl: r.sourceUrl,
    createdAt: r.createdAt.toISOString(),
    submittedBy: r.authorId
      ? {
          id: r.authorId,
          username: r.authorUsername!,
          displayName: r.authorDisplayName,
          avatarColor: r.authorAvatarColor,
        }
      : null,
  }));

  return { success: true, data: items };
}

/**
 * Client-callable action to load more news items with keyset cursor pagination.
 */
export async function loadMoreNewsAction(options: {
  sourceFilter?: "all" | "aggregated" | "community";
  cursor: string;
  limit?: number;
}): Promise<ActionResponse<import("./queries").ListNewsResult>> {
  try {
    const { listNews } = await import("./queries");
    const result = await listNews(options);
    return { success: true, data: result };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load more news.",
    };
  }
}
