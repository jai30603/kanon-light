import "server-only";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { queryRows } from "@/features/platform/run";
import {
  mapTitleLite,
  type TitleLite,
  type TitleLiteRow,
} from "@/features/platform/title-lite";
import type { TierDef } from "@/db/schema/platform";
import { logger } from "@/lib/logger";
import {
  buildTierListItemsQuery,
  buildTierListQuery,
  buildTierListsQuery,
} from "./sql";

export interface TierListOwner {
  id: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
}

export interface TierListSummary {
  id: string;
  name: string;
  description: string;
  isPublic: boolean;
  tiers: TierDef[];
  updatedAt: string;
  itemCount: number;
  owner: TierListOwner;
  preview: TitleLite[];
}

export interface TierListDetail extends Omit<
  TierListSummary,
  "itemCount" | "preview"
> {
  createdAt: string;
  items: Array<{ title: TitleLite; tierKey: string; position: number }>;
}

type OwnerRow = {
  owner_id: string;
  username: string;
  display_name: string | null;
  avatar_color: string;
};

function parseJson<T>(v: unknown, fallback: T): T {
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as T;
    } catch {
      return fallback;
    }
  }
  return (v as T) ?? fallback;
}

function mapOwner(r: OwnerRow): TierListOwner {
  return {
    id: r.owner_id,
    username: r.username,
    displayName: r.display_name,
    avatarColor: r.avatar_color,
  };
}

const iso = (v: string | Date) => new Date(v).toISOString();

export async function getTierLists(
  viewerId: string | null,
  opts: { ownerId?: string; limit?: number } = {}
): Promise<TierListSummary[]> {
  try {
    const rows = await queryRows<
      OwnerRow & {
        id: string;
        name: string;
        description: string;
        is_public: boolean;
        tiers: unknown;
        updated_at: string | Date;
        item_count: number;
        preview: unknown;
      }
    >(
      buildTierListsQuery({
        viewerId,
        isDevMode: isDevUnpublishedMode(),
        limit: Math.min(Math.max(opts.limit ?? 24, 1), 60),
        ownerId: opts.ownerId,
      })
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      isPublic: Boolean(r.is_public),
      tiers: parseJson<TierDef[]>(r.tiers, []),
      updatedAt: iso(r.updated_at),
      itemCount: Number(r.item_count),
      owner: mapOwner(r),
      preview: parseJson<TitleLiteRow[]>(r.preview, []).map(mapTitleLite),
    }));
  } catch (err) {
    logger.warn("tiers.getTierLists failed", err);
    return [];
  }
}

export async function getTierList(
  id: string,
  viewerId: string | null
): Promise<TierListDetail | null> {
  try {
    const [row] = await queryRows<
      OwnerRow & {
        id: string;
        name: string;
        description: string;
        is_public: boolean;
        tiers: unknown;
        created_at: string | Date;
        updated_at: string | Date;
      }
    >(buildTierListQuery({ id, viewerId }));
    if (!row) return null;
    const items = await queryRows<
      TitleLiteRow & { tier_key: string; position: number }
    >(buildTierListItemsQuery({ id, isDevMode: isDevUnpublishedMode() }));
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      isPublic: Boolean(row.is_public),
      tiers: parseJson<TierDef[]>(row.tiers, []),
      createdAt: iso(row.created_at),
      updatedAt: iso(row.updated_at),
      owner: mapOwner(row),
      items: items.map((i) => ({
        title: mapTitleLite(i),
        tierKey: i.tier_key,
        position: Number(i.position),
      })),
    };
  } catch (err) {
    logger.warn("tiers.getTierList failed", err);
    return null;
  }
}
