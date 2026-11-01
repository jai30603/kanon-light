"use client";

import * as React from "react";
import { FeedPost } from "@/features/feed/queries";
import {
  togglePostLikeAction,
  deleteTextPostAction,
} from "@/features/feed/actions";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { UserAvatar } from "@/components/ui/avatar";
import { PostCardShell } from "./post-card-shell";
import { LikeButton } from "./like-button";
import { useToast } from "@/components/ui/toast";
import { useRequireAuth } from "@/hooks/use-require-auth";

export interface TextPostCardProps {
  post: FeedPost;
  currentUserId?: string | null;
  variant?: "default" | "compact";
  onDeleted?: (postId: string) => void;
}

export function TextPostCard({
  post,
  currentUserId,
  variant = "default",
  onDeleted,
}: TextPostCardProps) {
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const textPost = post.textPost;

  const [hasLiked, setHasLiked] = React.useState(
    textPost?.viewerHasLiked ?? false
  );
  const [likeCount, setLikeCount] = React.useState(textPost?.likeCount ?? 0);
  const [isLiking, setIsLiking] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const isOwner = currentUserId && post.author.id === currentUserId;

  if (variant === "compact") {
    return (
      <Link
        href={`/u/${post.author.username}`}
        className="border-border/60 bg-surface-2/60 hover:border-primary/50 hover:bg-surface-2 group flex w-full flex-col gap-1.5 rounded-xl border p-2.5 text-left transition-all"
      >
        <div className="flex items-center gap-2">
          <UserAvatar
            username={post.author.username}
            avatarColor={post.author.avatarColor || undefined}
            size="xs"
          />
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="text-text group-hover:text-accent-fg truncate text-xs font-semibold">
              {post.author.displayName || post.author.username}
            </span>
            <span className="text-muted font-mono text-[10px]">
              @{post.author.username}
            </span>
          </div>
        </div>
        <p className="text-text-secondary line-clamp-3 text-xs leading-relaxed whitespace-pre-wrap">
          {textPost?.body}
        </p>
      </Link>
    );
  }

  const handleLikeToggle = () => {
    if (isLiking) return;

    requireAuth(async () => {
      if (isOwner) {
        toast({
          title: "Action Not Allowed",
          description: "You cannot like your own post.",
          type: "danger",
        });
        return;
      }

      setIsLiking(true);
      const nextLiked = !hasLiked;
      setHasLiked(nextLiked);
      setLikeCount((prev: number) =>
        nextLiked ? prev + 1 : Math.max(0, prev - 1)
      );

      try {
        const res = await togglePostLikeAction({ postId: post.id });
        if (res.success && res.data) {
          setHasLiked(res.data.liked);
          setLikeCount(res.data.likeCount);
        } else {
          setHasLiked(!nextLiked);
          setLikeCount((prev: number) =>
            nextLiked ? Math.max(0, prev - 1) : prev + 1
          );
          toast({
            title: "Could not update like",
            description: res.error || "Please try again.",
            type: "danger",
          });
        }
      } catch {
        setHasLiked(!nextLiked);
        setLikeCount((prev: number) =>
          nextLiked ? Math.max(0, prev - 1) : prev + 1
        );
        toast({
          title: "Error",
          description: "Failed to update like. Please try again.",
          type: "danger",
        });
      } finally {
        setIsLiking(false);
      }
    });
  };

  const handleDelete = () => {
    if (!isOwner || isDeleting) return;
    if (!confirm("Are you sure you want to delete this post?")) return;

    requireAuth(async () => {
      setIsDeleting(true);
      try {
        const res = await deleteTextPostAction({ postId: post.id });
        if (res.success) {
          toast({
            title: "Post Deleted",
            description: "Your post has been removed.",
            type: "info",
          });
          onDeleted?.(post.id);
        } else {
          toast({
            title: "Could not delete post",
            description: res.error || "Please try again.",
            type: "danger",
          });
        }
      } catch {
        toast({
          title: "Error",
          description: "Failed to delete post. Please try again.",
          type: "danger",
        });
      } finally {
        setIsDeleting(false);
      }
    });
  };

  const footerExtra = (
    <div className="flex items-center gap-2">
      <LikeButton
        hasLiked={hasLiked}
        likeCount={likeCount}
        onToggle={handleLikeToggle}
        disabled={isLiking || Boolean(isOwner)}
        ariaLabel={hasLiked ? "Unlike post" : "Like post"}
      />

      {isOwner && (
        <button
          type="button"
          onClick={handleDelete}
          disabled={isDeleting}
          className="text-muted hover:text-danger hover:bg-danger/10 flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-colors"
          aria-label="Delete post"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Delete</span>
        </button>
      )}
    </div>
  );

  return (
    <PostCardShell
      postId={post.id}
      shareUrl={`/u/${post.author.username}`}
      author={post.author}
      createdAt={post.createdAt}
      postType="text_post"
      footerExtra={footerExtra}
      socialProof={post.socialProof}
    >
      <p className="text-text text-sm leading-relaxed whitespace-pre-wrap sm:text-base">
        {textPost?.body}
      </p>
    </PostCardShell>
  );
}
