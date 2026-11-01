"use client";

import * as React from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import {
  listShareableConversationsAction,
  sharePostToConversationAction,
} from "@/features/chats/actions";
import { useRequireAuth } from "@/hooks/use-require-auth";
import type { ConversationSummary } from "@/features/chats/queries";
import {
  Search,
  Send,
  Copy,
  Check,
  Users,
  MessageSquare,
  Loader2,
} from "lucide-react";
import { motion } from "motion/react";
import { usePrefersReducedMotion, StaggerList } from "@/components/motion";

export interface SharePostDialogProps {
  postId: string;
  shareUrl?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SharePostDialog({
  postId,
  shareUrl,
  isOpen,
  onOpenChange,
}: SharePostDialogProps) {
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const prefersReducedMotion = usePrefersReducedMotion();
  const [conversations, setConversations] = React.useState<
    ConversationSummary[]
  >([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [caption, setCaption] = React.useState("");
  const [sendingId, setSendingId] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  const handleOpenChange = React.useCallback(
    (open: boolean) => {
      if (!open) {
        setSearchQuery("");
        setCaption("");
        setSendingId(null);
        setCopied(false);
      } else {
        setIsLoading(true);
      }
      onOpenChange(open);
    },
    [onOpenChange]
  );

  // Load shareable conversations whenever dialog opens
  React.useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;

    listShareableConversationsAction()
      .then((res) => {
        if (!isMounted) return;
        if (res.success && res.data) {
          setConversations(res.data);
        } else {
          setConversations([]);
        }
      })
      .catch(() => {
        if (isMounted) setConversations([]);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  // Filter conversations by search query
  const filteredConversations = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;

    return conversations.filter((c) => {
      if (c.type === "group") {
        return (c.name || "").toLowerCase().includes(q);
      }
      const other = c.otherParticipant;
      if (!other) return false;
      return (
        other.username.toLowerCase().includes(q) ||
        (other.displayName || "").toLowerCase().includes(q)
      );
    });
  }, [conversations, searchQuery]);

  const handleCopyLink = async () => {
    try {
      const fullUrl = shareUrl
        ? shareUrl.startsWith("http")
          ? shareUrl
          : `${window.location.origin}${shareUrl}`
        : window.location.href;

      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      toast({
        title: "Link Copied",
        description: "Post link copied to clipboard.",
        type: "success",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: "Could not copy",
        description: "Please copy the URL directly from your browser.",
        type: "danger",
      });
    }
  };

  const handleSend = (conv: ConversationSummary) => {
    if (sendingId) return;

    requireAuth(async () => {
      setSendingId(conv.id);
      const targetName =
        conv.type === "group"
          ? conv.name || "Group"
          : conv.otherParticipant?.displayName ||
            `@${conv.otherParticipant?.username || "user"}`;

      try {
        const res = await sharePostToConversationAction({
          postId,
          conversationId: conv.id,
          caption: caption.trim() || undefined,
        });

        if (res.success) {
          toast({
            title: "Post Shared",
            description: `Shared to ${targetName}.`,
            type: "success",
          });
          handleOpenChange(false);
        } else {
          toast({
            title: "Failed to share",
            description: res.error || "Please try again.",
            type: "danger",
          });
        }
      } catch {
        toast({
          title: "Error",
          description: "Could not share post. Please try again.",
          type: "danger",
        });
      } finally {
        setSendingId(null);
      }
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md gap-0 overflow-hidden p-0">
        <motion.div
          initial={
            prefersReducedMotion ? false : { opacity: 0, scale: 0.95, y: 8 }
          }
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 420, damping: 26, mass: 0.8 }
          }
        >
          <DialogHeader className="border-border/60 border-b p-4 sm:p-5">
            <DialogTitle className="text-base font-bold">
              Share Post
            </DialogTitle>
            <DialogDescription className="text-text-secondary text-xs">
              Send this post directly to friends or groups on Kanongram.
            </DialogDescription>
          </DialogHeader>

          {/* Optional Caption Input + Copy Link Action */}
          <div className="border-border/40 bg-surface-2/40 space-y-2.5 border-b p-3.5 sm:p-4">
            <Input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Add an optional caption..."
              maxLength={2000}
              className="bg-surface text-xs"
            />

            <div className="flex items-center justify-between">
              <span className="text-muted font-mono text-[10px]">
                {caption.length > 0 ? `${caption.length}/2,000` : "Optional"}
              </span>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyLink}
                className="border-border bg-surface hover:bg-surface-2 h-7 gap-1.5 text-xs"
              >
                {copied ? (
                  <>
                    <Check className="text-success h-3 w-3" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy Link</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Search Input */}
          <div className="border-border/40 border-b px-4 py-2.5">
            <div className="relative flex items-center">
              <Search className="text-muted pointer-events-none absolute left-3 h-3.5 w-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search conversations..."
                className="border-border bg-surface text-text placeholder:text-muted focus:border-accent-fg focus:ring-ring h-8 w-full rounded-full border pr-3 pl-8 text-xs transition-colors focus:ring-1 focus:outline-none"
              />
            </div>
          </div>

          {/* Conversation Picker List */}
          <div className="max-h-60 min-h-36 overflow-y-auto p-2">
            {isLoading ? (
              <div className="flex h-36 items-center justify-center">
                <Loader2 className="text-muted h-5 w-5 animate-spin" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-6 text-center">
                <div className="bg-surface-2 border-border text-muted mb-2 flex h-10 w-10 items-center justify-center rounded-2xl border shadow-xs">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <p className="text-text text-xs font-semibold">
                  No conversations yet
                </p>
                <p className="text-muted mt-1 max-w-xs text-[11px]">
                  Start a direct message or group chat in Kanongram to share
                  posts with friends.
                </p>
                <Button
                  asChild
                  variant="primary"
                  size="sm"
                  className="mt-3 rounded-full text-xs"
                  onClick={() => onOpenChange(false)}
                >
                  <Link href="/kanongram">Go to Chats</Link>
                </Button>
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="flex h-36 flex-col items-center justify-center text-center">
                <p className="text-muted text-xs">
                  No matching conversations found.
                </p>
              </div>
            ) : (
              <StaggerList className="space-y-1">
                {filteredConversations.map((conv) => {
                  const isSending = sendingId === conv.id;
                  const isGroup = conv.type === "group";
                  const title = isGroup
                    ? conv.name || "Group Chat"
                    : conv.otherParticipant?.displayName ||
                      conv.otherParticipant?.username ||
                      "User";
                  const subtitle = isGroup
                    ? `${conv.participants.length} members`
                    : `@${conv.otherParticipant?.username || "user"}`;

                  return (
                    <div
                      key={conv.id}
                      className="hover:bg-surface-2 flex items-center justify-between gap-3 rounded-xl p-2 transition-colors"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {isGroup ? (
                          <div className="bg-accent-soft border-accent-fg/30 text-accent-fg flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold">
                            <Users className="h-3.5 w-3.5" />
                          </div>
                        ) : (
                          <UserAvatar
                            username={conv.otherParticipant?.username || "user"}
                            avatarColor={
                              conv.otherParticipant?.avatarColor ||
                              "text-primary"
                            }
                            size="sm"
                          />
                        )}

                        <div className="min-w-0 flex-1">
                          <span className="text-text block truncate text-xs font-bold">
                            {title}
                          </span>
                          <span className="text-muted block truncate font-mono text-[10px]">
                            {subtitle}
                          </span>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={isSending || Boolean(sendingId)}
                        onClick={() => handleSend(conv)}
                        className="h-7 shrink-0 gap-1 px-3 text-xs"
                      >
                        {isSending ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <>
                            <Send className="h-3 w-3" />
                            <span>Send</span>
                          </>
                        )}
                      </Button>
                    </div>
                  );
                })}
              </StaggerList>
            )}
          </div>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}
