"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  startDirectConversationAction,
  createGroupChatAction,
  listMutualFollowersAction,
} from "@/features/chats/actions";
import { MutualFollowerUser } from "@/features/chats/queries";
import {
  MessageSquare,
  Users,
  Search,
  Loader2,
  Check,
  Send,
  Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logger } from "@/lib/logger";

interface NewChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConversationCreated: (conversationId: string) => void;
  currentUserId?: string | null;
}

interface SearchUserResult {
  id: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
  isPrivate: boolean;
}

export function NewChatDialog({
  open,
  onOpenChange,
  onConversationCreated,
  currentUserId,
}: NewChatDialogProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = React.useState<"direct" | "group">(
    "direct"
  );

  // Direct Chat State
  const [userQuery, setUserQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<SearchUserResult[]>(
    []
  );
  const [isSearching, setIsSearching] = React.useState(false);
  const [selectedUser, setSelectedUser] =
    React.useState<SearchUserResult | null>(null);
  const [firstMessage, setFirstMessage] = React.useState("");
  const [isSendingDirect, setIsSendingDirect] = React.useState(false);

  // Group Chat State
  const [groupName, setGroupName] = React.useState("");
  const [mutualFollowers, setMutualFollowers] = React.useState<
    MutualFollowerUser[]
  >([]);
  const [selectedMemberIds, setSelectedMemberIds] = React.useState<string[]>(
    []
  );
  const [isLoadingMutual, setIsLoadingMutual] = React.useState(false);
  const [isCreatingGroup, setIsCreatingGroup] = React.useState(false);

  // Load mutual followers when group tab selected
  React.useEffect(() => {
    if (!open || activeTab !== "group" || !currentUserId) return;
    let isMounted = true;
    const fetchMutual = async () => {
      setIsLoadingMutual(true);
      try {
        const res = await listMutualFollowersAction();
        if (isMounted && res.success && res.data) {
          setMutualFollowers(res.data);
        }
      } catch (err) {
        logger.error("chats/new-chat-dialog", err);
      } finally {
        if (isMounted) setIsLoadingMutual(false);
      }
    };
    fetchMutual();
    return () => {
      isMounted = false;
    };
  }, [open, activeTab, currentUserId]);

  // Debounced user search for DMs
  React.useEffect(() => {
    const trimmed = userQuery.trim();
    if (trimmed.length < 2) return;

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/search/users?q=${encodeURIComponent(trimmed)}&limit=10`
        );
        if (res.ok) {
          const data: SearchUserResult[] = await res.json();
          setSearchResults(data.filter((u) => u.id !== currentUserId));
        }
      } catch (err) {
        logger.error("User search error", err);
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [userQuery, currentUserId]);

  const handleStartDirect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser || !firstMessage.trim()) return;

    setIsSendingDirect(true);
    try {
      const res = await startDirectConversationAction({
        targetUserId: selectedUser.id,
        firstMessage: firstMessage.trim(),
      });

      if (!res.success || !res.data) {
        toast({
          title: "Failed to send message",
          description: res.error || "An error occurred.",
          type: "danger",
        });
        return;
      }

      toast({
        title: "Message Sent",
        description:
          res.data.status === "pending"
            ? `Message request sent to @${selectedUser.username}.`
            : `Conversation started with @${selectedUser.username}.`,
        type: "success",
      });

      onOpenChange(false);
      onConversationCreated(res.data.conversationId);
      // Reset form
      setSelectedUser(null);
      setFirstMessage("");
      setUserQuery("");
    } catch (err) {
      logger.error("chats/new-chat-dialog", err);
      toast({
        title: "Error",
        description: "Failed to send message.",
        type: "danger",
      });
    } finally {
      setIsSendingDirect(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || selectedMemberIds.length === 0) return;

    setIsCreatingGroup(true);
    try {
      const res = await createGroupChatAction({
        name: groupName.trim(),
        memberUserIds: selectedMemberIds,
      });

      if (!res.success || !res.data) {
        toast({
          title: "Failed to create group",
          description: res.error || "An error occurred.",
          type: "danger",
        });
        return;
      }

      toast({
        title: "Group Chat Created",
        description: `"${groupName.trim()}" created with ${selectedMemberIds.length} members.`,
        type: "success",
      });

      onOpenChange(false);
      onConversationCreated(res.data.conversationId);
      // Reset form
      setGroupName("");
      setSelectedMemberIds([]);
    } catch (err) {
      logger.error("chats/new-chat-dialog", err);
      toast({
        title: "Error",
        description: "Failed to create group chat.",
        type: "danger",
      });
    } finally {
      setIsCreatingGroup(false);
    }
  };

  const toggleMemberSelection = (userId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-6">
        <DialogHeader className="space-y-1 pb-2">
          <DialogTitle className="font-heading text-lg font-bold">
            New Conversation
          </DialogTitle>
          <DialogDescription className="text-xs">
            Start a 1-on-1 direct message or create a group with mutual
            followers.
          </DialogDescription>
        </DialogHeader>

        {/* Tab Switcher */}
        <div className="bg-surface-2 border-border/80 grid grid-cols-2 gap-1 rounded-full border p-1">
          <button
            type="button"
            onClick={() => setActiveTab("direct")}
            className={cn(
              "flex cursor-pointer items-center justify-center gap-2 rounded-full py-1.5 text-xs font-semibold transition-colors",
              activeTab === "direct"
                ? "bg-surface text-text"
                : "text-muted hover:text-text"
            )}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Direct Message</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("group")}
            className={cn(
              "flex cursor-pointer items-center justify-center gap-2 rounded-full py-1.5 text-xs font-semibold transition-colors",
              activeTab === "group"
                ? "bg-surface text-text"
                : "text-muted hover:text-text"
            )}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Group Chat</span>
          </button>
        </div>

        {/* TAB 1: DIRECT MESSAGE */}
        {activeTab === "direct" && (
          <div className="space-y-4 pt-2">
            {!selectedUser ? (
              <div className="space-y-3">
                <div className="relative flex items-center">
                  <Search className="text-muted pointer-events-none absolute left-3 h-4 w-4" />
                  <Input
                    type="text"
                    value={userQuery}
                    onChange={(e) => setUserQuery(e.target.value)}
                    placeholder="Search member by username..."
                    className="pl-9 text-xs"
                    autoFocus
                  />
                  {isSearching && (
                    <Loader2 className="text-muted absolute right-3 h-4 w-4 animate-spin" />
                  )}
                </div>

                {searchResults.length > 0 ? (
                  <div className="border-border bg-surface-2/40 max-h-56 space-y-1 overflow-y-auto rounded-xl border p-1.5">
                    {searchResults.map((user) => (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => setSelectedUser(user)}
                        className="hover:bg-surface-2 flex w-full cursor-pointer items-center justify-between rounded-lg p-2 text-left transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            username={user.username}
                            avatarColor={user.avatarColor}
                            size="sm"
                          />
                          <div>
                            <div className="text-text text-xs font-semibold">
                              {user.displayName || user.username}
                            </div>
                            <div className="text-muted font-mono text-[10px]">
                              @{user.username}
                            </div>
                          </div>
                        </div>
                        {user.isPrivate && (
                          <Lock className="text-muted h-3 w-3" />
                        )}
                      </button>
                    ))}
                  </div>
                ) : userQuery.trim().length >= 2 && !isSearching ? (
                  <div className="border-border bg-surface-2/30 rounded-xl border p-4 text-center">
                    <p className="text-muted text-xs">No users found.</p>
                  </div>
                ) : null}
              </div>
            ) : (
              <form onSubmit={handleStartDirect} className="space-y-4">
                {/* Selected Recipient Card */}
                <div className="border-border bg-surface-2 flex items-center justify-between rounded-xl border p-3">
                  <div className="flex items-center gap-2.5">
                    <UserAvatar
                      username={selectedUser.username}
                      avatarColor={selectedUser.avatarColor}
                      size="default"
                    />
                    <div>
                      <div className="text-text text-xs font-bold">
                        {selectedUser.displayName || selectedUser.username}
                      </div>
                      <div className="text-muted font-mono text-[10px]">
                        @{selectedUser.username}
                      </div>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedUser(null)}
                    className="text-xs"
                  >
                    Change
                  </Button>
                </div>

                {/* Message Input */}
                <div className="space-y-1.5">
                  <label className="text-text-secondary font-mono text-[11px]">
                    First Message
                  </label>
                  <Textarea
                    value={firstMessage}
                    onChange={(e) => setFirstMessage(e.target.value)}
                    placeholder="Type your message..."
                    rows={3}
                    maxLength={2000}
                    className="text-xs"
                    autoFocus
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenChange(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={!firstMessage.trim() || isSendingDirect}
                    className="gap-1.5"
                  >
                    {isSendingDirect ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Send Message</span>
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* TAB 2: GROUP CHAT */}
        {activeTab === "group" && (
          <form onSubmit={handleCreateGroup} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-text-secondary font-mono text-[11px]">
                Group Name
              </label>
              <Input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g. Cyberpunk Anime Club"
                maxLength={60}
                className="text-xs"
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-text-secondary font-mono text-[11px]">
                  Select Mutual Followers ({selectedMemberIds.length})
                </label>
                <span className="text-muted text-[10px]">
                  Must be mutual connections
                </span>
              </div>

              {isLoadingMutual ? (
                <div className="flex items-center justify-center p-6">
                  <Loader2 className="text-muted h-5 w-5 animate-spin" />
                </div>
              ) : mutualFollowers.length === 0 ? (
                <div className="border-border bg-surface-2/40 rounded-xl border p-5 text-center">
                  <p className="text-muted text-xs">
                    You have no mutual followers yet. Follow back members who
                    follow you to start group chats.
                  </p>
                </div>
              ) : (
                <div className="border-border bg-surface-2/40 max-h-48 space-y-1 overflow-y-auto rounded-xl border p-1.5">
                  {mutualFollowers.map((user) => {
                    const isSelected = selectedMemberIds.includes(user.id);
                    return (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => toggleMemberSelection(user.id)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between rounded-lg p-2 text-left transition-colors",
                          isSelected
                            ? "border-primary/40 bg-primary/10 border"
                            : "hover:bg-surface-2"
                        )}
                      >
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            username={user.username}
                            avatarColor={user.avatarColor}
                            size="sm"
                          />
                          <div>
                            <div className="text-text text-xs font-semibold">
                              {user.displayName || user.username}
                            </div>
                            <div className="text-muted font-mono text-[10px]">
                              @{user.username}
                            </div>
                          </div>
                        </div>

                        <div
                          className={cn(
                            "flex h-4 w-4 items-center justify-center rounded-md border transition-colors",
                            isSelected
                              ? "bg-primary border-primary text-primary-foreground"
                              : "border-border bg-surface"
                          )}
                        >
                          {isSelected && (
                            <Check className="h-3 w-3 stroke-[3]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={
                  !groupName.trim() ||
                  selectedMemberIds.length === 0 ||
                  isCreatingGroup
                }
                className="gap-1.5"
              >
                {isCreatingGroup ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Users className="h-3.5 w-3.5" />
                )}
                <span>Create Group</span>
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
