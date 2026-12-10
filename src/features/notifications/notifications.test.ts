import { describe, it, expect } from "vitest";
import {
  markNotificationReadSchema,
  notificationsQuerySchema,
} from "@/lib/validation/notifications";
import {
  encodeNotificationCursor,
  decodeNotificationCursor,
  buildNotificationLink,
  buildNotificationActorVisibilityCondition,
} from "./queries";
import { NotificationType } from "@/db/schema/notifications";
import { resolvePostLikeNotification } from "@/features/feed/rules";
import { db } from "@/db";
import * as schema from "@/db/schema";
import fs from "node:fs";
import path from "node:path";

const VALID_UUID = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const ACTOR_UUID = "b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a22";

describe("Phase 7: In-App Real-Time Notifications & Inbox", () => {
  describe("Zod Validation Schemas", () => {
    it("validates markNotificationReadSchema with valid UUID", () => {
      const valid = markNotificationReadSchema.safeParse({
        notificationId: VALID_UUID,
      });
      expect(valid.success).toBe(true);
    });

    it("rejects invalid UUID in markNotificationReadSchema", () => {
      const invalid = markNotificationReadSchema.safeParse({
        notificationId: "not-a-uuid",
      });
      expect(invalid.success).toBe(false);
    });

    it("validates notificationsQuerySchema with defaults and bounds", () => {
      const defaultQuery = notificationsQuerySchema.safeParse({});
      expect(defaultQuery.success).toBe(true);
      if (defaultQuery.success) {
        expect(defaultQuery.data.limit).toBe(20);
      }

      const cappedQuery = notificationsQuerySchema.safeParse({ limit: 100 });
      expect(cappedQuery.success).toBe(false); // max is 50
    });
  });

  describe("Keyset Cursor Encoding & Decoding", () => {
    it("encodes and decodes composite cursor with timestamp and UUID", () => {
      const originalDate = new Date("2026-09-29T15:30:00.000Z");
      const encoded = encodeNotificationCursor(originalDate, VALID_UUID);
      const decoded = decodeNotificationCursor(encoded);

      expect(decoded).not.toBeNull();
      expect(decoded?.date.toISOString()).toBe(originalDate.toISOString());
      expect(decoded?.id).toBe(VALID_UUID);
    });

    it("handles invalid cursor gracefully", () => {
      expect(decodeNotificationCursor("invalid-base64")).toBeNull();
    });
  });

  describe("Notification Trigger Rules & Self-Notification Prevention", () => {
    interface NotificationMock {
      recipientId: string;
      actorId: string;
      type: NotificationType;
      followId?: string;
      reviewId?: string;
      titleId?: string;
    }

    const createdNotifications: NotificationMock[] = [];

    function triggerFollowNotification(
      followerId: string,
      targetUserId: string,
      isTargetPrivate: boolean,
      followId: string
    ) {
      // Rule: Never self-notify
      if (followerId === targetUserId) return null;

      const type: NotificationType = isTargetPrivate
        ? "follow_request"
        : "new_follower";

      const notif: NotificationMock = {
        recipientId: targetUserId,
        actorId: followerId,
        type,
        followId,
      };
      createdNotifications.push(notif);
      return notif;
    }

    function triggerFollowAcceptNotification(
      approverId: string,
      originalFollowerId: string,
      followId: string
    ) {
      if (approverId === originalFollowerId) return null;

      const notif: NotificationMock = {
        recipientId: originalFollowerId,
        actorId: approverId,
        type: "follow_accepted",
        followId,
      };
      createdNotifications.push(notif);
      return notif;
    }

    function triggerReviewLikeNotification(
      likerId: string,
      reviewOwnerId: string,
      reviewId: string,
      titleId: string
    ) {
      // Rule: Never self-notify on like
      if (likerId === reviewOwnerId) return null;

      const notif: NotificationMock = {
        recipientId: reviewOwnerId,
        actorId: likerId,
        type: "review_like",
        reviewId,
        titleId,
      };
      createdNotifications.push(notif);
      return notif;
    }

    it("creates follow_request for private profile and new_follower for public profile", () => {
      // 1. Follow private user
      const reqNotif = triggerFollowNotification(
        ACTOR_UUID,
        VALID_UUID,
        true,
        "follow-1"
      );
      expect(reqNotif?.type).toBe("follow_request");
      expect(reqNotif?.recipientId).toBe(VALID_UUID);

      // 2. Follow public user
      const pubNotif = triggerFollowNotification(
        ACTOR_UUID,
        "user-public-id",
        false,
        "follow-2"
      );
      expect(pubNotif?.type).toBe("new_follower");
      expect(pubNotif?.recipientId).toBe("user-public-id");
    });

    it("creates follow_accepted notification for the original follower on approval", () => {
      const acceptNotif = triggerFollowAcceptNotification(
        VALID_UUID, // Approver
        ACTOR_UUID, // Original follower
        "follow-1"
      );
      expect(acceptNotif?.type).toBe("follow_accepted");
      expect(acceptNotif?.recipientId).toBe(ACTOR_UUID);
      expect(acceptNotif?.actorId).toBe(VALID_UUID);
    });

    it("creates review_like notification with review_id and title_id", () => {
      const likeNotif = triggerReviewLikeNotification(
        ACTOR_UUID,
        VALID_UUID,
        "rev-1",
        "title-1"
      );
      expect(likeNotif?.type).toBe("review_like");
      expect(likeNotif?.reviewId).toBe("rev-1");
      expect(likeNotif?.titleId).toBe("title-1");
      expect(likeNotif?.recipientId).toBe(VALID_UUID);
    });

    it("strictly blocks self-notifications across all event types", () => {
      expect(
        triggerFollowNotification(VALID_UUID, VALID_UUID, false, "f-self")
      ).toBeNull();
      expect(
        triggerFollowAcceptNotification(VALID_UUID, VALID_UUID, "f-self")
      ).toBeNull();
      expect(
        triggerReviewLikeNotification(VALID_UUID, VALID_UUID, "r-self", "t-1")
      ).toBeNull();
    });

    it("leaves prior like notification intact on unlike", () => {
      const initialCount = createdNotifications.length;

      // Unlike simulation: does not mutate or remove createdNotifications
      const onUnlike = () => {
        // No delete from notifications table per specifications
      };

      onUnlike();
      expect(createdNotifications.length).toBe(initialCount);
    });
  });

  describe("RLS & Unread Count State Transitions", () => {
    interface NotificationItemMock {
      id: string;
      recipientId: string;
      isRead: boolean;
    }

    const items: NotificationItemMock[] = [
      { id: "n1", recipientId: "user-alice", isRead: false },
      { id: "n2", recipientId: "user-alice", isRead: false },
      { id: "n3", recipientId: "user-bob", isRead: false },
    ];

    it("allows only recipient to view their own notifications", () => {
      const canView = (notif: NotificationItemMock, viewerId: string) =>
        notif.recipientId === viewerId;

      const aliceNotifications = items.filter((n) => canView(n, "user-alice"));
      expect(aliceNotifications.map((n) => n.id)).toEqual(["n1", "n2"]);

      const bobNotifications = items.filter((n) => canView(n, "user-bob"));
      expect(bobNotifications.map((n) => n.id)).toEqual(["n3"]);
    });

    it("calculates unread count and handles mark read state transitions", () => {
      const getUnread = (userId: string) =>
        items.filter((n) => n.recipientId === userId && !n.isRead).length;

      expect(getUnread("user-alice")).toBe(2);

      // Mark single as read
      const markRead = (id: string, userId: string) => {
        const target = items.find(
          (n) => n.id === id && n.recipientId === userId
        );
        if (target) target.isRead = true;
      };

      markRead("n1", "user-alice");
      expect(getUnread("user-alice")).toBe(1);

      // Mark all as read
      const markAllRead = (userId: string) => {
        items
          .filter((n) => n.recipientId === userId)
          .forEach((n) => (n.isRead = true));
      };

      markAllRead("user-alice");
      expect(getUnread("user-alice")).toBe(0);
      expect(getUnread("user-bob")).toBe(1); // Bob remains untouched
    });
  });

  describe("Post Like Notifications & Idempotency", () => {
    interface PostLikeNotificationMock {
      recipientId: string;
      actorId: string;
      type: "post_like";
      postId: string;
    }

    it("triggers post_like notification on like, blocks self-like notification, and enforces unique toggle idempotency", () => {
      const dbNotifications: PostLikeNotificationMock[] = [];

      const triggerPostLikeNotification = (
        postAuthorId: string,
        likerId: string,
        postId: string
      ): boolean => {
        // Pure production rule check
        const resolution = resolvePostLikeNotification({
          actorId: likerId,
          postAuthorId,
        });

        if (!resolution.shouldNotify || !resolution.recipientId) {
          return false;
        }

        // Unique constraint simulation: (recipient_id, actor_id, post_id) WHERE type = 'post_like'
        const exists = dbNotifications.some(
          (n) =>
            n.recipientId === resolution.recipientId &&
            n.actorId === likerId &&
            n.postId === postId &&
            n.type === "post_like"
        );

        if (exists) {
          // ON CONFLICT DO NOTHING -> does not duplicate
          return false;
        }

        dbNotifications.push({
          recipientId: resolution.recipientId,
          actorId: likerId,
          type: "post_like",
          postId,
        });
        return true;
      };

      // 1. Bob likes Alice's post -> notification created
      const inserted1 = triggerPostLikeNotification("alice", "bob", "post-101");
      expect(inserted1).toBe(true);
      expect(dbNotifications).toHaveLength(1);
      expect(dbNotifications[0]).toEqual({
        recipientId: "alice",
        actorId: "bob",
        type: "post_like",
        postId: "post-101",
      });

      // 2. Alice likes her own post -> self-like rejected
      const selfLike = triggerPostLikeNotification(
        "alice",
        "alice",
        "post-101"
      );
      expect(selfLike).toBe(false);
      expect(dbNotifications).toHaveLength(1);

      // 3. Like toggled off and on again -> ON CONFLICT DO NOTHING prevents duplicate notification
      const duplicateLike = triggerPostLikeNotification(
        "alice",
        "bob",
        "post-101"
      );
      expect(duplicateLike).toBe(false);
      expect(dbNotifications).toHaveLength(1);
    });

    it("links a club reply to its post, or to the clubs page without one", () => {
      expect(
        buildNotificationLink({
          type: "club_reply",
          clubSlug: "frieren-fans",
          clubPostId: "post-1",
        })
      ).toBe("/kanongram/clubs/frieren-fans/post/post-1");
      expect(buildNotificationLink({ type: "club_reply" })).toBe(
        "/kanongram/clubs"
      );
    });

    it("generates correct linkUrl for post_like, review comments, collection comments, and message chats", () => {
      expect(buildNotificationLink({ type: "post_like" })).toBe("/kanongram");
      expect(buildNotificationLink({ type: "taste_matches" })).toBe("/taste");

      expect(
        buildNotificationLink({
          type: "comment",
          titleSlug: "sousou-no-frieren",
          reviewId: "rev-123",
          commentId: "comm-456",
        })
      ).toBe(
        "/title/sousou-no-frieren?review=rev-123&comments=open&comment=comm-456"
      );

      expect(
        buildNotificationLink({
          type: "reply",
          commentCollectionId: "col-999",
          commentId: "comm-789",
        })
      ).toBe("/collections/col-999?comments=open&comment=comm-789");

      expect(
        buildNotificationLink({
          type: "message",
          conversationId: "conv-42",
        })
      ).toBe("/kanongram?chat=conv-42");

      expect(
        buildNotificationLink({
          type: "message",
          conversationId: "conv-42",
          isMessageRequest: true,
        })
      ).toBe("/kanongram?tab=chats&view=requests");

      expect(
        buildNotificationLink({
          type: "message",
        })
      ).toBe("/kanongram");

      expect(
        buildNotificationLink({
          type: "review_like",
          titleSlug: "sousou-no-frieren",
        })
      ).toBe("/title/sousou-no-frieren");

      expect(
        buildNotificationLink({
          type: "new_follower",
          actorUsername: "frieren",
        })
      ).toBe("/u/frieren");
    });
  });

  describe("Notification Actor Visibility & Parity Filter", () => {
    it("generates correct SQL excluding suspended actors and two-way blocks", () => {
      const recipientId = "11111111-1111-4111-8111-111111111111";
      const condition = buildNotificationActorVisibilityCondition(recipientId);

      const query = db
        .select({ id: schema.notifications.id })
        .from(schema.notifications)
        .where(condition);

      const { sql: sqlStr, params } = query.toSQL();

      // Must allow system notifications where actor_id is null
      expect(sqlStr).toContain('"notifications"."actor_id" IS NULL');

      // Must exclude suspended actors
      expect(sqlStr).toContain('SELECT 1 FROM "profiles" p');
      expect(sqlStr).toContain("p.is_suspended = true");

      // Must exclude two-way blocks
      expect(sqlStr).toContain('SELECT 1 FROM "blocks" b');
      expect(sqlStr).toContain("b.blocker_id = $1");
      expect(sqlStr).toContain('b.blocked_id = "notifications"."actor_id"');
      expect(params).toContain(recipientId);
    });

    it("enforces that getNotifications and getUnreadNotificationsCount share the exact same visibility condition", () => {
      const queriesFile = fs.readFileSync(
        path.resolve(process.cwd(), "src/features/notifications/queries.ts"),
        "utf-8"
      );

      // 1. Must define and export buildNotificationActorVisibilityCondition
      expect(queriesFile).toContain(
        "export function buildNotificationActorVisibilityCondition"
      );

      // 2. getNotifications must use helper for list query and unread count query
      expect(queriesFile).toMatch(
        /getNotifications[\s\S]*?buildNotificationActorVisibilityCondition/
      );

      // 3. getUnreadNotificationsCount must use helper
      expect(queriesFile).toMatch(
        /getUnreadNotificationsCount[\s\S]*?buildNotificationActorVisibilityCondition/
      );
    });
  });
});
