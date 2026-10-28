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
}

/**
 * Pure function determining whether a participant should receive a notification
 * for a new chat message.
 *
 * Rules:
 * 1. Sender is never notified of their own message.
 * 2. Pending participants (message requests) are not notified of standard messages.
 * 3. Bidirectional blocks suppress notifications completely.
 * 4. Suspended recipients never receive notifications.
 * 5. Muted recipients (if mute is enabled) do not receive notifications.
 */
export function shouldNotifyMessageRecipient(
  params: ShouldNotifyMessageRecipientParams
): boolean {
  if (params.recipientId === params.senderId) {
    return false;
  }
  if (params.recipientStatus !== "accepted") {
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
  return true;
}
