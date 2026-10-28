/**
 * Business rules for chat messaging and notifications.
 */

export interface ShouldNotifyMessageRecipientParams {
  recipientId: string;
  senderId: string;
  recipientStatus: "pending" | "accepted" | string;
  isBlocked: boolean;
  isSuspended: boolean;
  isMuted?: boolean;
  hasExistingNotification?: boolean;
}

/**
 * Pure function determining whether a participant should receive a notification
 * for a chat message or message request.
 *
 * Rules:
 * 1. Sender is never notified of their own message.
 * 2. Bidirectional blocks suppress notifications completely.
 * 3. Suspended recipients never receive notifications.
 * 4. Muted recipients (if mute is enabled) do not receive notifications.
 * 5. Accepted participants receive notifications (subject to unread deduplication at DB level).
 * 6. Pending participants (message requests) receive ONE notification on the first message,
 *    and no notifications for follow-up messages while still pending.
 */
export function shouldNotifyMessageRecipient(
  params: ShouldNotifyMessageRecipientParams
): boolean {
  if (params.recipientId === params.senderId) {
    return false;
  }
  if (params.isBlocked) {
    return false;
  }
  if (params.isSuspended) {
    return false;
  }
  if (params.isMuted) {
    return false;
  }
  if (params.recipientStatus === "accepted") {
    return true;
  }
  if (params.recipientStatus === "pending") {
    // Only notify on first message when no notification exists yet
    return !params.hasExistingNotification;
  }
  return false;
}
