"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useNotifications } from "@/features/notifications/notifications-context";
import { NotificationItem } from "@/features/notifications/queries";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Bell,
  CheckCheck,
  UserPlus,
  UserCheck,
  Heart,
  MessageSquare,
  MessageSquarePlus,
  Loader2,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

function formatRelativeTime(date: Date): string {
  const diffMs = Date.now() - new Date(date).getTime();
  const diffMins = Math.floor(diffMs / (60 * 1000));
  const diffHours = Math.floor(diffMs / (60 * 60 * 1000));
  const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export interface NotificationBellProps {
  currentUsername: string;
}

export function NotificationBell({ currentUsername }: NotificationBellProps) {
  const router = useRouter();
  const {
    unreadCount,
    notifications,
    isOpen,
    setIsOpen,
    isLoading,
    hasMore,
    loadMore,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  const handleNotificationClick = async (n: NotificationItem) => {
    if (!n.isRead) {
      await markAsRead(n.id);
    }
    setIsOpen(false);

    switch (n.type) {
      case "taste_matches":
        router.push("/taste");
        break;
      case "follow_request":
        router.push(`/u/${currentUsername}`);
        break;
      case "new_follower":
      case "follow_accepted":
        if (n.actor?.username) {
          router.push(`/u/${n.actor.username}`);
        }
        break;
      case "review_like":
        if (n.title?.slug) {
          router.push(`/title/${n.title.slug}`);
        }
        break;
      case "post_like":
        router.push("/kanongram");
        break;
      case "club_reply":
        router.push(n.linkUrl || "/kanongram/clubs");
        break;
      case "comment":
      case "reply":
        if (n.linkUrl) {
          router.push(n.linkUrl);
        } else if (n.collectionId) {
          router.push(`/collections/${n.collectionId}`);
        } else if (n.title?.slug) {
          router.push(`/title/${n.title.slug}`);
        }
        break;
      case "message":
        if (n.linkUrl) {
          router.push(n.linkUrl);
        } else if (n.conversationId) {
          router.push(`/kanongram?chat=${n.conversationId}`);
        } else {
          router.push("/kanongram");
        }
        break;
    }
  };

  const badgeText = unreadCount > 9 ? "9+" : String(unreadCount);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Notifications ${unreadCount > 0 ? `(${unreadCount} unread)` : ""}`}
          className="border-border bg-surface-2 text-text-secondary hover:bg-elevated hover:text-text focus-visible:ring-ring relative flex h-9 min-h-[36px] w-9 min-w-[36px] cursor-pointer items-center justify-center rounded-full border transition-all focus-visible:ring-2 focus-visible:outline-none"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="bg-primary text-primary-foreground absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[9px] font-extrabold shadow-sm">
              {badgeText}
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="border-border bg-elevated w-[340px] max-w-[calc(100vw-32px)] overflow-hidden rounded-2xl p-0 shadow-2xl sm:w-[380px]"
      >
        {/* Inbox Header */}
        <div className="border-border flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <h3 className="font-heading text-text text-sm font-bold">
              Notifications
            </h3>
            {unreadCount > 0 && (
              <span className="bg-accent-soft text-accent-fg border-accent-fg/30 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold">
                {unreadCount} new
              </span>
            )}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllAsRead()}
              className="text-accent-fg hover:text-accent-fg/80 flex cursor-pointer items-center gap-1 text-[11px] font-semibold transition-colors focus:outline-none"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark all as read</span>
            </button>
          )}
        </div>

        {/* Notifications List */}
        <div className="divide-border/60 max-h-[380px] divide-y overflow-y-auto">
          {isLoading && notifications.length === 0 ? (
            <div className="flex items-center justify-center p-8">
              <Loader2 className="text-accent-fg h-5 w-5 animate-spin" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-8 text-center">
              <Bell className="text-muted/50 mx-auto mb-2.5 h-7 w-7" />
              <p className="text-text text-xs font-semibold">
                No notifications yet
              </p>
              <p className="text-muted mt-0.5 text-[11px]">
                When someone follows you or likes your review, you will see it
                here.
              </p>
            </div>
          ) : (
            notifications.map((n) => {
              const actorName =
                n.actor?.displayName || n.actor?.username || "Someone";
              const isMsgRequest =
                n.type === "message" &&
                Boolean(
                  n.isMessageRequest || n.linkUrl?.includes("view=requests")
                );

              return (
                <div
                  key={n.id}
                  onClick={() => handleNotificationClick(n)}
                  className={cn(
                    "hover:bg-surface-2/80 flex cursor-pointer items-start gap-3 p-3.5 transition-colors",
                    !n.isRead && "bg-primary/[0.04]"
                  )}
                >
                  {/* Actor Avatar with Type Badge Overlay */}
                  <div className="relative shrink-0">
                    {n.type === "taste_matches" ? (
                      <div className="bg-primary/10 border-primary/30 text-accent-fg flex h-8 w-8 items-center justify-center rounded-full border">
                        <Sparkles className="h-4 w-4" />
                      </div>
                    ) : (
                      <>
                        <UserAvatar
                          username={n.actor?.username}
                          avatarColor={n.actor?.avatarColor}
                          size="sm"
                        />
                        <div
                          className={cn(
                            "border-surface absolute -right-1 -bottom-1 flex h-4 w-4 items-center justify-center rounded-full border shadow-xs",
                            n.type === "follow_request" &&
                              "bg-amber text-black",
                            n.type === "follow_accepted" &&
                              "bg-cyan text-black",
                            n.type === "new_follower" &&
                              "bg-primary text-black",
                            (n.type === "review_like" ||
                              n.type === "post_like") &&
                              "bg-rose text-white",
                            (n.type === "comment" ||
                              n.type === "reply" ||
                              n.type === "club_reply" ||
                              (n.type === "message" && !isMsgRequest)) &&
                              "bg-cyan text-black",
                            n.type === "message" &&
                              isMsgRequest &&
                              "bg-amber text-black"
                          )}
                        >
                          {n.type === "follow_request" && (
                            <UserPlus className="h-2.5 w-2.5" />
                          )}
                          {n.type === "follow_accepted" && (
                            <UserCheck className="h-2.5 w-2.5" />
                          )}
                          {n.type === "new_follower" && (
                            <UserPlus className="h-2.5 w-2.5" />
                          )}
                          {(n.type === "review_like" ||
                            n.type === "post_like") && (
                            <Heart className="h-2.5 w-2.5 fill-current" />
                          )}
                          {(n.type === "comment" ||
                            n.type === "reply" ||
                            n.type === "club_reply" ||
                            (n.type === "message" && !isMsgRequest)) && (
                            <MessageSquare className="h-2.5 w-2.5" />
                          )}
                          {n.type === "message" && isMsgRequest && (
                            <MessageSquarePlus className="h-2.5 w-2.5" />
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Message Content */}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    {n.type === "taste_matches" ? (
                      <p className="text-text text-xs leading-snug font-medium">
                        You have new Taste Circle matches
                      </p>
                    ) : (
                      <p className="text-text text-xs leading-snug">
                        <span className="font-semibold">{actorName}</span>{" "}
                        {n.type === "follow_request" && (
                          <span>requested to follow your private profile.</span>
                        )}
                        {n.type === "follow_accepted" && (
                          <span>accepted your follow request.</span>
                        )}
                        {n.type === "new_follower" && (
                          <span>started following you.</span>
                        )}
                        {n.type === "club_reply" && (
                          <span>
                            replied to your post
                            {n.clubName ? (
                              <>
                                {" in "}
                                <span className="font-semibold">
                                  {n.clubName}
                                </span>
                              </>
                            ) : null}
                            .
                          </span>
                        )}
                        {n.type === "review_like" && (
                          <span>
                            liked your review of{" "}
                            <span className="text-accent-fg font-medium">
                              {n.title?.title || "a title"}
                            </span>
                            .
                          </span>
                        )}
                        {n.type === "post_like" && (
                          <span>liked your post on Kanongram.</span>
                        )}
                        {n.type === "comment" && (
                          <span>
                            commented on your{" "}
                            {n.collectionId ? "collection" : "review"}.
                          </span>
                        )}
                        {n.type === "reply" && (
                          <span>replied to your comment.</span>
                        )}
                        {n.type === "message" && (
                          <span>
                            {isMsgRequest
                              ? "sent you a message request."
                              : "sent you a message."}
                          </span>
                        )}
                      </p>
                    )}

                    <span className="text-muted block font-mono text-[10px]">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </div>

                  {/* Unread indicator */}
                  {!n.isRead && (
                    <div className="bg-primary mt-1.5 h-2 w-2 shrink-0 rounded-full" />
                  )}
                </div>
              );
            })
          )}

          {/* Load More Button */}
          {hasMore && (
            <div className="border-border border-t p-2 text-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  loadMore();
                }}
                disabled={isLoading}
                className="w-full text-xs"
              >
                {isLoading ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : null}
                <span>Load earlier notifications</span>
              </Button>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
