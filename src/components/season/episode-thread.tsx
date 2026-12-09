"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EyeOff, Reply, Trash2 } from "lucide-react";
import {
  deleteEpisodeCommentAction,
  postEpisodeCommentAction,
} from "@/features/season/actions";
import type { EpisodeComment } from "@/features/season/queries";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const MAX = 1000;

export interface EpisodeThreadProps {
  titleId: string;
  episode: number;
  comments: EpisodeComment[];
  viewerId: string | null;
  viewerIsAdmin: boolean;
  /** Blur the thread until revealed (viewer hasn't checked in). */
  spoilerGate: boolean;
}

function Composer({
  onSubmit,
  placeholder,
  autoFocus,
  onCancel,
}: {
  onSubmit: (body: string) => Promise<boolean>;
  placeholder: string;
  autoFocus?: boolean;
  onCancel?: () => void;
}) {
  const [body, setBody] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const id = React.useId();
  const remaining = MAX - body.length;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!body.trim()) return;
        setPending(true);
        const ok = await onSubmit(body);
        setPending(false);
        if (ok) setBody("");
      }}
      className="space-y-2"
    >
      <label htmlFor={id} className="sr-only">
        {placeholder}
      </label>
      <Textarea
        id={id}
        value={body}
        maxLength={MAX}
        autoFocus={autoFocus}
        onChange={(e) => setBody(e.target.value)}
        placeholder={placeholder}
        rows={3}
        className="text-base sm:text-sm"
      />
      <div className="flex items-center justify-end gap-2">
        <span
          className={cn(
            "mr-auto text-xs tabular-nums",
            remaining < 50 ? "text-danger" : "text-muted"
          )}
        >
          {remaining}
        </span>
        {onCancel && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="rounded-full"
            onClick={onCancel}
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          size="sm"
          className="rounded-full"
          disabled={pending || !body.trim()}
        >
          {pending ? "Posting..." : "Post"}
        </Button>
      </div>
    </form>
  );
}

export function EpisodeThread({
  titleId,
  episode,
  comments,
  viewerId,
  viewerIsAdmin,
  spoilerGate,
}: EpisodeThreadProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [revealed, setRevealed] = React.useState(!spoilerGate);
  const [replyTo, setReplyTo] = React.useState<string | null>(null);

  const roots = comments.filter((c) => !c.parentId);
  const replies = (id: string) => comments.filter((c) => c.parentId === id);

  async function post(body: string, parentId: string | null): Promise<boolean> {
    return new Promise((resolve) => {
      requireAuth(async () => {
        const res = await postEpisodeCommentAction({
          titleId,
          episode,
          body,
          parentId,
        });
        if (!res.success) {
          toast({ title: res.error || "Couldn't post", type: "danger" });
          resolve(false);
          return;
        }
        setReplyTo(null);
        router.refresh();
        resolve(true);
      });
      if (!viewerId) resolve(false);
    });
  }

  async function remove(commentId: string) {
    const res = await deleteEpisodeCommentAction({ commentId });
    if (!res.success) {
      toast({ title: res.error || "Couldn't delete", type: "danger" });
      return;
    }
    toast({ title: "Comment deleted", type: "success" });
    router.refresh();
  }

  const renderComment = (c: EpisodeComment, isReply = false) => (
    <article key={c.id} className={cn("flex gap-3", isReply && "ml-10")}>
      <Link
        href={`/u/${c.username}`}
        aria-label={c.displayName || c.username}
        className="shrink-0"
      >
        <UserAvatar
          name={c.displayName || c.username}
          username={c.username}
          avatarColor={c.avatarColor}
          size="sm"
        />
      </Link>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <Link
            href={`/u/${c.username}`}
            className="text-text text-sm font-semibold hover:underline"
          >
            {c.displayName || c.username}
          </Link>
          <time dateTime={c.createdAt} className="text-muted text-xs">
            {new Date(c.createdAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })}
          </time>
        </div>
        <p className="text-text-soft text-sm break-words whitespace-pre-wrap">
          {c.body}
        </p>
        <div className="flex items-center gap-1">
          {!isReply && (
            <button
              type="button"
              onClick={() =>
                requireAuth(() => setReplyTo(replyTo === c.id ? null : c.id))
              }
              className="text-muted hover:text-text focus-visible:ring-ring inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-xs font-semibold focus:outline-none focus-visible:ring-2"
            >
              <Reply aria-hidden="true" className="h-3.5 w-3.5" /> Reply
            </button>
          )}
          {viewerId && (viewerId === c.userId || viewerIsAdmin) && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Delete this comment?")) void remove(c.id);
              }}
              className="text-muted hover:text-danger focus-visible:ring-ring inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-xs font-semibold focus:outline-none focus-visible:ring-2"
            >
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" /> Delete
            </button>
          )}
        </div>
        {replyTo === c.id && (
          <Composer
            autoFocus
            placeholder={`Reply to ${c.displayName || c.username}`}
            onSubmit={(body) => post(body, c.id)}
            onCancel={() => setReplyTo(null)}
          />
        )}
      </div>
    </article>
  );

  return (
    <div className="space-y-6">
      <div className="glass rounded-[var(--radius-card)] border p-4">
        {viewerId ? (
          <Composer
            placeholder={`Talk about episode ${episode}`}
            onSubmit={(b) => post(b, null)}
          />
        ) : (
          <p className="text-text-secondary text-sm">
            <Link
              href="/login"
              className="text-accent-fg font-semibold hover:underline"
            >
              Log in
            </Link>{" "}
            to join the discussion.
          </p>
        )}
      </div>

      {!revealed ? (
        <div className="glass flex flex-col items-center gap-3 rounded-[var(--radius-card)] border p-8 text-center">
          <EyeOff aria-hidden="true" className="text-muted h-6 w-6" />
          <p className="text-text text-sm font-semibold">
            This thread has spoilers for episode {episode}.
          </p>
          <p className="text-text-secondary text-xs">
            You haven&apos;t checked in this episode yet.
          </p>
          <Button
            variant="secondary"
            className="rounded-full"
            onClick={() => setRevealed(true)}
          >
            Show {comments.length}{" "}
            {comments.length === 1 ? "comment" : "comments"}
          </Button>
        </div>
      ) : roots.length === 0 ? (
        <p className="text-muted py-8 text-center text-sm">
          No comments yet. Start the conversation.
        </p>
      ) : (
        <div className="space-y-5">
          {roots.map((c) => (
            <div key={c.id} className="space-y-4">
              {renderComment(c)}
              {replies(c.id).map((r) => renderComment(r, true))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
