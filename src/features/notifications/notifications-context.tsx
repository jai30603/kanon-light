"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/toast";
import { SessionUser } from "@/lib/types";
import { NotificationItem } from "./queries";
import { logger } from "@/lib/logger";
import {
  getNotificationsAction,
  markNotificationAsReadAction,
  markAllNotificationsAsReadAction,
  getUnreadCountAction,
} from "./actions";

export interface NotificationsContextType {
  unreadCount: number;
  notifications: NotificationItem[];
  isLoading: boolean;
  hasMore: boolean;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  loadMore: () => Promise<void>;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  refresh: () => Promise<void>;
  activeConversationId: string | null;
  setActiveConversationId: (convId: string | null) => void;
}

const NotificationsContext =
  React.createContext<NotificationsContextType | null>(null);

export function useNotifications() {
  const ctx = React.useContext(NotificationsContext);
  if (!ctx) {
    throw new Error(
      "useNotifications must be used within a NotificationsProvider"
    );
  }
  return ctx;
}

export interface NotificationsProviderProps {
  children: React.ReactNode;
  currentUser?: SessionUser | null;
}

export function NotificationsProvider({
  children,
  currentUser,
}: NotificationsProviderProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [isOpen, setIsOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(
    []
  );
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isInitialLoaded, setIsInitialLoaded] = React.useState(false);
  const [activeConversationId, setActiveConversationIdState] = React.useState<
    string | null
  >(null);
  const activeConversationIdRef = React.useRef<string | null>(null);

  const setActiveConversationId = React.useCallback((convId: string | null) => {
    setActiveConversationIdState(convId);
    activeConversationIdRef.current = convId;
  }, []);

  // 1. Initial unread count fetch & light polling fallback
  React.useEffect(() => {
    let isMounted = true;

    if (!currentUser) {
      return;
    }

    async function fetchCount() {
      if (
        typeof document !== "undefined" &&
        document.visibilityState !== "visible"
      ) {
        return;
      }
      const res = await getUnreadCountAction();
      if ((res as { code?: string }).code === "suspended") {
        router.replace("/suspended");
        return;
      }
      if (isMounted && res.success && res.data) {
        setUnreadCount(res.data.unreadCount);
      }
    }

    // Immediate initial fetch
    fetchCount();

    // Light refresh when tab becomes visible and every 60s while visible
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchCount();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    const interval = setInterval(fetchCount, 60000);

    return () => {
      isMounted = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearInterval(interval);
    };
  }, [currentUser, router]);

  // 2. Fetch notifications list when inbox opens
  const refresh = React.useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    try {
      const res = await getNotificationsAction({ limit: 20 });
      if ((res as { code?: string }).code === "suspended") {
        router.replace("/suspended");
        return;
      }
      if (res.success && res.data) {
        setNotifications(res.data.notifications);
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
        setUnreadCount(res.data.unreadCount);
        setIsInitialLoaded(true);
      }
    } catch (err) {
      logger.error("Failed to load notifications", err);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser, router]);

  const handleSetIsOpen = React.useCallback(
    (open: boolean) => {
      setIsOpen(open);
      if (open && currentUser && !isInitialLoaded) {
        refresh();
      }
    },
    [currentUser, isInitialLoaded, refresh]
  );

  // 3. Load more pagination
  const loadMore = React.useCallback(async () => {
    if (!currentUser || isLoading || !hasMore || !nextCursor) return;
    setIsLoading(true);
    try {
      const res = await getNotificationsAction({
        cursor: nextCursor,
        limit: 20,
      });
      if ((res as { code?: string }).code === "suspended") {
        router.replace("/suspended");
        return;
      }
      if (res.success && res.data) {
        setNotifications((prev) => [...prev, ...res.data!.notifications]);
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
      }
    } catch (err) {
      logger.error("Failed to load more notifications", err);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser, isLoading, hasMore, nextCursor, router]);

  // 4. Mark single notification as read
  const markAsRead = React.useCallback(async (notificationId: string) => {
    // Optimistic update
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));

    try {
      await markNotificationAsReadAction({ notificationId });
    } catch (err) {
      logger.error("Failed to mark notification as read", err);
    }
  }, []);

  // 5. Mark all as read
  const markAllAsRead = React.useCallback(async () => {
    // Optimistic update
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);

    try {
      await markAllNotificationsAsReadAction();
    } catch (err) {
      logger.error("Failed to mark all notifications as read", err);
    }
  }, []);

  // 6. Supabase Realtime Subscription
  React.useEffect(() => {
    if (!currentUser?.id) return;

    const supabase = createClient();
    const channelName = `realtime-notifications:${currentUser.id}`;
    const filter = `recipient_id=eq.${currentUser.id}`;

    logger.info(
      "Realtime Notifications",
      `Setting up subscription on channel "${channelName}" with filter "${filter}"`
    );

    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter,
        },
        async (payload) => {
          logger.info(
            "[Realtime Notifications] Received INSERT event payload",
            payload
          );

          // (a) Immediately increment unread count
          setUnreadCount((prev) => prev + 1);

          // (b) Fetch latest notification details for rich toast
          try {
            const res = await getNotificationsAction({ limit: 1 });
            logger.info(
              "[Realtime Notifications] Fetched latest notification details",
              res
            );

            if (res.success && res.data && res.data.notifications.length > 0) {
              const latest = res.data.notifications[0];

              // Prepend to current inbox list if open
              setNotifications((prev) => [
                latest,
                ...prev.filter((n) => n.id !== latest.id),
              ]);

              // Construct toast title & description per type
              let toastTitle = "New Notification";
              let toastDesc = "";
              let onClick = () => {};

              const actorName =
                latest.actor?.displayName ||
                latest.actor?.username ||
                "Someone";

              switch (latest.type) {
                case "follow_request":
                  toastTitle = "Follow Request";
                  toastDesc = `${actorName} requested to follow you.`;
                  onClick = () => {
                    router.push(`/u/${currentUser.username}`);
                  };
                  break;

                case "new_follower":
                  toastTitle = "New Follower";
                  toastDesc = `${actorName} started following you.`;
                  onClick = () => {
                    if (latest.actor?.username) {
                      router.push(`/u/${latest.actor.username}`);
                    }
                  };
                  break;

                case "follow_accepted":
                  toastTitle = "Follow Request Accepted";
                  toastDesc = `${actorName} accepted your follow request.`;
                  onClick = () => {
                    if (latest.actor?.username) {
                      router.push(`/u/${latest.actor.username}`);
                    }
                  };
                  break;

                case "review_like":
                  toastTitle = "Review Liked";
                  toastDesc = `${actorName} liked your review${latest.title ? ` of ${latest.title.title}` : ""}.`;
                  onClick = () => {
                    if (latest.title?.slug) {
                      router.push(`/title/${latest.title.slug}`);
                    }
                  };
                  break;

                case "post_like":
                  toastTitle = "Post Liked";
                  toastDesc = `${actorName} liked your post on Kanongram.`;
                  onClick = () => {
                    router.push("/kanongram");
                  };
                  break;

                case "comment":
                  toastTitle = "New Comment";
                  toastDesc = `${actorName} commented on your ${latest.collectionId ? "collection" : "review"}.`;
                  onClick = () => {
                    if (latest.linkUrl) {
                      router.push(latest.linkUrl);
                    }
                  };
                  break;

                case "reply":
                  toastTitle = "New Reply";
                  toastDesc = `${actorName} replied to your comment.`;
                  onClick = () => {
                    if (latest.linkUrl) {
                      router.push(latest.linkUrl);
                    }
                  };
                  break;

                case "message": {
                  // Suppress toast if the incoming message belongs to the conversation currently open and visible in ChatHub
                  if (
                    latest.conversationId &&
                    latest.conversationId === activeConversationIdRef.current
                  ) {
                    return;
                  }
                  const isMsgRequest = Boolean(
                    latest.isMessageRequest ||
                    latest.linkUrl?.includes("view=requests")
                  );
                  toastTitle = isMsgRequest ? "Message Request" : "New Message";
                  toastDesc = isMsgRequest
                    ? `${actorName} sent you a message request.`
                    : `${actorName} sent you a message.`;
                  onClick = () => {
                    if (latest.linkUrl) {
                      router.push(latest.linkUrl);
                    } else if (latest.conversationId) {
                      router.push(`/kanongram?chat=${latest.conversationId}`);
                    } else {
                      router.push("/kanongram");
                    }
                  };
                  break;
                }
              }

              toast({
                title: toastTitle,
                description: toastDesc,
                type: "info",
                onClick,
              });
            }
          } catch (err) {
            logger.error(
              "[Realtime Notifications] Payload resolution error",
              err
            );
          }
        }
      )
      .subscribe((status, err) => {
        logger.info(
          `[Realtime Notifications] Channel "${channelName}" status:`,
          { status, error: err }
        );
      });

    return () => {
      logger.info(
        "Realtime Notifications",
        `Cleaning up channel "${channelName}"`
      );
      supabase.removeChannel(channel);
    };
  }, [currentUser?.id, currentUser?.username, router, toast]);

  return (
    <NotificationsContext.Provider
      value={{
        unreadCount,
        notifications,
        isLoading,
        hasMore,
        isOpen,
        setIsOpen: handleSetIsOpen,
        loadMore,
        markAsRead,
        markAllAsRead,
        refresh,
        activeConversationId,
        setActiveConversationId,
      }}
    >
      {children}
    </NotificationsContext.Provider>
  );
}
