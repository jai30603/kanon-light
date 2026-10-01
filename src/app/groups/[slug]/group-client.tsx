"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  GroupDetail,
  GroupMemberItem,
  GroupPostItem,
  PaginatedResult,
} from "@/features/groups/queries";
import {
  joinGroupAction,
  leaveGroupAction,
  deleteGroupAction,
  removeMemberAction,
  createGroupPostAction,
  deleteGroupPostAction,
} from "@/features/groups/actions";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { GroupPostCard } from "@/components/feed/group-post-card";
import { JoinRequestsDialog } from "@/components/groups/join-requests-dialog";
import {
  Globe,
  Lock,
  Users,
  MessageSquare,
  Send,
  Loader2,
  Trash2,
  Clock,
  LogOut,
  UserCheck,
  ShieldCheck,
  UserX,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface GroupClientProps {
  group: GroupDetail;
  initialFeed: PaginatedResult<GroupPostItem>;
  initialMembers: PaginatedResult<GroupMemberItem>;
  initialPendingRequests: GroupMemberItem[];
  currentUserId: string | null;
}

export function GroupClient({
  group: initialGroup,
  initialFeed,
  initialMembers,
  initialPendingRequests,
  currentUserId,
}: GroupClientProps) {
  const router = useRouter();
  const [group, setGroup] = React.useState<GroupDetail>(initialGroup);
  const [activeTab, setActiveTab] = React.useState<"discussion" | "members">(
    "discussion"
  );

  // Membership & Owner state
  const isOwner = currentUserId ? group.owner.id === currentUserId : false;
  const isAcceptedMember = group.viewerMembership?.status === "accepted";
  const isPendingMember = group.viewerMembership?.status === "pending";

  const [isJoining, setIsJoining] = React.useState(false);
  const [isLeaving, setIsLeaving] = React.useState(false);
  const [isDeletingGroup, setIsDeletingGroup] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);

  // Join Requests Dialog (Owner Only)
  const [pendingRequests, setPendingRequests] = React.useState<
    GroupMemberItem[]
  >(initialPendingRequests);
  const [isJoinRequestsOpen, setIsJoinRequestsOpen] = React.useState(false);

  // Discussion Post Composer State
  const [postTitle, setPostTitle] = React.useState("");
  const [postBody, setPostBody] = React.useState("");
  const [isPosting, setIsPosting] = React.useState(false);
  const [postError, setPostError] = React.useState<string | null>(null);

  // Discussion Feed State
  const [posts, setPosts] = React.useState<GroupPostItem[]>(initialFeed.items);

  // Members State
  const [members, setMembers] = React.useState<GroupMemberItem[]>(
    initialMembers.items
  );
  const [removingMemberId, setRemovingMemberId] = React.useState<string | null>(
    null
  );

  // Handle Joining
  const handleJoin = async () => {
    if (!currentUserId) {
      router.push(`/login?next=${encodeURIComponent(`/groups/${group.slug}`)}`);
      return;
    }

    setIsJoining(true);
    setActionError(null);
    try {
      const res = await joinGroupAction({ groupId: group.id });
      if (!res.success || !res.data) {
        setActionError(res.error || "Failed to join group.");
      } else {
        const isAccepted = res.data.status === "accepted";
        setGroup((prev) => ({
          ...prev,
          memberCount: isAccepted ? prev.memberCount + 1 : prev.memberCount,
          isGated: !isAccepted && !prev.isPublic,
          viewerMembership: {
            role: res.data!.role,
            status: res.data!.status,
          },
        }));
        router.refresh();
      }
    } catch {
      setActionError("An unexpected error occurred.");
    } finally {
      setIsJoining(false);
    }
  };

  // Handle Leaving
  const handleLeave = async () => {
    if (isOwner) {
      alert(
        "Group owners cannot leave their own group. You can delete the group instead."
      );
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to leave this group?"
    );
    if (!confirmed) return;

    setIsLeaving(true);
    setActionError(null);
    try {
      const res = await leaveGroupAction({ groupId: group.id });
      if (!res.success) {
        setActionError(res.error || "Failed to leave group.");
      } else {
        setGroup((prev) => ({
          ...prev,
          memberCount: Math.max(1, prev.memberCount - 1),
          isGated: !prev.isPublic,
          viewerMembership: null,
        }));
        router.refresh();
      }
    } catch {
      setActionError("An unexpected error occurred.");
    } finally {
      setIsLeaving(false);
    }
  };

  // Handle Delete Group (Owner only)
  const handleDeleteGroup = async () => {
    if (!isOwner) return;
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${group.name}"? This action cannot be undone.`
    );
    if (!confirmed) return;

    setIsDeletingGroup(true);
    try {
      const res = await deleteGroupAction({ groupId: group.id });
      if (res.success) {
        router.push("/kanongram");
      } else {
        setActionError(res.error || "Failed to delete group.");
      }
    } catch {
      setActionError("An unexpected error occurred.");
    } finally {
      setIsDeletingGroup(false);
    }
  };

  // Handle Create Group Post
  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postBody.trim()) {
      setPostError("Please write something for your post.");
      return;
    }

    setIsPosting(true);
    setPostError(null);
    try {
      const res = await createGroupPostAction({
        groupId: group.id,
        postTitle: postTitle.trim() || undefined,
        body: postBody.trim(),
      });

      if (!res.success || !res.data) {
        setPostError(res.error || "Failed to create post.");
      } else {
        setPostTitle("");
        setPostBody("");
        router.refresh();
      }
    } catch {
      setPostError("An unexpected error occurred.");
    } finally {
      setIsPosting(false);
    }
  };

  // Handle Delete Group Post
  const handleDeletePost = async (postId: string) => {
    try {
      const res = await deleteGroupPostAction({ postId });
      if (res.success) {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
      }
    } catch (err) {
      console.error("Error deleting post:", err);
    }
  };

  // Handle Remove Member (Owner only)
  const handleRemoveMember = async (userId: string) => {
    if (!isOwner) return;
    const confirmed = window.confirm(
      "Are you sure you want to remove this member from the group?"
    );
    if (!confirmed) return;

    setRemovingMemberId(userId);
    try {
      const res = await removeMemberAction({ groupId: group.id, userId });
      if (res.success) {
        setMembers((prev) => prev.filter((m) => m.userId !== userId));
        setGroup((prev) => ({
          ...prev,
          memberCount: Math.max(1, prev.memberCount - 1),
        }));
      }
    } catch (err) {
      console.error("Error removing member:", err);
    } finally {
      setRemovingMemberId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Group Header Shell */}
      <div className="border-border bg-surface rounded-[var(--radius-panel)] border p-4 shadow-xs sm:p-6">
        {actionError && (
          <div className="border-danger/30 bg-danger/10 text-danger mb-4 flex items-center gap-2 rounded-[var(--radius-button)] border p-3 text-xs">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          {/* Group Cover: STRICT RULE — GeneratedCover seeded by group.id only */}
          <div className="mx-auto h-28 w-28 shrink-0 overflow-hidden rounded-[var(--radius-card)] shadow-md sm:mx-0 sm:h-32 sm:w-32">
            <GeneratedCover
              id={group.id}
              title={group.name}
              size="lg"
              aspectRatio="square"
              showTypeBadge={false}
              showDetails={false}
              className="h-full w-full object-cover"
            />
          </div>

          {/* Group Meta & Action Bar */}
          <div className="flex-1 space-y-3 text-center sm:text-left">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h1 className="font-heading text-text text-xl font-bold tracking-tight sm:text-2xl">
                  {group.name}
                </h1>

                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 font-mono text-xs sm:justify-start">
                  <span className="border-border/70 bg-surface-2 text-text-secondary inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px]">
                    {group.isPublic ? (
                      <>
                        <Globe className="h-3 w-3" />
                        <span>Public Club</span>
                      </>
                    ) : (
                      <>
                        <Lock className="text-amber h-3 w-3" />
                        <span>Private Club</span>
                      </>
                    )}
                  </span>

                  <span className="text-muted">
                    {group.memberCount}{" "}
                    {group.memberCount === 1 ? "member" : "members"}
                  </span>

                  <span className="text-muted">•</span>

                  <Link
                    href={`/u/${group.owner.username}`}
                    className="text-muted hover:text-text inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Owner:</span>
                    <span className="text-text font-semibold">
                      @{group.owner.username}
                    </span>
                  </Link>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2 sm:justify-end sm:pt-0">
                {isOwner ? (
                  <>
                    {!group.isPublic && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setIsJoinRequestsOpen(true)}
                        className="relative"
                      >
                        <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                        <span>Requests</span>
                        {pendingRequests.length > 0 && (
                          <span className="bg-primary text-background py-0.2 ml-1.5 rounded-full px-1.5 font-mono text-[10px] font-bold">
                            {pendingRequests.length}
                          </span>
                        )}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleDeleteGroup}
                      disabled={isDeletingGroup}
                      className="hover:border-danger/40 hover:text-danger"
                    >
                      {isDeletingGroup ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      <span className="ml-1">Delete Group</span>
                    </Button>
                  </>
                ) : isAcceptedMember ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleLeave}
                    disabled={isLeaving}
                    className="hover:border-danger/40 hover:text-danger"
                  >
                    {isLeaving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <LogOut className="h-3.5 w-3.5" />
                    )}
                    <span className="ml-1">Leave Group</span>
                  </Button>
                ) : isPendingMember ? (
                  <div className="border-border/60 bg-surface-2 text-muted inline-flex items-center gap-1.5 rounded-[var(--radius-button)] border px-3 py-1.5 font-mono text-xs">
                    <Clock className="text-amber h-3.5 w-3.5" />
                    <span>Join Request Pending</span>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleJoin}
                    disabled={isJoining}
                  >
                    {isJoining ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        <span>Joining...</span>
                      </>
                    ) : (
                      <>
                        <Users className="mr-1.5 h-3.5 w-3.5" />
                        <span>Join Group</span>
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>

            {/* Description */}
            {group.description && (
              <p className="text-text-secondary text-xs leading-relaxed sm:text-sm">
                {group.description}
              </p>
            )}
          </div>
        </div>

        {/* Navigation Tabs (Only when not gated) */}
        {!group.isGated && (
          <div className="border-border/70 mt-6 flex items-center gap-2 border-t pt-4">
            <button
              type="button"
              onClick={() => setActiveTab("discussion")}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-[var(--radius-button)] px-3.5 py-2 text-xs font-semibold transition-all",
                activeTab === "discussion"
                  ? "border-border bg-surface-2 text-text border shadow-xs"
                  : "text-muted hover:text-text hover:bg-surface-2/60 border border-transparent"
              )}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Discussion</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("members")}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-[var(--radius-button)] px-3.5 py-2 text-xs font-semibold transition-all",
                activeTab === "members"
                  ? "border-border bg-surface-2 text-text border shadow-xs"
                  : "text-muted hover:text-text hover:bg-surface-2/60 border border-transparent"
              )}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Members ({group.memberCount})</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. GATED VIEW: Private Group Gated Lock Screen */}
      {group.isGated ? (
        <div className="border-border bg-surface space-y-4 rounded-[var(--radius-panel)] border p-12 text-center shadow-xs">
          <div className="bg-surface-2 border-border/80 mx-auto flex h-14 w-14 items-center justify-center rounded-full border">
            <Lock className="text-amber h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-heading text-text text-lg font-bold">
              This is a private group
            </h2>
            <p className="text-muted mx-auto max-w-sm text-xs">
              Discussions and the member roster are private. Request to join
              this club to view and participate.
            </p>
          </div>
          <div className="pt-2">
            {isPendingMember ? (
              <div className="border-border bg-surface-2 text-muted inline-flex items-center gap-2 rounded-[var(--radius-button)] border px-4 py-2 text-xs font-semibold">
                <Clock className="text-amber h-4 w-4" />
                <span>Join Request Sent</span>
              </div>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleJoin}
                disabled={isJoining}
              >
                {isJoining ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    <span>Requesting...</span>
                  </>
                ) : (
                  <span>Request to Join</span>
                )}
              </Button>
            )}
          </div>
        </div>
      ) : (
        /* 3. NON-GATED CONTENT (Discussion & Members Tabs) */
        <div>
          {/* TAB 1: DISCUSSION */}
          {activeTab === "discussion" && (
            <div className="space-y-6">
              {/* Inline Discussion Composer (Accepted members & owner only) */}
              {isAcceptedMember || isOwner ? (
                <div className="border-border bg-surface rounded-[var(--radius-panel)] border p-4 shadow-xs sm:p-5">
                  <h3 className="font-heading text-text mb-3 text-sm font-bold">
                    Start a Discussion
                  </h3>

                  {postError && (
                    <div className="border-danger/30 bg-danger/10 text-danger mb-3 rounded-[var(--radius-button)] border p-2.5 text-xs">
                      {postError}
                    </div>
                  )}

                  <form onSubmit={handleCreatePost} className="space-y-3">
                    <Input
                      value={postTitle}
                      onChange={(e) => setPostTitle(e.target.value)}
                      placeholder="Discussion title (optional)"
                      maxLength={120}
                      className="text-sm"
                    />

                    <Textarea
                      value={postBody}
                      onChange={(e) => setPostBody(e.target.value)}
                      placeholder="Share recommendations, theories, or questions with the club..."
                      rows={3}
                      maxLength={2000}
                      required
                      className="text-sm"
                    />

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-muted font-mono text-[10px]">
                        {postBody.length}/2000
                      </span>

                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={isPosting || !postBody.trim()}
                      >
                        {isPosting ? (
                          <>
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                            <span>Posting...</span>
                          </>
                        ) : (
                          <>
                            <Send className="mr-1.5 h-3.5 w-3.5" />
                            <span>Post Discussion</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="border-border bg-surface-2/40 flex flex-col items-center justify-between gap-3 rounded-[var(--radius-card)] border p-4 text-center sm:flex-row sm:text-left">
                  <div className="text-xs">
                    <span className="text-text font-semibold">
                      Join this club to start discussions and reply!
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleJoin}
                    disabled={isJoining}
                  >
                    Join Club
                  </Button>
                </div>
              )}

              {/* Discussion Posts Feed */}
              {posts.length === 0 ? (
                <div className="border-border bg-surface space-y-3 rounded-[var(--radius-panel)] border p-12 text-center shadow-xs">
                  <div className="bg-surface-2 border-border/80 mx-auto flex h-12 w-12 items-center justify-center rounded-full border">
                    <MessageSquare className="text-muted h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-heading text-text text-base font-bold">
                      No discussions yet
                    </h3>
                    <p className="text-muted text-xs">
                      Be the first member to share a post or recommendation!
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {posts.map((post) => {
                    const canDelete =
                      isOwner ||
                      (currentUserId
                        ? post.author.id === currentUserId
                        : false);

                    return (
                      <GroupPostCard
                        key={post.id}
                        post={post}
                        groupSlug={group.slug}
                        canDelete={canDelete}
                        onDelete={handleDeletePost}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: MEMBERS */}
          {activeTab === "members" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {members.map((member) => {
                  const isMemberOwner = member.role === "owner";
                  const canRemove = isOwner && !isMemberOwner;
                  const isRemoving = removingMemberId === member.userId;

                  return (
                    <div
                      key={member.id}
                      className="border-border bg-surface flex items-center justify-between gap-3 rounded-[var(--radius-card)] border p-3.5 shadow-xs"
                    >
                      <Link
                        href={`/u/${member.username}`}
                        className="group flex min-w-0 items-center gap-3"
                      >
                        <UserAvatar
                          username={member.username}
                          avatarColor={member.avatarColor}
                          size="default"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-text group-hover:text-primary truncate text-xs font-semibold">
                              {member.displayName || member.username}
                            </span>
                            {isMemberOwner ? (
                              <span className="border-primary/40 bg-primary/10 text-primary py-0.2 inline-flex items-center gap-0.5 rounded px-1.5 font-mono text-[9px] font-bold">
                                <ShieldCheck className="h-2.5 w-2.5" />
                                <span>Owner</span>
                              </span>
                            ) : (
                              <span className="border-border/70 bg-surface-2 text-muted py-0.2 inline-flex items-center rounded px-1.5 font-mono text-[9px]">
                                Member
                              </span>
                            )}
                          </div>
                          <span className="text-muted block truncate font-mono text-[11px]">
                            @{member.username}
                          </span>
                        </div>
                      </Link>

                      {canRemove && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => handleRemoveMember(member.userId)}
                          disabled={isRemoving}
                          className="hover:border-danger/40 hover:text-danger h-7 px-2 text-xs"
                          title="Remove member from group"
                        >
                          {isRemoving ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <UserX className="h-3 w-3" />
                          )}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Join Requests Dialog for Private Group Owner */}
      {isOwner && !group.isPublic && (
        <JoinRequestsDialog
          open={isJoinRequestsOpen}
          onOpenChange={setIsJoinRequestsOpen}
          groupId={group.id}
          requests={pendingRequests}
          onRequestHandled={(userId, accepted) => {
            setPendingRequests((prev) =>
              prev.filter((r) => r.userId !== userId)
            );
            if (accepted) {
              setGroup((prev) => ({
                ...prev,
                memberCount: prev.memberCount + 1,
              }));
              router.refresh();
            }
          }}
        />
      )}
    </div>
  );
}
