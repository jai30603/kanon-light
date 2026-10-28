import { createClient } from "@/lib/supabase/client";
import { ChatMessage } from "./queries";
import { logger } from "@/lib/logger";

export interface ConversationRealtimeOptions {
  conversationId: string;
  onNewMessage: (message: Partial<ChatMessage>) => void;
  onPollingRefetch?: () => void | Promise<void>;
  pollingIntervalMs?: number;
}

/**
 * Subscribe to realtime message delivery for an active conversation with diagnostic logging and polling fallback.
 */
export function subscribeToConversation(options: ConversationRealtimeOptions) {
  const {
    conversationId,
    onNewMessage,
    onPollingRefetch,
    pollingIntervalMs = 4000,
  } = options;

  const supabase = createClient();
  const channelName = `chat_room_${conversationId}_${Date.now()}`;

  logger.info(
    "Chats Realtime",
    `Initializing subscription for conversation: ${conversationId}`
  );

  const channel = supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => {
        logger.info(
          "[Chats Realtime] Received new message event for ${conversationId}",
          payload
        );
        if (payload.new) {
          const raw = payload.new as {
            id: string;
            conversation_id: string;
            sender_id: string;
            body: string;
            created_at: string;
          };
          onNewMessage({
            id: raw.id,
            conversationId: raw.conversation_id,
            senderId: raw.sender_id,
            body: raw.body,
            createdAt: raw.created_at,
          });
        }
      }
    )
    .subscribe((status, err) => {
      logger.info(
        "[Chats Realtime] Channel status for ${conversationId}: ${status}",
        err ? `Error: ${JSON.stringify(err)}` : ""
      );
    });

  // Polling fallback: Run periodic refetches to ensure 100% resilience
  let pollingInterval: NodeJS.Timeout | null = null;
  if (onPollingRefetch) {
    pollingInterval = setInterval(() => {
      onPollingRefetch();
    }, pollingIntervalMs);
  }

  // Return unsubscribe cleanup function
  return () => {
    logger.info(
      "Chats Realtime",
      `Unsubscribing from conversation: ${conversationId}`
    );
    if (pollingInterval) {
      clearInterval(pollingInterval);
    }
    supabase.removeChannel(channel);
  };
}

/**
 * Subscribe to user conversation list updates (new DMs, status changes, group invites)
 */
export function subscribeToUserChats(
  userId: string,
  onUpdate: () => void | Promise<void>,
  pollingIntervalMs = 6000
) {
  const supabase = createClient();
  const channelName = `user_chats_hub_${userId}_${Date.now()}`;

  logger.info(
    "Chats Realtime",
    `Initializing user chats hub subscription for: ${userId}`
  );

  const channel = supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "conversation_participants",
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        logger.info(
          "Chats Realtime",
          `Received participant change event for ${userId}`,
          payload
        );
        onUpdate();
      }
    )
    .subscribe((status, err) => {
      logger.info(
        "Chats Realtime",
        `User chats channel status: ${status}`,
        err ? `Error: ${JSON.stringify(err)}` : ""
      );
    });

  let pollingInterval: NodeJS.Timeout | null = null;
  if (onUpdate) {
    pollingInterval = setInterval(() => {
      onUpdate();
    }, pollingIntervalMs);
  }

  return () => {
    logger.info(
      "Chats Realtime",
      `Unsubscribing from user chats hub for: ${userId}`
    );
    if (pollingInterval) {
      clearInterval(pollingInterval);
    }
    supabase.removeChannel(channel);
  };
}
