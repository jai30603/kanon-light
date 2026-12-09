"use client";

import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { ConversationSummary, ChatMessage } from "@/features/chats/queries";
import {
  sendMessageAction,
  markConversationReadAction,
  acceptMessageRequestAction,
  declineMessageRequestAction,
  leaveGroupChatAction,
  blockUserAction,
  unblockUserAction,
  getConversationMessagesAction,
  listConversationsAction,
  listMessageRequestsAction,
  getConversationAction,
} from "@/features/chats/actions";
import {
  subscribeToConversation,
  subscribeToUserChats,
} from "@/features/chats/realtime";
import { NewChatDialog } from "./new-chat-dialog";
import {
  MessageSquare,
  Users,
  Plus,
  Send,
  Loader2,
  MoreVertical,
  ShieldAlert,
  ArrowLeft,
  Check,
  X,
  UserX,
  LogOut,
  Sparkles,
  Search,
  UserCheck,
  AlertCircle,
  Flag,
} from "lucide-react";
import { ReportDialog } from "@/components/reports/report-dialog";
import { ReviewPostCard } from "@/components/feed/review-post-card";
import { TextPostCard } from "@/components/feed/text-post-card";
import { CollectionPostCard } from "@/components/feed/collection-post-card";
import { VerdictSharePostCard } from "@/components/feed/verdict-share-post-card";
import { BadgePostCard } from "@/components/feed/badge-post-card";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { motion } from "motion/react";
import {
  StaggerList,
  PressableCard,
  usePrefersReducedMotion,
} from "@/components/motion";
import { cn } from "@/lib/utils";
import { useNotifications } from "@/features/notifications/notifications-context";
import { logger } from "@/lib/logger";

export interface ChatHubProps {
  initialConversations: ConversationSummary[];
  initialRequests: ConversationSummary[];
  currentUserId?: string | null;
  initialActiveId?: string | null;
  initialSubTab?: "chats" | "requests";
}

export function ChatHub({
  initialConversations,
  initialRequests,
  currentUserId,
  initialActiveId,
  initialSubTab = "chats",
}: ChatHubProps) {
  const { toast } = useToast();
  const prefersReducedMotion = usePrefersReducedMotion();
  const { setActiveConversationId } = useNotifications();

  const [conversations, setConversations] =
    React.useState<ConversationSummary[]>(initialConversations);
  const [requests, setRequests] =
    React.useState<ConversationSummary[]>(initialRequests);
  const [activeTab, setActiveTab] = React.useState<"chats" | "requests">(
    initialSubTab || "chats"
  );
  const [activeConvId, setActiveConvId] = React.useState<string | null>(
    initialActiveId ||
      (initialConversations.length > 0 ? initialConversations[0].id : null)
  );

  const [prevInitialActiveId, setPrevInitialActiveId] =
    React.useState(initialActiveId);
  if (initialActiveId !== prevInitialActiveId) {
    setPrevInitialActiveId(initialActiveId);
    if (initialActiveId) {
      setActiveConvId(initialActiveId);
    }
  }

  const [prevInitialSubTab, setPrevInitialSubTab] =
    React.useState(initialSubTab);
  if (initialSubTab && initialSubTab !== prevInitialSubTab) {
    setPrevInitialSubTab(initialSubTab);
    setActiveTab(initialSubTab);
  }

  // Synchronize active conversation with notifications context to suppress duplicate toasts
  React.useEffect(() => {
    if (activeTab === "chats" && activeConvId) {
      setActiveConversationId(activeConvId);
    } else {
      setActiveConversationId(null);
    }
    return () => {
      setActiveConversationId(null);
    };
  }, [activeTab, activeConvId, setActiveConversationId]);

  const [activeConv, setActiveConv] =
    React.useState<ConversationSummary | null>(null);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = React.useState(false);
  const [messageInput, setMessageInput] = React.useState("");
  const [isSending, setIsSending] = React.useState(false);
  const [isNewChatOpen, setIsNewChatOpen] = React.useState(false);
  const [searchFilter, setSearchFilter] = React.useState("");
  const [reportingMessage, setReportingMessage] =
    React.useState<ChatMessage | null>(null);

  const messagesEndRef = React.useRef<HTMLDivElement | null>(null);
  const chatContainerRef = React.useRef<HTMLDivElement | null>(null);

  // 1. Subscribe to global user chats updates (Realtime + Polling)
  React.useEffect(() => {
    if (!currentUserId) return;

    const unsubscribe = subscribeToUserChats(currentUserId, async () => {
      try {
        const [convsRes, reqsRes] = await Promise.all([
          listConversationsAction(),
          listMessageRequestsAction(),
        ]);
        if (convsRes.success && convsRes.data) {
          setConversations(convsRes.data);
        }
        if (reqsRes.success && reqsRes.data) {
          setRequests(reqsRes.data);
        }
      } catch (err) {
        logger.error("Chats refresh error", err);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [currentUserId]);

  // 2. Fetch conversation details & messages whenever activeConvId changes
  React.useEffect(() => {
    if (!activeConvId || !currentUserId) {
      return;
    }

    let isMounted = true;
    const fetchConversationData = async () => {
      setIsLoadingMessages(true);
      try {
        const [convRes, msgsRes] = await Promise.all([
          getConversationAction(activeConvId),
          getConversationMessagesAction(activeConvId),
          markConversationReadAction(activeConvId),
        ]);
        if (!isMounted) return;
        if (convRes.success && convRes.data) {
          setActiveConv(convRes.data);
        } else if (!convRes.success) {
          setActiveConv(null);
        }
        if (msgsRes.success && msgsRes.data) {
          setMessages(msgsRes.data.messages);
        }
      } catch (err) {
        logger.error("Fetch conversation error", err);
      } finally {
        if (isMounted) setIsLoadingMessages(false);
      }
    };

    fetchConversationData();

    return () => {
      isMounted = false;
    };
  }, [activeConvId, currentUserId]);

  // 3. Realtime subscription for active conversation (with polling fallback)
  React.useEffect(() => {
    if (!activeConvId || !currentUserId) return;

    const unsubscribe = subscribeToConversation({
      conversationId: activeConvId,
      onNewMessage: (newMsg) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          // Find sender info from active conversation participants
          const sender = activeConv?.participants.find(
            (p) => p.userId === newMsg.senderId
          );
          const completeMsg: ChatMessage = {
            id: newMsg.id || `temp-${Date.now()}`,
            conversationId: activeConvId,
            senderId: newMsg.senderId || "",
            senderUsername: sender?.username || "user",
            senderDisplayName: sender?.displayName || null,
            senderAvatarColor: sender?.avatarColor || "text-primary",
            body: newMsg.body || "",
            createdAt: newMsg.createdAt || new Date().toISOString(),
          };
          return [...prev, completeMsg];
        });

        if (newMsg.senderId && newMsg.senderId !== currentUserId) {
          markConversationReadAction(activeConvId).catch((err) => {
            logger.error("Failed to mark conversation as read", err);
          });
        }
      },
      onPollingRefetch: async () => {
        // Polling fallback every 4s
        const res = await getConversationMessagesAction(activeConvId);
        if (res.success && res.data) {
          setMessages(res.data.messages);
          markConversationReadAction(activeConvId).catch((err) => {
            logger.error("Failed to mark conversation as read", err);
          });
        }
      },
    });

    return () => {
      unsubscribe();
    };
  }, [activeConvId, currentUserId, activeConv]);

  // Scroll to bottom on new messages
  React.useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = messageInput.trim();
    if (!trimmed || !activeConvId || isSending) return;

    setIsSending(true);
    try {
      const res = await sendMessageAction({
        conversationId: activeConvId,
        body: trimmed,
      });

      if (!res.success) {
        toast({
          title: "Message not sent",
          description: res.error || "Failed to send message.",
          type: "danger",
        });
        return;
      }

      setMessageInput("");

      // Optimistic message append
      if (res.data) {
        const optimisticMsg: ChatMessage = {
          id: res.data.messageId,
          conversationId: activeConvId,
          senderId: currentUserId || "",
          senderUsername: "you",
          senderDisplayName: null,
          senderAvatarColor: "text-primary",
          body: trimmed,
          createdAt: res.data.createdAt,
        };
        setMessages((prev) => {
          if (prev.some((m) => m.id === optimisticMsg.id)) return prev;
          return [...prev, optimisticMsg];
        });
      }
    } catch (err) {
      logger.error("chats/chat-hub", err);
      toast({
        title: "Error",
        description: "Failed to send message.",
        type: "danger",
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleAcceptRequest = async (convId: string) => {
    try {
      const res = await acceptMessageRequestAction(convId);
      if (!res.success) {
        toast({
          title: "Error",
          description: res.error || "Failed to accept request.",
          type: "danger",
        });
        return;
      }

      toast({ title: "Request Accepted", type: "success" });
      const acceptedItem = requests.find((r) => r.id === convId);
      setRequests((prev) => prev.filter((r) => r.id !== convId));
      if (acceptedItem) {
        setConversations((prev) => [
          { ...acceptedItem, myStatus: "accepted" },
          ...prev,
        ]);
      }
      setActiveTab("chats");
      setActiveConvId(convId);
    } catch (err) {
      logger.error("chats/chat-hub", err);
    }
  };

  const handleDeclineRequest = async (convId: string) => {
    try {
      const res = await declineMessageRequestAction(convId);
      if (!res.success) {
        toast({
          title: "Error",
          description: res.error || "Failed to decline request.",
          type: "danger",
        });
        return;
      }

      toast({ title: "Request Declined", type: "success" });
      setRequests((prev) => prev.filter((r) => r.id !== convId));
      if (activeConvId === convId) {
        setActiveConvId(null);
      }
    } catch (err) {
      logger.error("chats/chat-hub", err);
    }
  };

  const handleBlockUser = async (targetUserId: string) => {
    try {
      const res = await blockUserAction({ userId: targetUserId });
      if (!res.success) {
        toast({ title: "Error", description: res.error, type: "danger" });
        return;
      }

      toast({ title: "User Blocked", type: "success" });
      if (activeConv) {
        setActiveConv({
          ...activeConv,
          isBlocked: true,
          isBlockedByMe: true,
        });
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConv?.id
            ? { ...c, isBlocked: true, isBlockedByMe: true }
            : c
        )
      );
    } catch (err) {
      logger.error("chats/chat-hub", err);
    }
  };

  const handleUnblockUser = async (targetUserId: string) => {
    try {
      const res = await unblockUserAction({ userId: targetUserId });
      if (!res.success) {
        toast({ title: "Error", description: res.error, type: "danger" });
        return;
      }

      toast({ title: "User Unblocked", type: "success" });
      if (activeConv) {
        setActiveConv({
          ...activeConv,
          isBlocked: false,
          isBlockedByMe: false,
          isBlockedByThem: false,
        });
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConv?.id
            ? {
                ...c,
                isBlocked: false,
                isBlockedByMe: false,
                isBlockedByThem: false,
              }
            : c
        )
      );
    } catch (err) {
      logger.error("chats/chat-hub", err);
    }
  };

  const handleLeaveGroup = async (convId: string) => {
    try {
      const res = await leaveGroupChatAction(convId);
      if (!res.success) {
        toast({
          title: "Cannot leave",
          description: res.error,
          type: "danger",
        });
        return;
      }

      toast({ title: "Left Group Chat", type: "success" });
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      setActiveConvId(null);
    } catch (err) {
      logger.error("chats/chat-hub", err);
    }
  };

  const filteredConversations = React.useMemo(() => {
    const list = activeTab === "chats" ? conversations : requests;
    if (!searchFilter.trim()) return list;
    const q = searchFilter.toLowerCase();
    return list.filter((c) => {
      if (c.type === "group" && c.name?.toLowerCase().includes(q)) return true;
      if (c.otherParticipant?.username.toLowerCase().includes(q)) return true;
      if (c.otherParticipant?.displayName?.toLowerCase().includes(q))
        return true;
      return false;
    });
  }, [conversations, requests, activeTab, searchFilter]);

  if (!currentUserId) {
    return (
      <div className="glass flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed p-12 text-center shadow-[inset_0_1px_0_var(--glass-highlight)]">
        <div className="bg-surface-2 text-muted mb-3 flex h-12 w-12 items-center justify-center rounded-2xl">
          <MessageSquare className="h-6 w-6" />
        </div>
        <h3 className="font-heading text-text text-base font-bold">
          Sign In to Access Chats
        </h3>
        <p className="text-muted mt-1 max-w-sm text-xs">
          Connect directly with other fans, send direct messages, and chat in
          mutual-follow groups.
        </p>
        <Button asChild variant="primary" size="sm" className="mt-4">
          <Link href="/login">Sign In</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="glass grid h-[680px] grid-cols-1 overflow-hidden rounded-[var(--radius-card)] border shadow-[inset_0_1px_0_var(--glass-highlight)] md:grid-cols-[300px_1fr] lg:grid-cols-[340px_1fr]">
      {/* 1. LEFT COLUMN: CONVERSATION LIST */}
      <div
        className={cn(
          "border-border bg-surface flex flex-col border-r max-md:h-full",
          activeConvId ? "max-md:hidden" : "max-md:flex"
        )}
      >
        {/* Header & New Chat Button */}
        <div className="border-border flex items-center justify-between border-b p-3.5">
          <div className="flex items-center gap-2">
            <h2 className="font-heading text-text text-sm font-bold">
              Messages
            </h2>
            {requests.length > 0 && (
              <span className="border-accent-fg/40 bg-accent-soft text-accent-fg py-0.2 rounded-full px-2 font-mono text-[10px] font-bold">
                {requests.length} req
              </span>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsNewChatOpen(true)}
            className="h-8 gap-1 px-2.5 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New</span>
          </Button>
        </div>

        {/* Tab Switcher: Chats vs Requests */}
        <div className="border-border/70 border-b p-2">
          <div className="bg-surface-2 border-border/70 grid grid-cols-2 gap-1 rounded-full border p-1">
            <button
              type="button"
              onClick={() => setActiveTab("chats")}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-1 text-xs font-semibold transition-colors",
                activeTab === "chats"
                  ? "bg-surface text-text"
                  : "text-muted hover:text-text"
              )}
            >
              <span>Chats</span>
              {conversations.some((c) => c.isUnread) && (
                <span className="bg-primary h-1.5 w-1.5 rounded-full" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("requests")}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-1 text-xs font-semibold transition-colors",
                activeTab === "requests"
                  ? "bg-surface text-text"
                  : "text-muted hover:text-text"
              )}
            >
              <span>Requests</span>
              {requests.length > 0 && (
                <span className="border-accent-fg/40 bg-accent-soft text-accent-fg py-0.2 rounded-full px-1.5 font-mono text-[9px] font-bold">
                  {requests.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="border-border/60 border-b p-2.5">
          <div className="relative flex items-center">
            <Search className="text-muted pointer-events-none absolute left-2.5 h-3.5 w-3.5" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search conversations..."
              className="border-border bg-surface-2 text-text placeholder:text-muted focus:border-accent-fg w-full rounded-full border py-1.5 pr-3 pl-8 text-base focus:outline-none md:text-sm"
            />
          </div>
        </div>

        {/* Conversation Rows */}
        <div className="flex-1 space-y-1 overflow-y-auto p-1.5">
          {filteredConversations.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-muted text-xs">
                {activeTab === "chats"
                  ? "No conversations yet. Start a new message above!"
                  : "No pending message requests."}
              </p>
            </div>
          ) : (
            <StaggerList className="space-y-1">
              {filteredConversations.map((conv) => {
                const isSelected = activeConvId === conv.id;
                const isGroup = conv.type === "group";
                const isSuspendedUser =
                  !isGroup && Boolean(conv.otherParticipant?.isSuspended);
                const title = isGroup
                  ? conv.name || "Group Chat"
                  : isSuspendedUser
                    ? "Suspended user"
                    : conv.otherParticipant?.displayName ||
                      conv.otherParticipant?.username ||
                      "Direct Message";
                const subtitle = isGroup
                  ? `${conv.participants.length} members`
                  : isSuspendedUser
                    ? `@${conv.otherParticipant?.username} (Suspended)`
                    : `@${conv.otherParticipant?.username}`;

                return (
                  <PressableCard
                    key={conv.id}
                    hoverScale={1.01}
                    tapScale={0.98}
                    elevation={isSelected ? "sm" : "none"}
                    className="w-full rounded-xl"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveConvId(conv.id);
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between rounded-xl p-2.5 text-left transition-colors",
                        isSelected
                          ? "border-accent-fg/40 bg-accent-soft/30 border"
                          : "hover:bg-surface-2/60 border border-transparent"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {isGroup ? (
                          <div className="bg-accent-soft border-accent-fg/30 text-accent-fg flex h-9 w-9 shrink-0 items-center justify-center rounded-full border font-bold">
                            <Users className="h-4 w-4" />
                          </div>
                        ) : (
                          <UserAvatar
                            username={conv.otherParticipant?.username || "user"}
                            avatarColor={
                              conv.otherParticipant?.avatarColor ||
                              "text-primary"
                            }
                            size="default"
                          />
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-text truncate text-xs font-bold">
                              {title}
                            </span>
                            {conv.lastMessage && (
                              <span className="text-muted shrink-0 font-mono text-[10px]">
                                {new Date(
                                  conv.lastMessage.createdAt
                                ).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1 pt-0.5">
                            <p className="text-text-secondary truncate text-[11px]">
                              {conv.lastMessage
                                ? conv.lastMessage.body
                                : subtitle}
                            </p>
                            {conv.isUnread && (
                              <span className="bg-primary h-2 w-2 shrink-0 rounded-full" />
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  </PressableCard>
                );
              })}
            </StaggerList>
          )}
        </div>
      </div>

      {/* 2. RIGHT COLUMN: THREAD VIEW */}
      <div
        className={cn(
          "bg-surface-2/30 flex flex-col max-md:h-full",
          !activeConvId ? "max-md:hidden" : "max-md:flex"
        )}
      >
        {activeConv ? (
          <div className="flex h-full flex-col">
            {/* Thread Header */}
            <div className="border-border bg-surface flex items-center justify-between border-b px-4 py-3">
              <div className="flex items-center gap-3">
                {/* Mobile Back Button */}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setActiveConvId(null)}
                  className="h-8 w-8 p-0 md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>

                {activeConv.type === "group" ? (
                  <div className="bg-accent-soft border-accent-fg/30 text-accent-fg flex h-9 w-9 items-center justify-center rounded-full border font-bold">
                    <Users className="h-4 w-4" />
                  </div>
                ) : (
                  <UserAvatar
                    username={activeConv.otherParticipant?.username || "user"}
                    avatarColor={
                      activeConv.otherParticipant?.avatarColor || "text-primary"
                    }
                    size="default"
                  />
                )}

                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-text font-heading text-xs font-bold sm:text-sm">
                      {activeConv.type === "group"
                        ? activeConv.name
                        : activeConv.otherParticipant?.isSuspended
                          ? "Suspended user"
                          : activeConv.otherParticipant?.displayName ||
                            activeConv.otherParticipant?.username}
                    </span>
                    {activeConv.otherParticipant?.isSuspended &&
                      activeConv.type !== "group" && (
                        <span className="border-danger/40 bg-danger/15 text-danger py-0.2 rounded-full px-2 font-mono text-[9px] font-bold">
                          Suspended
                        </span>
                      )}
                    {activeConv.isBlocked && (
                      <span className="border-danger/40 bg-danger/15 text-danger py-0.2 rounded-full px-2 font-mono text-[9px] font-bold">
                        Blocked
                      </span>
                    )}
                  </div>
                  <span className="text-muted font-mono text-[10px]">
                    {activeConv.type === "group"
                      ? `${activeConv.participants.length} members`
                      : activeConv.otherParticipant?.isSuspended
                        ? `@${activeConv.otherParticipant?.username} (Suspended)`
                        : `@${activeConv.otherParticipant?.username}`}
                  </span>
                </div>
              </div>

              {/* Thread Options Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  {activeConv.type === "direct" &&
                    activeConv.otherParticipant && (
                      <>
                        <DropdownMenuItem asChild>
                          <Link
                            href={`/u/${activeConv.otherParticipant.username}`}
                          >
                            View Profile
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {activeConv.isBlockedByMe ? (
                          <DropdownMenuItem
                            onClick={() =>
                              handleUnblockUser(
                                activeConv.otherParticipant!.userId
                              )
                            }
                            className="text-accent-fg font-medium"
                          >
                            <UserCheck className="mr-2 h-3.5 w-3.5" />
                            Unblock User
                          </DropdownMenuItem>
                        ) : !activeConv.isBlocked ? (
                          <DropdownMenuItem
                            onClick={() =>
                              handleBlockUser(
                                activeConv.otherParticipant!.userId
                              )
                            }
                            className="text-danger font-medium"
                          >
                            <UserX className="mr-2 h-3.5 w-3.5" />
                            Block User
                          </DropdownMenuItem>
                        ) : null}
                      </>
                    )}

                  {activeConv.type === "group" && (
                    <>
                      {activeConv.myRole !== "owner" && (
                        <DropdownMenuItem
                          onClick={() => handleLeaveGroup(activeConv.id)}
                          className="text-danger font-medium"
                        >
                          <LogOut className="mr-2 h-3.5 w-3.5" />
                          Leave Group
                        </DropdownMenuItem>
                      )}
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Message Request Banner (If Pending) */}
            {activeConv.myStatus === "pending" && (
              <div className="border-border bg-surface border-b p-3.5 text-center">
                <p className="text-text-secondary text-xs">
                  <strong>@{activeConv.otherParticipant?.username}</strong>{" "}
                  wants to send you a direct message.
                </p>
                <div className="mt-2.5 flex items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => handleAcceptRequest(activeConv.id)}
                    className="gap-1 text-xs"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Accept</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleDeclineRequest(activeConv.id)}
                    className="gap-1 text-xs"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Decline</span>
                  </Button>
                </div>
              </div>
            )}

            {/* Blocked State Banner */}
            {activeConv.isBlocked && (
              <div className="border-border bg-surface-2 border-b p-3 text-center">
                {activeConv.isBlockedByMe ? (
                  <div className="flex flex-col items-center justify-center gap-2 sm:flex-row">
                    <p className="text-text-secondary flex items-center justify-center gap-1.5 text-xs font-medium">
                      <ShieldAlert className="text-danger h-4 w-4" />
                      <span>You&apos;ve blocked this user</span>
                    </p>
                    {activeConv.otherParticipant && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          handleUnblockUser(activeConv.otherParticipant!.userId)
                        }
                        className="border-border hover:bg-surface h-7 text-xs"
                      >
                        Unblock
                      </Button>
                    )}
                  </div>
                ) : (
                  <p className="text-muted flex items-center justify-center gap-1.5 text-xs">
                    <ShieldAlert className="text-muted h-4 w-4" />
                    <span>You can no longer message this user</span>
                  </p>
                )}
              </div>
            )}

            {/* Scrollable Message List */}
            <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-4">
              {isLoadingMessages ? (
                <div className="flex h-full items-center justify-center">
                  <Loader2 className="text-muted h-6 w-6 animate-spin" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="bg-surface text-muted border-border mb-2 flex h-10 w-10 items-center justify-center rounded-2xl border">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <p className="text-muted text-xs">
                    No messages in this chat yet. Send the first message below!
                  </p>
                </div>
              ) : (
                <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-end space-y-3">
                  {messages.map((msg) => {
                    const isMe = msg.senderId === currentUserId;
                    const time = new Date(msg.createdAt).toLocaleTimeString(
                      [],
                      {
                        hour: "2-digit",
                        minute: "2-digit",
                      }
                    );

                    return (
                      <motion.div
                        key={msg.id}
                        initial={
                          prefersReducedMotion
                            ? false
                            : {
                                opacity: 0,
                                y: 12,
                                x: isMe ? 8 : -8,
                              }
                        }
                        animate={{
                          opacity: 1,
                          y: 0,
                          x: 0,
                        }}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : {
                                type: "spring",
                                stiffness: 420,
                                damping: 26,
                                mass: 0.8,
                              }
                        }
                        className={cn(
                          "group flex w-full flex-col",
                          isMe ? "items-end" : "items-start"
                        )}
                      >
                        {/* Sender username for group chats */}
                        {!isMe && activeConv.type === "group" && (
                          <span className="text-muted mb-1 px-1 font-mono text-[10px]">
                            {msg.senderDisplayName || msg.senderUsername}
                          </span>
                        )}

                        {/* Cohesive Message Bubble (~18px radius) */}
                        <div
                          className={cn(
                            "max-w-[80%] text-xs break-words shadow-xs sm:max-w-[70%]",
                            msg.sharedPostId
                              ? "min-w-[260px] p-2 sm:min-w-[300px] sm:p-2.5"
                              : "min-w-[64px] px-3.5 py-2.5 sm:px-4",
                            isMe
                              ? "bg-primary border-primary text-primary-foreground rounded-[18px] rounded-br-xs border font-medium"
                              : "border-border bg-surface-2 text-text rounded-[18px] rounded-bl-xs border"
                          )}
                        >
                          {msg.body && (
                            <p
                              className={cn(
                                "leading-relaxed whitespace-pre-wrap",
                                msg.sharedPostId && "mb-2 px-1"
                              )}
                            >
                              {msg.body}
                            </p>
                          )}

                          {msg.sharedPostId && (
                            <>
                              {!msg.sharedPost?.isAvailable ? (
                                <div
                                  className={cn(
                                    "flex items-center gap-1.5 rounded-xl border border-dashed px-3 py-2 text-xs italic",
                                    isMe
                                      ? "border-primary-foreground/30 text-primary-foreground/90 bg-black/10"
                                      : "border-border bg-surface text-muted"
                                  )}
                                >
                                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                  <span>This post isn&apos;t available</span>
                                </div>
                              ) : (
                                <div className="w-full">
                                  {msg.sharedPost.post?.postType ===
                                    "review" && (
                                    <ReviewPostCard
                                      post={msg.sharedPost.post}
                                      variant="compact"
                                    />
                                  )}
                                  {msg.sharedPost.post?.postType ===
                                    "text_post" && (
                                    <TextPostCard
                                      post={msg.sharedPost.post}
                                      variant="compact"
                                    />
                                  )}
                                  {msg.sharedPost.post?.postType ===
                                    "collection_share" && (
                                    <CollectionPostCard
                                      post={msg.sharedPost.post}
                                      variant="compact"
                                    />
                                  )}
                                  {msg.sharedPost.post?.postType ===
                                    "verdict_share" && (
                                    <VerdictSharePostCard
                                      post={msg.sharedPost.post}
                                      variant="compact"
                                    />
                                  )}
                                  {msg.sharedPost.post?.postType ===
                                    "badge" && (
                                    <BadgePostCard
                                      post={msg.sharedPost.post}
                                      variant="compact"
                                    />
                                  )}
                                </div>
                              )}
                            </>
                          )}
                        </div>

                        {/* Aligned Timestamp + Actions */}
                        <div
                          className={cn(
                            "mt-1 flex items-center gap-1.5 px-1 font-mono text-[9px]",
                            isMe
                              ? "justify-end text-right"
                              : "justify-start text-left"
                          )}
                        >
                          <span className="text-muted">{time}</span>
                          {!isMe && currentUserId && (
                            <button
                              type="button"
                              onClick={() => setReportingMessage(msg)}
                              title="Report message"
                              aria-label="Report message"
                              className="text-muted hover:text-danger rounded-full p-1 opacity-70 transition-opacity focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                            >
                              <Flag className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Bottom Composer */}
            {activeConv.myStatus === "accepted" &&
              !activeConv.isBlocked &&
              (activeConv.otherParticipant?.isSuspended &&
              activeConv.type !== "group" ? (
                <div className="border-border bg-surface border-t p-3 text-center">
                  <p className="text-muted flex items-center justify-center gap-1.5 text-xs">
                    <ShieldAlert className="text-muted h-4 w-4" />
                    <span>This account is unavailable.</span>
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={handleSendMessage}
                  className="border-border bg-surface border-t p-3"
                >
                  <div className="mx-auto flex max-w-2xl items-end gap-2">
                    <Textarea
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Type a message... (Enter to send, Shift+Enter for newline)"
                      rows={1}
                      maxLength={2000}
                      className="max-h-28 min-h-[40px] resize-none py-2 text-base md:text-sm"
                      autoFocus
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={!messageInput.trim() || isSending}
                      className="h-10 shrink-0 px-3.5"
                    >
                      {isSending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </form>
              ))}
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <div className="bg-surface text-muted border-border mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border">
              <MessageSquare className="h-7 w-7" />
            </div>
            <h3 className="font-heading text-text text-base font-bold">
              Your Messages
            </h3>
            <p className="text-muted mt-1 max-w-sm text-xs">
              Select a conversation from the left or start a new direct message
              or group chat.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsNewChatOpen(true)}
              className="mt-4 gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Start Conversation</span>
            </Button>
          </div>
        )}
      </div>

      {/* New Chat Modal */}
      <NewChatDialog
        open={isNewChatOpen}
        onOpenChange={setIsNewChatOpen}
        currentUserId={currentUserId}
        onConversationCreated={(newId) => {
          setActiveConvId(newId);
          setActiveTab("chats");
        }}
      />

      {/* Report Message Dialog */}
      <ReportDialog
        isOpen={Boolean(reportingMessage)}
        onOpenChange={(open) => {
          if (!open) setReportingMessage(null);
        }}
        targetType="message"
        targetId={reportingMessage?.id || ""}
        targetLabel={
          reportingMessage
            ? `Message from @${reportingMessage.senderUsername || "user"}`
            : "Message"
        }
      />
    </div>
  );
}
