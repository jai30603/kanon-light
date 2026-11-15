"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireAdmin } from "./auth";
import { moderateNewsItemSchema } from "@/lib/validation/news";
import { eq, desc, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { logger } from "@/lib/logger";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * List pending news submissions for admin moderation.
 */
export async function listPendingNewsAction(): Promise<
  ActionResponse<
    Array<{
      id: string;
      headline: string;
      excerpt: string | null;
      sourceName: string;
      sourceUrl: string | null;
      submittedBy: string | null;
      createdAt: Date;
    }>
  >
> {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  try {
    const items = await db
      .select({
        id: schema.newsItems.id,
        headline: schema.newsItems.headline,
        excerpt: schema.newsItems.excerpt,
        sourceName: schema.newsItems.sourceName,
        sourceUrl: schema.newsItems.sourceUrl,
        submittedBy: schema.newsItems.submittedBy,
        createdAt: schema.newsItems.createdAt,
      })
      .from(schema.newsItems)
      .where(eq(schema.newsItems.status, "pending"))
      .orderBy(desc(schema.newsItems.createdAt));

    return { success: true, data: items };
  } catch (err) {
    logger.error("listPendingNewsAction error", err);
    return { success: false, error: "Failed to list pending news." };
  }
}

/**
 * Approve a pending user news submission.
 * Gated to admin users only via database-backed role.
 */
export async function approveNewsItemAction(
  newsItemId: string
): Promise<ActionResponse<{ id: string; status: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  const parsed = moderateNewsItemSchema.safeParse({ id: newsItemId });
  if (!parsed.success) {
    return { success: false, error: "Invalid news item ID." };
  }

  try {
    const [updated] = await db
      .update(schema.newsItems)
      .set({
        status: "approved",
        publishedAt: new Date(), // Set publish time to approval time
      })
      .where(
        and(
          eq(schema.newsItems.id, parsed.data.id),
          eq(schema.newsItems.status, "pending")
        )
      )
      .returning({ id: schema.newsItems.id, status: schema.newsItems.status });

    if (!updated) {
      const [existing] = await db
        .select({ id: schema.newsItems.id, status: schema.newsItems.status })
        .from(schema.newsItems)
        .where(eq(schema.newsItems.id, parsed.data.id))
        .limit(1);

      if (existing) {
        return {
          success: false,
          error: "News item has already been processed.",
        };
      }
      return { success: false, error: "News item not found." };
    }

    revalidatePath("/kanongram");
    revalidatePath("/admin/news");

    return {
      success: true,
      data: {
        id: updated.id,
        status: updated.status,
      },
    };
  } catch (err) {
    logger.error("approveNewsItemAction error", err);
    return { success: false, error: "Failed to approve news item." };
  }
}

/**
 * Reject a pending user news submission.
 * Gated to admin users only via database-backed role.
 */
export async function rejectNewsItemAction(
  newsItemId: string
): Promise<ActionResponse<{ id: string; status: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  const parsed = moderateNewsItemSchema.safeParse({ id: newsItemId });
  if (!parsed.success) {
    return { success: false, error: "Invalid news item ID." };
  }

  try {
    const [updated] = await db
      .update(schema.newsItems)
      .set({
        status: "rejected",
      })
      .where(
        and(
          eq(schema.newsItems.id, parsed.data.id),
          eq(schema.newsItems.status, "pending")
        )
      )
      .returning({ id: schema.newsItems.id, status: schema.newsItems.status });

    if (!updated) {
      const [existing] = await db
        .select({ id: schema.newsItems.id, status: schema.newsItems.status })
        .from(schema.newsItems)
        .where(eq(schema.newsItems.id, parsed.data.id))
        .limit(1);

      if (existing) {
        return {
          success: false,
          error: "News item has already been processed.",
        };
      }
      return { success: false, error: "News item not found." };
    }

    revalidatePath("/kanongram");
    revalidatePath("/admin/news");

    return {
      success: true,
      data: {
        id: updated.id,
        status: updated.status,
      },
    };
  } catch (err) {
    logger.error("rejectNewsItemAction error", err);
    return { success: false, error: "Failed to reject news item." };
  }
}
