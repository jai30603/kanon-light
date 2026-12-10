"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  EyeOff,
  MessageSquare,
  Pin,
  ShieldCheck,
  Trash2,
  UserCog,
} from "lucide-react";
import type { ClubPost, ClubReply } from "@/features/clubs/queries";
import {
  createClubPostAction,
  createClubReplyAction,
  deleteClubPostAction,
  deleteClubReplyAction,
  setClubMemberRoleAction,
  toggleClubPinAction,
} from "@/features/clubs/actions";
import { canDeleteClubContent, canModerate } from "@/features/clubs/rules";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { GeneratedCover } from "@/components/ui/generated-cover";
import {
  TitlePicker,
  type PickedTitle,
} from "@/components/platform/title-picker";
import { cn, formatRelativeTime } from "@/lib/utils";

export interface ClubViewer {
  id: string | null;
  role: string | null;
  isAdmin: boolean;
}

function RolePill({ role }: { role: string | null }) {
  if (role !== "owner" && role !== "moderator") return null;
  return (
    <span className="bg-accent-soft text-accent-fg inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize">
      <ShieldCheck aria-hidden="true" className="h-3 w-3" />
      {role}
    </span>
  );
}

function Counter({ value, max }: { value: string; max: number }) {
  const left = max - value.length;
  return (
    <span
      className={cn(
        "text-xs tabular-nums",
        left < 50 ? "text-danger" : "text-muted"
      )}
    >
      {left}
    </span>
  );
}

/** Composer for a new club post. Members only. */
export function ClubPostComposer({ clubId }: { clubId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [body, setBody] = React.useState("");
  const [spoiler, setSpoiler] = React.useState(false);
  const [titles, setTitles] = React.useState<PickedTitle[]>([]);
  const [showTitle, setShowTitle] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const id = React.useId();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    requireAuth(async () => {
      setPending(true);
      const res = await createClubPostAction({
        clubId,
        body,
        isSpoiler: spoiler,
        titleId: titles[0]?.id ?? null,
      });
      setPending(false);
      if (!res.success) {
        toast({ title: res.error || "Couldn't post", type: "danger" });
        return;
      }
      setBody("");
      setSpoiler(false);
      setTitles([]);
      setShowTitle(false);
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={submit}
      className="glass space-y-3 rounded-[var(--radius-card)] border p-4"
    >
      <label htmlFor={id} className="sr-only">
        Write a post
      </label>
      <Textarea
        id={id}
        value={body}
        maxLength={2000}
        rows={3}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Start a discussion..."
        className="text-base sm:text-sm"
      />
      {showTitle && (
        <TitlePicker
          value={titles}
          onChange={setTitles}
          max={1}
          label="About a title"
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-text-secondary flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={spoiler}
            onChange={(e) => setSpoiler(e.target.checked)}
            className="accent-primary h-4 w-4"
          />
          Contains spoilers
        </label>
        {!showTitle && (
          <button
            type="button"
            onClick={() => setShowTitle(true)}
            className="text-accent-fg focus-visible:ring-ring rounded-full text-sm font-semibold hover:underline focus:outline-none focus-visible:ring-2"
          >
            Tag a title
          </button>
        )}
        <span className="ml-auto flex items-center gap-3">
          <Counter value={body} max={2000} />
          <Button
            type="submit"
            size="sm"
            className="rounded-full"
            disabled={!body.trim() || pending}
          >
            {pending ? "Posting..." : "Post"}
          </Button>
        </span>
      </div>
    </form>
  );
}

/** One club post with moderation controls. */
export function ClubPostCard({
  post,
  clubSlug,
  viewer,
  linkToThread = true,
}: {
  post: ClubPost;
  clubSlug: string;
  viewer: ClubViewer;
  linkToThread?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [revealed, setRevealed] = React.useState(!post.isSpoiler);
  const isMod = canModerate(viewer.role);
  const canDelete =
    viewer.id !== null &&
    canDeleteClubContent({
      viewerId: viewer.id,
      authorId: post.author.id,
      viewerRole: viewer.role,
      viewerIsAdmin: viewer.isAdmin,
    });
  const canChangeRole =
    viewer.role === "owner" &&
    post.author.id !== viewer.id &&
    (post.author.role === "member" || post.author.role === "moderator");

  async function run(
    fn: () => Promise<{ success: boolean; error?: string }>,
    done?: string
  ) {
    const res = await fn();
    if (!res.success) {
      toast({ title: res.error || "Something went wrong", type: "danger" });
      return;
    }
    if (done) toast({ title: done, type: "success" });
    router.refresh();
  }

  const threadHref = `/kanongram/clubs/${clubSlug}/post/${post.id}`;

  return (
    <article
      className={cn(
        "glass space-y-3 rounded-[var(--radius-card)] border p-4",
        post.isPinned && "border-primary/40"
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar
            username={post.author.username}
            avatarColor={post.author.avatarColor}
            size="sm"
          />
          <div className="min-w-0 text-xs">
            <p className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/u/${post.author.username}`}
                className="text-text text-sm font-semibold hover:underline"
              >
                {post.author.displayName || `@${post.author.username}`}
              </Link>
              <RolePill role={post.author.role} />
            </p>
            <p className="text-muted">{formatRelativeTime(post.createdAt)}</p>
          </div>
        </div>
        {post.isPinned && (
          <span className="text-accent-fg inline-flex items-center gap-1 text-xs font-semibold">
            <Pin aria-hidden="true" className="h-3.5 w-3.5" /> Pinned
          </span>
        )}
      </header>

      {post.title && (
        <Link
          href={`/title/${post.title.slug}`}
          className="border-border bg-surface-2 hover:border-border-hover inline-flex max-w-full items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-xs font-semibold"
        >
          <span className="w-6 shrink-0">
            <GeneratedCover
              id={post.title.id}
              title={post.title.title}
              type={post.title.type}
              coverUrl={post.title.coverUrl}
              size="responsive"
            />
          </span>
          <span className="text-text truncate">{post.title.title}</span>
        </Link>
      )}

      {revealed ? (
        <p className="text-text text-sm leading-relaxed whitespace-pre-wrap">
          {post.body}
        </p>
      ) : (
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="border-border bg-surface-2 text-text-secondary hover:text-text focus-visible:ring-ring flex w-full items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-sm font-semibold focus:outline-none focus-visible:ring-2"
        >
          <EyeOff aria-hidden="true" className="h-4 w-4" />
          Spoiler. Tap to show.
        </button>
      )}

      <footer className="text-muted flex flex-wrap items-center gap-x-1 gap-y-1 text-xs">
        {linkToThread && (
          <Link
            href={threadHref}
            className="hover:text-text focus-visible:ring-ring inline-flex min-h-[32px] items-center gap-1 rounded-full px-2 font-semibold focus:outline-none focus-visible:ring-2"
          >
            <MessageSquare aria-hidden="true" className="h-3.5 w-3.5" />
            {post.replyCount} {post.replyCount === 1 ? "reply" : "replies"}
          </Link>
        )}
        <span className="ml-auto flex flex-wrap items-center gap-1">
          {isMod && (
            <button
              type="button"
              onClick={() =>
                run(() => toggleClubPinAction({ postId: post.id }))
              }
              className="hover:text-text focus-visible:ring-ring inline-flex min-h-[32px] items-center gap-1 rounded-full px-2 focus:outline-none focus-visible:ring-2"
            >
              <Pin aria-hidden="true" className="h-3.5 w-3.5" />
              {post.isPinned ? "Unpin" : "Pin"}
            </button>
          )}
          {canChangeRole && (
            <button
              type="button"
              onClick={() =>
                run(
                  () =>
                    setClubMemberRoleAction({
                      clubId: post.clubId,
                      userId: post.author.id,
                      role:
                        post.author.role === "moderator"
                          ? "member"
                          : "moderator",
                    }),
                  "Role updated"
                )
              }
              className="hover:text-text focus-visible:ring-ring inline-flex min-h-[32px] items-center gap-1 rounded-full px-2 focus:outline-none focus-visible:ring-2"
            >
              <UserCog aria-hidden="true" className="h-3.5 w-3.5" />
              {post.author.role === "moderator"
                ? "Remove moderator"
                : "Make moderator"}
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => {
                if (!window.confirm("Delete this post and its replies?"))
                  return;
                void run(
                  () => deleteClubPostAction({ postId: post.id }),
                  "Post deleted"
                ).then(() => {
                  if (!linkToThread)
                    router.push(`/kanongram/clubs/${clubSlug}`);
                });
              }}
              className="hover:text-danger focus-visible:ring-ring inline-flex min-h-[32px] items-center gap-1 rounded-full px-2 focus:outline-none focus-visible:ring-2"
            >
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
              Delete
            </button>
          )}
        </span>
      </footer>
    </article>
  );
}

/** Replies under one post, plus the reply composer for members. */
export function ClubReplies({
  postId,
  replies,
  viewer,
}: {
  postId: string;
  replies: ClubReply[];
  viewer: ClubViewer;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [body, setBody] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const id = React.useId();
  const isMember = Boolean(viewer.role);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    requireAuth(async () => {
      setPending(true);
      const res = await createClubReplyAction({ postId, body });
      setPending(false);
      if (!res.success) {
        toast({ title: res.error || "Couldn't reply", type: "danger" });
        return;
      }
      setBody("");
      router.refresh();
    });
  }

  async function remove(replyId: string) {
    if (!window.confirm("Delete this reply?")) return;
    const res = await deleteClubReplyAction({ replyId });
    if (!res.success) {
      toast({ title: res.error || "Couldn't delete", type: "danger" });
      return;
    }
    router.refresh();
  }

  return (
    <section aria-label="Replies" className="space-y-4">
      {replies.length === 0 ? (
        <p className="text-muted text-sm">No replies yet.</p>
      ) : (
        <ol className="space-y-3">
          {replies.map((r) => {
            const canDelete =
              viewer.id !== null &&
              canDeleteClubContent({
                viewerId: viewer.id,
                authorId: r.author.id,
                viewerRole: viewer.role,
                viewerIsAdmin: viewer.isAdmin,
              });
            return (
              <li
                key={r.id}
                className="border-border bg-surface-2 flex gap-3 rounded-xl border p-3"
              >
                <UserAvatar
                  username={r.author.username}
                  avatarColor={r.author.avatarColor}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-xs">
                    <Link
                      href={`/u/${r.author.username}`}
                      className="text-text text-sm font-semibold hover:underline"
                    >
                      {r.author.displayName || `@${r.author.username}`}
                    </Link>
                    <RolePill role={r.author.role} />
                    <span className="text-muted">
                      {formatRelativeTime(r.createdAt)}
                    </span>
                  </p>
                  <p className="text-text mt-1 text-sm whitespace-pre-wrap">
                    {r.body}
                  </p>
                </div>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => remove(r.id)}
                    aria-label="Delete reply"
                    className="text-muted hover:text-danger focus-visible:ring-ring flex h-8 w-8 shrink-0 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2"
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {isMember ? (
        <form onSubmit={submit} className="space-y-2">
          <label htmlFor={id} className="sr-only">
            Write a reply
          </label>
          <Textarea
            id={id}
            value={body}
            maxLength={1000}
            rows={3}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write a reply..."
            className="text-base sm:text-sm"
          />
          <div className="flex items-center justify-end gap-3">
            <Counter value={body} max={1000} />
            <Button
              type="submit"
              size="sm"
              className="rounded-full"
              disabled={!body.trim() || pending}
            >
              {pending ? "Replying..." : "Reply"}
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-muted text-sm">Join the club to reply.</p>
      )}
    </section>
  );
}
