/**
 * Maps raw arena rows into the client shape. Pure module.
 *
 * Results rule: vote counts are only sent to the client once the viewer
 * has voted, the poll has ended, or the viewer created the poll. Before
 * that the counts are null so nothing can be read from the payload.
 */
import {
  mapTitleLite,
  type TitleLite,
  type TitleLiteRow,
} from "@/features/platform/title-lite";

export interface ArenaOption {
  id: string;
  position: number;
  label: string | null;
  title: TitleLite | null;
  votes: number | null;
  percent: number | null;
}

export interface ArenaPoll {
  id: string;
  kind: "titles" | "text";
  question: string;
  isFeatured: boolean;
  totalVotes: number;
  endsAt: string;
  createdAt: string;
  hasEnded: boolean;
  creator: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string;
  };
  viewerOptionId: string | null;
  isCreator: boolean;
  resultsVisible: boolean;
  options: ArenaOption[];
}

export interface ArenaPollRow {
  id: string;
  kind: string;
  question: string;
  is_featured: boolean;
  vote_count: number;
  ends_at: string | Date;
  created_at: string | Date;
  has_ended: boolean;
  creator_id: string;
  creator_username: string;
  creator_display_name: string | null;
  creator_avatar_color: string;
  viewer_option_id: string | null;
  options:
    | Array<{
        id: string;
        position: number;
        label: string | null;
        vote_count: number;
        title: TitleLiteRow | null;
      }>
    | string
    | null;
}

function iso(v: string | Date): string {
  return v instanceof Date ? v.toISOString() : new Date(v).toISOString();
}

export function mapArenaPollRow(
  row: ArenaPollRow,
  viewerId: string | null
): ArenaPoll {
  const rawOptions =
    typeof row.options === "string"
      ? (JSON.parse(row.options) as Exclude<ArenaPollRow["options"], string>)
      : row.options;
  const isCreator = viewerId !== null && viewerId === row.creator_id;
  const resultsVisible =
    Boolean(row.viewer_option_id) || Boolean(row.has_ended) || isCreator;
  const total = Number(row.vote_count) || 0;
  return {
    id: row.id,
    kind: row.kind === "titles" ? "titles" : "text",
    question: row.question,
    isFeatured: Boolean(row.is_featured),
    totalVotes: total,
    endsAt: iso(row.ends_at),
    createdAt: iso(row.created_at),
    hasEnded: Boolean(row.has_ended),
    creator: {
      id: row.creator_id,
      username: row.creator_username,
      displayName: row.creator_display_name,
      avatarColor: row.creator_avatar_color,
    },
    viewerOptionId: row.viewer_option_id,
    isCreator,
    resultsVisible,
    options: (rawOptions ?? []).map((o) => {
      const votes = Number(o.vote_count) || 0;
      return {
        id: o.id,
        position: Number(o.position),
        label: o.label,
        title: o.title ? mapTitleLite(o.title) : null,
        votes: resultsVisible ? votes : null,
        percent: resultsVisible
          ? total > 0
            ? Math.round((votes * 100) / total)
            : 0
          : null,
      };
    }),
  };
}
