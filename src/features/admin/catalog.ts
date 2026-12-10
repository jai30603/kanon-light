"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireAdmin } from "./auth";
import {
  adminUpdateTitleSchema,
  adminSetPublishableSchema,
  listCatalogTitlesSchema,
  type AdminUpdateTitleInput,
} from "@/lib/validation/admin";
import { and, eq, sql, desc, or, ilike } from "drizzle-orm";
import { escapeLikePattern } from "@/features/collections/rules";
import { revalidatePath } from "next/cache";
import { logger } from "@/lib/logger";
import { writeAuditLog } from "@/features/platform/audit";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface AdminCatalogTitleRow {
  id: string;
  slug: string;
  type: string;
  title: string;
  titleEnglish: string | null;
  titleNative: string | null;
  year: number | null;
  season: string | null;
  status: string;
  isPublishable: boolean;
  isAdminLocked: boolean;
  primarySource: string | null;
  episodes: number | null;
  chapters: number | null;
  synopsis: string | null;
  trailerYoutubeId: string | null;
  createdAt: Date;
}

/**
 * List catalog titles with publishable and admin-locked status.
 */
export async function listCatalogTitlesAction(
  options: unknown = {}
): Promise<ActionResponse<{ titles: AdminCatalogTitleRow[]; total: number }>> {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  const parseResult = listCatalogTitlesSchema.safeParse(options);
  if (!parseResult.success) {
    return {
      success: false,
      error: "Invalid catalog query parameters.",
    };
  }

  const { page, limit, type, publishable, query } = parseResult.data;
  const offset = (page - 1) * limit;

  try {
    const conditions = [];

    if (type && type !== "all") {
      conditions.push(eq(schema.titles.type, type));
    }

    if (typeof publishable === "boolean") {
      conditions.push(eq(schema.titles.isPublishable, publishable));
    }

    if (query && query.trim().length > 0) {
      // Escape LIKE wildcards so "100%" or "a_b" match literally.
      const q = `%${escapeLikePattern(query.trim())}%`;
      conditions.push(
        or(
          ilike(schema.titles.title, q),
          ilike(schema.titles.titleEnglish, q),
          ilike(schema.titles.slug, q)
        )!
      );
    }

    // Every filter applies together (type, published state and search).
    const whereClause = conditions.length ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.titles)
      .where(whereClause);

    const rows = await db
      .select({
        id: schema.titles.id,
        slug: schema.titles.slug,
        type: schema.titles.type,
        title: schema.titles.title,
        titleEnglish: schema.titles.titleEnglish,
        titleNative: schema.titles.titleNative,
        year: schema.titles.year,
        season: schema.titles.season,
        status: schema.titles.status,
        isPublishable: schema.titles.isPublishable,
        isAdminLocked: schema.titles.isAdminLocked,
        primarySource: schema.titles.primarySource,
        episodes: schema.titles.episodes,
        chapters: schema.titles.chapters,
        synopsis: schema.titles.synopsis,
        trailerYoutubeId: schema.titles.trailerYoutubeId,
        createdAt: schema.titles.createdAt,
      })
      .from(schema.titles)
      .where(whereClause)
      .orderBy(desc(schema.titles.createdAt))
      .limit(limit)
      .offset(offset);

    return {
      success: true,
      data: {
        titles: rows,
        total: countResult?.count ?? 0,
      },
    };
  } catch (err) {
    logger.error("listCatalogTitlesAction error", err);
    return { success: false, error: "Failed to list catalog titles." };
  }
}

/**
 * Update title fields and set is_admin_locked = true to prevent importer overwrites.
 */
export async function adminUpdateTitleAction(
  input: AdminUpdateTitleInput
): Promise<
  ActionResponse<{ id: string; slug: string; isAdminLocked: boolean }>
> {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  const parsed = adminUpdateTitleSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid title update data.",
    };
  }

  const { titleId, ...fields } = parsed.data;

  try {
    const [existing] = await db
      .select({ id: schema.titles.id, slug: schema.titles.slug })
      .from(schema.titles)
      .where(eq(schema.titles.id, titleId))
      .limit(1);

    if (!existing) {
      return { success: false, error: "Title not found." };
    }

    const updatePayload: Record<string, unknown> = {
      ...fields,
      isAdminLocked: true, // Manual admin edit locks title against future re-import overwrites
      updatedAt: new Date(),
    };

    const [updated] = await db
      .update(schema.titles)
      .set(updatePayload)
      .where(eq(schema.titles.id, titleId))
      .returning({
        id: schema.titles.id,
        slug: schema.titles.slug,
        isAdminLocked: schema.titles.isAdminLocked,
      });

    revalidatePath(`/title/${existing.slug}`);
    revalidatePath("/browse");
    revalidatePath("/admin/catalog");

    return {
      success: true,
      data: {
        id: updated.id,
        slug: updated.slug,
        isAdminLocked: updated.isAdminLocked,
      },
    };
  } catch (err) {
    logger.error("adminUpdateTitleAction error", err);
    return { success: false, error: "Failed to update title." };
  }
}

/**
 * Admin toggle for is_publishable on a single title.
 */
export async function adminSetPublishableAction(
  titleId: string,
  isPublishable: boolean
): Promise<ActionResponse<{ id: string; isPublishable: boolean }>> {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  const parsed = adminSetPublishableSchema.safeParse({
    titleId,
    isPublishable,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid input.",
    };
  }

  try {
    const [existing] = await db
      .select({ id: schema.titles.id, slug: schema.titles.slug })
      .from(schema.titles)
      .where(eq(schema.titles.id, titleId))
      .limit(1);

    if (!existing) {
      return { success: false, error: "Title not found." };
    }

    const [updated] = await db
      .update(schema.titles)
      .set({
        isPublishable,
        updatedAt: new Date(),
      })
      .where(eq(schema.titles.id, titleId))
      .returning({
        id: schema.titles.id,
        isPublishable: schema.titles.isPublishable,
      });

    revalidatePath(`/title/${existing.slug}`);
    revalidatePath("/browse");
    revalidatePath("/admin/catalog");

    return {
      success: true,
      data: {
        id: updated.id,
        isPublishable: updated.isPublishable,
      },
    };
  } catch (err) {
    logger.error("adminSetPublishableAction error", err);
    return { success: false, error: "Failed to update publishable state." };
  }
}

/**
 * Publishes every unpublished catalog title in one statement (the owner's
 * "real covers for now" decision). Requires the exact confirmation phrase so a
 * stray click cannot do it. Writes one moderation audit entry.
 */
export async function adminPublishAllTitlesAction(
  confirmation: string
): Promise<ActionResponse<{ published: number }>> {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  if (confirmation !== "PUBLISH ALL") {
    return { success: false, error: "Type PUBLISH ALL to confirm." };
  }

  try {
    const rows = await db
      .update(schema.titles)
      .set({ isPublishable: true, updatedAt: new Date() })
      .where(eq(schema.titles.isPublishable, false))
      .returning({ id: schema.titles.id });

    await writeAuditLog({
      adminId: auth.user.user.id,
      action: "publish_catalog",
      targetType: "catalog",
      targetId: "all",
      details: { published: rows.length },
    });

    revalidatePath("/", "layout");

    return { success: true, data: { published: rows.length } };
  } catch (err) {
    logger.error("adminPublishAllTitlesAction error", err);
    return { success: false, error: "Failed to publish the catalog." };
  }
}
