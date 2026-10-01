"use client";

import * as React from "react";
import { PostCardShell } from "./post-card-shell";
import { GroupPostItem } from "@/features/groups/queries";
import { Trash2, Loader2, MessageSquare } from "lucide-react";

export interface GroupPostCardProps {
  post: GroupPostItem;
  groupSlug: string;
  canDelete?: boolean;
  onDelete?: (postId: string) => Promise<void>;
}

export function GroupPostCard({
  post,
  groupSlug,
  canDelete = false,
  onDelete,
}: GroupPostCardProps) {
  const [isDeleting, setIsDeleting] = React.useState(false);

  const handleDelete = async () => {
    if (!onDelete || isDeleting) return;
    const confirmed = window.confirm(
      "Are you sure you want to delete this post?"
    );
    if (!confirmed) return;

    setIsDeleting(true);
    try {
      await onDelete(post.id);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <PostCardShell
      author={post.author}
      createdAt={post.createdAt}
      postType="group_post"
      footerExtra={
        <div className="flex items-center gap-2">
          <div className="text-muted flex items-center gap-1.5 font-mono text-[11px]">
            <MessageSquare className="h-3 w-3" />
            <span>Discussion</span>
          </div>
          {canDelete && onDelete && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="text-muted hover:text-danger flex cursor-pointer items-center gap-1 font-mono text-[11px] transition-colors disabled:opacity-50"
              title="Delete discussion post"
            >
              {isDeleting ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Trash2 className="h-3 w-3" />
              )}
              <span>Delete</span>
            </button>
          )}
        </div>
      }
      footerCta={{
        label: "Group Discussion",
        href: `/groups/${groupSlug}`,
      }}
    >
      <div className="space-y-2">
        {post.postTitle && (
          <h4 className="font-heading text-text text-sm font-bold sm:text-base">
            {post.postTitle}
          </h4>
        )}
        <p className="text-text/90 text-xs leading-relaxed whitespace-pre-wrap sm:text-sm">
          {post.body}
        </p>
      </div>
    </PostCardShell>
  );
}
