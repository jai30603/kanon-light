import "server-only";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { queryRows } from "@/features/platform/run";
import { mapTitleLite, type TitleLite } from "@/features/platform/title-lite";
import { logger } from "@/lib/logger";
import {
  buildClubBySlugQuery,
  buildClubPostQuery,
  buildClubPostsQuery,
  buildClubRepliesQuery,
  buildClubStaffQuery,
  buildClubsQuery,
} from "./sql";
import type { ClubRole } from "./rules";

export interface ClubPerson {
  id: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
}

export interface ClubSummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  memberCount: number;
  postCount: number;
  viewerRole: ClubRole | null;
  lastPostAt: string | null;
  topic: TitleLite | null;
}

export interface ClubDetail extends ClubSummary {
  rules: string[];
  adminHidden: boolean;
  createdAt: string;
  staff: Array<ClubPerson & { role: ClubRole }>;
}

export interface ClubPost {
  id: string;
  clubId: string;
  clubSlug?: string;
  body: string;
  isSpoiler: boolean;
  isPinned: boolean;
  replyCount: number;
  createdAt: string;
  author: ClubPerson & { role: ClubRole | null };
  title: TitleLite | null;
}

export interface ClubReply {
  id: string;
  body: string;
  createdAt: string;
  author: ClubPerson & { role: ClubRole | null };
}

type TopicRow = {
  title_id: string | null;
  title_slug: string | null;
  display_title: string | null;
  type: string | null;
  year: number | null;
  format: string | null;
  cover_source_url: string | null;
};

function mapTopic(r: TopicRow): TitleLite | null {
  if (!r.title_id || !r.title_slug) return null;
  return mapTitleLite({
    title_id: r.title_id,
    slug: r.title_slug,
    display_title: r.display_title ?? r.title_slug,
    type: r.type ?? "anime",
    year: r.year,
    format: r.format,
    cover_source_url: r.cover_source_url,
  });
}

const iso = (v: string | Date | null | undefined) =>
  v ? new Date(v).toISOString() : null;

function asRole(v: unknown): ClubRole | null {
  return v === "owner" || v === "moderator" || v === "member" ? v : null;
}

type ClubRow = TopicRow & {
  id: string;
  slug: string;
  name: string;
  description: string;
  member_count: number;
  post_count: number;
  viewer_role: string | null;
  last_post_at?: string | Date | null;
  created_at: string | Date;
};

function mapClub(r: ClubRow): ClubSummary {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    memberCount: Number(r.member_count),
    postCount: Number(r.post_count),
    viewerRole: asRole(r.viewer_role),
    lastPostAt: iso(r.last_post_at),
    topic: mapTopic(r),
  };
}

export async function getClubs(
  viewerId: string | null,
  opts: { search?: string | null; mineOnly?: boolean; limit?: number } = {}
): Promise<ClubSummary[]> {
  try {
    const rows = await queryRows<ClubRow>(
      buildClubsQuery({
        viewerId,
        isDevMode: isDevUnpublishedMode(),
        limit: Math.min(Math.max(opts.limit ?? 48, 1), 100),
        search: opts.search?.trim().slice(0, 60) || null,
        mineOnly: opts.mineOnly,
      })
    );
    return rows.map(mapClub);
  } catch (err) {
    logger.warn("clubs.getClubs failed", err);
    return [];
  }
}

export async function getClubBySlug(
  slug: string,
  viewerId: string | null,
  includeHidden: boolean
): Promise<ClubDetail | null> {
  try {
    const [row] = await queryRows<
      ClubRow & { rules: unknown; admin_hidden: boolean }
    >(
      buildClubBySlugQuery({
        slug,
        viewerId,
        isDevMode: isDevUnpublishedMode(),
        includeHidden,
      })
    );
    if (!row) return null;
    const staffRows = await queryRows<{
      id: string;
      username: string;
      display_name: string | null;
      avatar_color: string;
      role: string;
    }>(buildClubStaffQuery(row.id));
    const rules = Array.isArray(row.rules)
      ? row.rules
      : typeof row.rules === "string"
        ? (JSON.parse(row.rules) as unknown[])
        : [];
    return {
      ...mapClub(row),
      rules: rules.filter((x): x is string => typeof x === "string"),
      adminHidden: Boolean(row.admin_hidden),
      createdAt: iso(row.created_at) ?? new Date(0).toISOString(),
      staff: staffRows.map((s) => ({
        id: s.id,
        username: s.username,
        displayName: s.display_name,
        avatarColor: s.avatar_color,
        role: asRole(s.role) ?? "member",
      })),
    };
  } catch (err) {
    logger.warn("clubs.getClubBySlug failed", err);
    return null;
  }
}

type PostRow = TopicRow & {
  id: string;
  club_id: string;
  club_slug?: string;
  body: string;
  is_spoiler: boolean;
  is_pinned: boolean;
  reply_count: number;
  created_at: string | Date;
  author_id: string;
  username: string;
  display_name: string | null;
  avatar_color: string;
  author_role: string | null;
};

function mapPost(r: PostRow): ClubPost {
  return {
    id: r.id,
    clubId: r.club_id,
    clubSlug: r.club_slug,
    body: r.body,
    isSpoiler: Boolean(r.is_spoiler),
    isPinned: Boolean(r.is_pinned),
    replyCount: Number(r.reply_count),
    createdAt: iso(r.created_at) ?? "",
    author: {
      id: r.author_id,
      username: r.username,
      displayName: r.display_name,
      avatarColor: r.avatar_color,
      role: asRole(r.author_role),
    },
    title: mapTopic(r),
  };
}

export async function getClubPosts(
  clubId: string,
  viewerId: string | null,
  limit = 50
): Promise<ClubPost[]> {
  try {
    const rows = await queryRows<PostRow>(
      buildClubPostsQuery({
        clubId,
        viewerId,
        isDevMode: isDevUnpublishedMode(),
        limit,
      })
    );
    return rows.map(mapPost);
  } catch (err) {
    logger.warn("clubs.getClubPosts failed", err);
    return [];
  }
}

export async function getClubPost(
  postId: string,
  viewerId: string | null
): Promise<ClubPost | null> {
  try {
    const [row] = await queryRows<PostRow>(
      buildClubPostQuery({
        postId,
        viewerId,
        isDevMode: isDevUnpublishedMode(),
      })
    );
    return row ? mapPost(row) : null;
  } catch (err) {
    logger.warn("clubs.getClubPost failed", err);
    return null;
  }
}

export async function getClubReplies(
  postId: string,
  viewerId: string | null,
  limit = 200
): Promise<ClubReply[]> {
  try {
    const rows = await queryRows<{
      id: string;
      body: string;
      created_at: string | Date;
      author_id: string;
      username: string;
      display_name: string | null;
      avatar_color: string;
      author_role: string | null;
    }>(buildClubRepliesQuery({ postId, viewerId, limit }));
    return rows.map((r) => ({
      id: r.id,
      body: r.body,
      createdAt: iso(r.created_at) ?? "",
      author: {
        id: r.author_id,
        username: r.username,
        displayName: r.display_name,
        avatarColor: r.avatar_color,
        role: asRole(r.author_role),
      },
    }));
  } catch (err) {
    logger.warn("clubs.getClubReplies failed", err);
    return [];
  }
}
