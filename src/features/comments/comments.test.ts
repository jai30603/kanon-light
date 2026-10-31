import { describe, it, expect } from "vitest";
import {
  createCommentSchema,
  deleteCommentSchema,
  toggleCommentsDisabledSchema,
  toggleCommentsAdminLockedSchema,
  listCommentsSchema,
  listRepliesSchema,
  loadCommentContextSchema,
} from "@/lib/validation/comments";
import { submitReportSchema } from "@/lib/validation/admin";
import { updateAppSettingSchema } from "@/lib/validation/settings";
import {
  canPostComment,
  decideDeleteOutcome,
  resolveCommentNotificationRecipient,
  maskCommentAuthor,
  resolveReplyTarget,
  resolveReplyToUsername,
} from "./rules";
import { encodeCommentCursor, decodeCommentCursor } from "./queries";

describe("Comments Task: Production Rules, Schemas & Moderation", () => {
  describe("Input Validation Schemas", () => {
    it("validates correct top-level comment input", () => {
      const parsed = createCommentSchema.safeParse({
        targetType: "review",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
        body: "A wonderful cinematic experience!",
        containsSpoilers: false,
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.body).toBe("A wonderful cinematic experience!");
      }
    });

    it("trims whitespace from comment body", () => {
      const parsed = createCommentSchema.safeParse({
        targetType: "collection",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
        body: "   Great collection!   ",
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.body).toBe("Great collection!");
      }
    });

    it("rejects empty body or whitespace-only body", () => {
      const empty = createCommentSchema.safeParse({
        targetType: "review",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
        body: "     ",
      });
      expect(empty.success).toBe(false);
    });

    it("rejects bodies exceeding 500 characters", () => {
      const tooLong = createCommentSchema.safeParse({
        targetType: "review",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
        body: "a".repeat(501),
      });
      expect(tooLong.success).toBe(false);
    });

    it("validates reply input with parentId", () => {
      const reply = createCommentSchema.safeParse({
        targetType: "review",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
        parentId: "223e4567-e89b-12d3-a456-426614174000",
        body: "I completely agree with your thoughts.",
        containsSpoilers: true,
      });
      expect(reply.success).toBe(true);
      if (reply.success) {
        expect(reply.data.parentId).toBe(
          "223e4567-e89b-12d3-a456-426614174000"
        );
        expect(reply.data.containsSpoilers).toBe(true);
      }
    });

    it("validates lock, deletion, and toggle schemas", () => {
      const delRes = deleteCommentSchema.safeParse({
        commentId: "123e4567-e89b-12d3-a456-426614174000",
      });
      expect(delRes.success).toBe(true);

      const disabledRes = toggleCommentsDisabledSchema.safeParse({
        targetType: "review",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
        disabled: true,
      });
      expect(disabledRes.success).toBe(true);

      const adminLockRes = toggleCommentsAdminLockedSchema.safeParse({
        targetType: "collection",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
        locked: true,
      });
      expect(adminLockRes.success).toBe(true);
    });

    it("validates listCommentsSchema (UUID, targetType enum, limit clamp)", () => {
      // Valid input with clamped high limit
      const clampedHigh = listCommentsSchema.safeParse({
        targetType: "review",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
        limit: 999,
      });
      expect(clampedHigh.success).toBe(true);
      if (clampedHigh.success) {
        expect(clampedHigh.data.limit).toBe(50);
      }

      // Clamped low limit
      const clampedLow = listCommentsSchema.safeParse({
        targetType: "collection",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
        limit: -10,
      });
      expect(clampedLow.success).toBe(true);
      if (clampedLow.success) {
        expect(clampedLow.data.limit).toBe(1);
      }

      // Default limit when omitted
      const defaultLimit = listCommentsSchema.safeParse({
        targetType: "review",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
      });
      expect(defaultLimit.success).toBe(true);
      if (defaultLimit.success) {
        expect(defaultLimit.data.limit).toBe(20);
      }

      // Rejects invalid targetId UUID
      const invalidUuid = listCommentsSchema.safeParse({
        targetType: "review",
        targetId: "not-a-valid-uuid",
      });
      expect(invalidUuid.success).toBe(false);

      // Rejects invalid targetType
      const invalidType = listCommentsSchema.safeParse({
        targetType: "post",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
      });
      expect(invalidType.success).toBe(false);
    });

    it("validates listRepliesSchema (UUID, limit clamp)", () => {
      // Valid input with clamped high limit
      const clamped = listRepliesSchema.safeParse({
        parentId: "123e4567-e89b-12d3-a456-426614174000",
        limit: 500,
      });
      expect(clamped.success).toBe(true);
      if (clamped.success) {
        expect(clamped.data.limit).toBe(100);
      }

      // Default limit
      const defaultLimit = listRepliesSchema.safeParse({
        parentId: "123e4567-e89b-12d3-a456-426614174000",
      });
      expect(defaultLimit.success).toBe(true);
      if (defaultLimit.success) {
        expect(defaultLimit.data.limit).toBe(50);
      }

      // Rejects invalid parentId UUID
      const invalidUuid = listRepliesSchema.safeParse({
        parentId: "bad-uuid",
      });
      expect(invalidUuid.success).toBe(false);
    });

    it("validates loadCommentContextSchema (UUIDs, targetType enum)", () => {
      const valid = loadCommentContextSchema.safeParse({
        targetType: "review",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
        commentId: "223e4567-e89b-12d3-a456-426614174000",
      });
      expect(valid.success).toBe(true);

      const invalidType = loadCommentContextSchema.safeParse({
        targetType: "post",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
        commentId: "223e4567-e89b-12d3-a456-426614174000",
      });
      expect(invalidType.success).toBe(false);

      const invalidCommentId = loadCommentContextSchema.safeParse({
        targetType: "collection",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
        commentId: "not-a-uuid",
      });
      expect(invalidCommentId.success).toBe(false);
    });
  });

  describe("App Settings Allowlist & Schema", () => {
    it("accepts valid known setting comments_enabled", () => {
      const res = updateAppSettingSchema.safeParse({
        key: "comments_enabled",
        value: { enabled: true },
      });
      expect(res.success).toBe(true);
    });

    it("rejects invalid value payload for comments_enabled", () => {
      const res = updateAppSettingSchema.safeParse({
        key: "comments_enabled",
        value: { enabled: "yes" }, // not a boolean
      });
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error.issues[0]?.message).toContain(
          "Invalid value for setting 'comments_enabled'"
        );
      }
    });

    it("rejects unknown setting keys not in the allowlist", () => {
      const res = updateAppSettingSchema.safeParse({
        key: "arbitrary_backdoor_key",
        value: { foo: "bar" },
      });
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error.issues[0]?.message).toContain(
          "Unknown or disallowed app setting key"
        );
      }
    });
  });

  describe("canPostComment (Production Rule)", () => {
    it("allows comment posting when active, enabled, and unlocked", () => {
      const res = canPostComment({
        isSuspended: false,
        globalSwitch: { success: true, value: { enabled: true } },
        adminLocked: false,
        ownerDisabled: false,
      });
      expect(res.allowed).toBe(true);
      expect(res.error).toBeUndefined();
    });

    it("blocks suspended user with account suspended message", () => {
      const res = canPostComment({
        isSuspended: true,
        globalSwitch: { success: true, value: { enabled: true } },
        adminLocked: false,
        ownerDisabled: false,
      });
      expect(res.allowed).toBe(false);
      expect(res.error).toBe("Account suspended. You cannot post comments.");
    });

    it("blocks when global switch is toggled off", () => {
      const res = canPostComment({
        isSuspended: false,
        globalSwitch: { success: true, value: { enabled: false } },
        adminLocked: false,
        ownerDisabled: false,
      });
      expect(res.allowed).toBe(false);
      expect(res.error).toBe(
        "Comments are currently disabled across the platform."
      );
    });

    it("fails closed when global switch database query throws", () => {
      const res = canPostComment({
        isSuspended: false,
        globalSwitch: {
          success: false,
          value: { enabled: true },
        },
        adminLocked: false,
        ownerDisabled: false,
      });
      expect(res.allowed).toBe(false);
      expect(res.error).toBe(
        "Comments system is currently unavailable. Please try again later."
      );
    });

    it("blocks when thread is admin-locked", () => {
      const res = canPostComment({
        isSuspended: false,
        globalSwitch: { success: true, value: { enabled: true } },
        adminLocked: true,
        ownerDisabled: false,
      });
      expect(res.allowed).toBe(false);
      expect(res.error).toBe(
        "Comments on this item have been locked by an administrator."
      );
    });

    it("blocks when owner has turned comments off", () => {
      const res = canPostComment({
        isSuspended: false,
        globalSwitch: { success: true, value: { enabled: true } },
        adminLocked: false,
        ownerDisabled: true,
      });
      expect(res.allowed).toBe(false);
      expect(res.error).toBe("Comments have been turned off for this item.");
    });
  });

  describe("decideDeleteOutcome (Production Rule)", () => {
    it("authorizes comment author to delete", () => {
      const res = decideDeleteOutcome({
        callerUserId: "author-1",
        commentAuthorId: "author-1",
        targetOwnerId: "owner-9",
        callerIsAdmin: false,
        isTopLevel: true,
        hasActiveReplies: false,
      });
      expect(res.authorized).toBe(true);
      expect(res.action).toBe("hard_delete");
    });

    it("authorizes target owner to delete comments on their content", () => {
      const res = decideDeleteOutcome({
        callerUserId: "owner-9",
        commentAuthorId: "author-1",
        targetOwnerId: "owner-9",
        callerIsAdmin: false,
        isTopLevel: true,
        hasActiveReplies: false,
      });
      expect(res.authorized).toBe(true);
      expect(res.action).toBe("hard_delete");
    });

    it("authorizes platform admin to delete any comment", () => {
      const res = decideDeleteOutcome({
        callerUserId: "admin-root",
        commentAuthorId: "author-1",
        targetOwnerId: "owner-9",
        callerIsAdmin: true,
        isTopLevel: true,
        hasActiveReplies: false,
      });
      expect(res.authorized).toBe(true);
      expect(res.action).toBe("hard_delete");
    });

    it("rejects unauthorized third-party user", () => {
      const res = decideDeleteOutcome({
        callerUserId: "random-user",
        commentAuthorId: "author-1",
        targetOwnerId: "owner-9",
        callerIsAdmin: false,
        isTopLevel: true,
        hasActiveReplies: false,
      });
      expect(res.authorized).toBe(false);
      expect(res.error).toBe(
        "Forbidden: You are not authorized to delete this comment."
      );
    });

    it("returns soft_delete_tombstone for top-level comment with active replies", () => {
      const res = decideDeleteOutcome({
        callerUserId: "author-1",
        commentAuthorId: "author-1",
        targetOwnerId: "owner-9",
        callerIsAdmin: false,
        isTopLevel: true,
        hasActiveReplies: true,
      });
      expect(res.authorized).toBe(true);
      expect(res.action).toBe("soft_delete_tombstone");
    });

    it("returns hard_delete for top-level comment without active replies", () => {
      const res = decideDeleteOutcome({
        callerUserId: "author-1",
        commentAuthorId: "author-1",
        targetOwnerId: "owner-9",
        callerIsAdmin: false,
        isTopLevel: true,
        hasActiveReplies: false,
      });
      expect(res.authorized).toBe(true);
      expect(res.action).toBe("hard_delete");
    });

    it("returns hard_delete for replies even if they have subsequent comments", () => {
      const res = decideDeleteOutcome({
        callerUserId: "author-2",
        commentAuthorId: "author-2",
        targetOwnerId: "owner-9",
        callerIsAdmin: false,
        isTopLevel: false,
        hasActiveReplies: false,
      });
      expect(res.authorized).toBe(true);
      expect(res.action).toBe("hard_delete");
    });
  });

  describe("maskCommentAuthor (Production Rule)", () => {
    const realAuthor = {
      id: "user-123",
      username: "alice_crypto",
      displayName: "Alice Cryptographer",
      avatarColor: "text-amber",
    };

    it("masks deleted comments with empty username, displayName and neutral avatar", () => {
      const masked = maskCommentAuthor({
        author: realAuthor,
        isDeleted: true,
        isBlocked: false,
      });

      expect(masked.id).toBe("");
      expect(masked.username).toBe("");
      expect(masked.displayName).toBe("");
      expect(masked.avatarColor).toBe("text-muted");
    });

    it("masks suspended authors with empty id, username, displayName (no invented username) and neutral avatar", () => {
      const masked = maskCommentAuthor({
        author: realAuthor,
        isDeleted: false,
        isBlocked: false,
        isSuspended: true,
      });

      expect(masked.id).toBe("");
      expect(masked.username).toBe("");
      expect(masked.displayName).toBe("");
      expect(masked.avatarColor).toBe("text-muted");
    });

    it("masks blocked comments with blocked_user placeholder", () => {
      const masked = maskCommentAuthor({
        author: realAuthor,
        isDeleted: false,
        isBlocked: true,
      });

      expect(masked.id).toBe("user-123");
      expect(masked.username).toBe("blocked_user");
      expect(masked.displayName).toBe("Blocked User");
      expect(masked.avatarColor).toBe("text-muted");
    });

    it("preserves real author details for active non-blocked comments", () => {
      const masked = maskCommentAuthor({
        author: realAuthor,
        isDeleted: false,
        isBlocked: false,
      });

      expect(masked.id).toBe("user-123");
      expect(masked.username).toBe("alice_crypto");
      expect(masked.displayName).toBe("Alice Cryptographer");
      expect(masked.avatarColor).toBe("text-amber");
    });
  });

  describe("resolveReplyTarget (Production Rule)", () => {
    it("derives parentId as top-level comment id when replying to top-level comment", () => {
      const res = resolveReplyTarget({
        repliedComment: {
          id: "top-level-1",
          parentId: null,
          authorId: "alice",
        },
        actorId: "bob",
      });

      expect(res.parentId).toBe("top-level-1");
      expect(res.replyToUserId).toBe("alice");
    });

    it("flattens parentId to top-level comment id when replying to a reply (depth stays 1)", () => {
      const res = resolveReplyTarget({
        repliedComment: {
          id: "reply-2",
          parentId: "top-level-1",
          authorId: "charlie",
        },
        actorId: "bob",
      });

      expect(res.parentId).toBe("top-level-1");
      expect(res.replyToUserId).toBe("charlie");
    });

    it("sets replyToUserId to null when replying to one's own comment or reply", () => {
      const res = resolveReplyTarget({
        repliedComment: {
          id: "reply-2",
          parentId: "top-level-1",
          authorId: "bob",
        },
        actorId: "bob",
      });

      expect(res.parentId).toBe("top-level-1");
      expect(res.replyToUserId).toBeNull();
    });
  });

  describe("resolveReplyToUsername (Production Rule)", () => {
    it("returns null if user has a block relationship with viewer", () => {
      const username = resolveReplyToUsername({
        username: "blocked_user_99",
        isBlocked: true,
      });
      expect(username).toBeNull();
    });

    it("returns null if profile is gone or username missing", () => {
      expect(
        resolveReplyToUsername({ username: null, isBlocked: false })
      ).toBeNull();
      expect(
        resolveReplyToUsername({ username: undefined, isBlocked: false })
      ).toBeNull();
    });

    it("returns plain username string when profile exists and not blocked", () => {
      const username = resolveReplyToUsername({
        username: "frieren",
        isBlocked: false,
      });
      expect(username).toBe("frieren");
    });

    it("returns null if tagged user is suspended", () => {
      const username = resolveReplyToUsername({
        username: "suspended_person",
        isBlocked: false,
        isSuspended: true,
      });
      expect(username).toBeNull();
    });
  });

  describe("resolveCommentNotificationRecipient (Production Rule)", () => {
    it("notifies target owner for top-level comments", () => {
      const res = resolveCommentNotificationRecipient({
        actorId: "bob",
        parentId: null,
        parentCommentAuthorId: null,
        targetOwnerId: "alice",
        isRecipientBlocked: false,
      });
      expect(res.shouldNotify).toBe(true);
      expect(res.recipientId).toBe("alice");
      expect(res.type).toBe("comment");
    });

    it("suppresses self-notification when author comments on own content", () => {
      const res = resolveCommentNotificationRecipient({
        actorId: "alice",
        parentId: null,
        parentCommentAuthorId: null,
        targetOwnerId: "alice",
        isRecipientBlocked: false,
      });
      expect(res.shouldNotify).toBe(false);
      expect(res.recipientId).toBeNull();
    });

    it("notifies top-level author when replying to top-level comment", () => {
      const res = resolveCommentNotificationRecipient({
        actorId: "charlie",
        parentId: "top-1",
        repliedCommentAuthorId: "bob",
        parentCommentAuthorId: "bob",
        targetOwnerId: "alice",
        isRecipientBlocked: false,
      });
      expect(res.shouldNotify).toBe(true);
      expect(res.recipientId).toBe("bob");
      expect(res.type).toBe("reply");
    });

    it("notifies ONLY the replied-to author when replying to a reply (top-level author is not notified)", () => {
      const res = resolveCommentNotificationRecipient({
        actorId: "david",
        parentId: "top-1",
        repliedCommentAuthorId: "charlie",
        parentCommentAuthorId: "bob",
        targetOwnerId: "alice",
        isRecipientBlocked: false,
      });
      expect(res.shouldNotify).toBe(true);
      expect(res.recipientId).toBe("charlie");
      expect(res.type).toBe("reply");
    });

    it("suppresses self-notification when replying to own reply or comment", () => {
      const res = resolveCommentNotificationRecipient({
        actorId: "charlie",
        parentId: "top-1",
        repliedCommentAuthorId: "charlie",
        parentCommentAuthorId: "bob",
        targetOwnerId: "alice",
        isRecipientBlocked: false,
      });
      expect(res.shouldNotify).toBe(false);
      expect(res.recipientId).toBeNull();
    });

    it("suppresses notification when recipient has blocked the author", () => {
      const res = resolveCommentNotificationRecipient({
        actorId: "david",
        parentId: "top-1",
        repliedCommentAuthorId: "charlie",
        parentCommentAuthorId: "bob",
        targetOwnerId: "alice",
        isRecipientBlocked: true,
      });
      expect(res.shouldNotify).toBe(false);
      expect(res.recipientId).toBeNull();
    });

    it("suppresses notification when recipient is suspended", () => {
      const res = resolveCommentNotificationRecipient({
        actorId: "david",
        parentId: "top-1",
        repliedCommentAuthorId: "charlie",
        parentCommentAuthorId: "bob",
        targetOwnerId: "alice",
        isRecipientBlocked: false,
        isRecipientSuspended: true,
      });
      expect(res.shouldNotify).toBe(false);
      expect(res.recipientId).toBeNull();
    });
  });

  describe("Cursor Encoding & Decoding (Production Queries)", () => {
    it("encodes and decodes keyset cursor preserving ISO timestamp and UUID", () => {
      const testDate = new Date("2026-10-26T12:34:56.789Z");
      const testId = "999e4567-e89b-12d3-a456-426614174000";

      const cursor = encodeCommentCursor(testDate, testId);
      expect(typeof cursor).toBe("string");
      expect(cursor.length).toBeGreaterThan(0);

      const decoded = decodeCommentCursor(cursor);
      expect(decoded).not.toBeNull();
      expect(decoded?.date.toISOString()).toBe(testDate.toISOString());
      expect(decoded?.id).toBe(testId);
    });

    it("returns null for malformed cursor strings", () => {
      expect(decodeCommentCursor("not-a-base64")).toBeNull();
      expect(decodeCommentCursor("")).toBeNull();
      expect(decodeCommentCursor("aW52YWxpZA==")).toBeNull();
    });
  });

  describe("Reports Target Type", () => {
    it("validates report submission with targetType 'comment'", () => {
      const parsed = submitReportSchema.safeParse({
        targetType: "comment",
        targetId: "123e4567-e89b-12d3-a456-426614174000",
        reason: "Harassment and offensive language in review thread.",
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.targetType).toBe("comment");
      }
    });
  });
});
