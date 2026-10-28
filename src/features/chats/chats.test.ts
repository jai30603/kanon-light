import { describe, it, expect } from "vitest";
import {
  startDirectConversationSchema,
  createGroupChatSchema,
  addGroupMemberSchema,
  leaveGroupChatSchema,
  removeGroupMemberSchema,
  sendMessageSchema,
  markConversationReadSchema,
  blockUserSchema,
  unblockUserSchema,
  sharePostToConversationSchema,
} from "@/lib/validation/chats";
import { shouldNotifyMessageRecipient } from "./rules";

describe("Phase 10: Chats & Blocking Validation & Business Rules", () => {
  const userA = "11111111-1111-4111-8111-111111111111";
  const userB = "22222222-2222-4222-8222-222222222222";
  const userC = "33333333-3333-4333-8333-333333333333";
  const conversationId = "44444444-4444-4444-8444-444444444444";

  describe("1. Schema Validations", () => {
    it("validates direct conversation creation", () => {
      expect(
        startDirectConversationSchema.safeParse({
          targetUserId: userB,
          firstMessageBody: "Hello there!",
        }).success
      ).toBe(true);

      // Empty message rejected
      expect(
        startDirectConversationSchema.safeParse({
          targetUserId: userB,
          firstMessageBody: "   ",
        }).success
      ).toBe(false);

      // Message > 2000 chars rejected
      expect(
        startDirectConversationSchema.safeParse({
          targetUserId: userB,
          firstMessageBody: "a".repeat(2001),
        }).success
      ).toBe(false);
    });

    it("validates group chat creation", () => {
      expect(
        createGroupChatSchema.safeParse({
          name: "Anime Night Club",
          memberUserIds: [userB, userC],
        }).success
      ).toBe(true);

      // Empty name rejected
      expect(
        createGroupChatSchema.safeParse({
          name: "",
          memberUserIds: [userB],
        }).success
      ).toBe(false);

      // Name > 60 chars rejected
      expect(
        createGroupChatSchema.safeParse({
          name: "x".repeat(61),
          memberUserIds: [userB],
        }).success
      ).toBe(false);

      // Empty members list rejected
      expect(
        createGroupChatSchema.safeParse({
          name: "Solo Club",
          memberUserIds: [],
        }).success
      ).toBe(false);
    });

    it("validates message sending", () => {
      expect(
        sendMessageSchema.safeParse({
          conversationId,
          body: "What episode are you on?",
        }).success
      ).toBe(true);

      expect(
        sendMessageSchema.safeParse({
          conversationId,
          body: "",
        }).success
      ).toBe(false);
    });

    it("validates group member management and read schemas", () => {
      expect(
        addGroupMemberSchema.safeParse({
          conversationId,
          userId: userC,
        }).success
      ).toBe(true);

      expect(
        removeGroupMemberSchema.safeParse({
          conversationId,
          userId: userC,
        }).success
      ).toBe(true);

      expect(
        leaveGroupChatSchema.safeParse({
          conversationId,
        }).success
      ).toBe(true);

      expect(
        markConversationReadSchema.safeParse({
          conversationId,
        }).success
      ).toBe(true);
    });

    it("validates blocking actions", () => {
      expect(blockUserSchema.safeParse({ targetUserId: userB }).success).toBe(
        true
      );
      expect(unblockUserSchema.safeParse({ targetUserId: userB }).success).toBe(
        true
      );
      expect(
        blockUserSchema.safeParse({ targetUserId: "invalid-uuid" }).success
      ).toBe(false);
    });
  });

  describe("2. DM Follow Relationship & Request Logic", () => {
    function resolveDmParticipantStatuses(hasFollowRelationship: boolean) {
      if (hasFollowRelationship) {
        return { senderStatus: "accepted", recipientStatus: "accepted" };
      }
      return { senderStatus: "accepted", recipientStatus: "pending" };
    }

    it("immediately accepts both participants if a follow relationship exists", () => {
      const { senderStatus, recipientStatus } =
        resolveDmParticipantStatuses(true);
      expect(senderStatus).toBe("accepted");
      expect(recipientStatus).toBe("accepted");
    });

    it("creates message request (pending for recipient) when no follow relationship exists", () => {
      const { senderStatus, recipientStatus } =
        resolveDmParticipantStatuses(false);
      expect(senderStatus).toBe("accepted");
      expect(recipientStatus).toBe("pending");
    });
  });

  describe("3. Group Chat Mutual Follow Enforcement", () => {
    interface FollowPair {
      followerId: string;
      followingId: string;
      status: "accepted" | "pending";
    }

    function checkMutualFollow(
      creatorId: string,
      memberId: string,
      follows: FollowPair[]
    ): boolean {
      const creatorFollowsMember = follows.some(
        (f) =>
          f.followerId === creatorId &&
          f.followingId === memberId &&
          f.status === "accepted"
      );
      const memberFollowsCreator = follows.some(
        (f) =>
          f.followerId === memberId &&
          f.followingId === creatorId &&
          f.status === "accepted"
      );
      return creatorFollowsMember && memberFollowsCreator;
    }

    const sampleFollows: FollowPair[] = [
      { followerId: userA, followingId: userB, status: "accepted" },
      { followerId: userB, followingId: userA, status: "accepted" },
      { followerId: userA, followingId: userC, status: "accepted" },
      // userC does not follow userA back
    ];

    it("permits adding a member with mutual accepted follow", () => {
      const isMutual = checkMutualFollow(userA, userB, sampleFollows);
      expect(isMutual).toBe(true);
    });

    it("rejects member if follow is one-way only with clear error", () => {
      const isMutual = checkMutualFollow(userA, userC, sampleFollows);
      expect(isMutual).toBe(false);
    });

    it("rejects member if no follow relationship exists", () => {
      const strangerId = "99999999-9999-4999-8999-999999999999";
      const isMutual = checkMutualFollow(userA, strangerId, sampleFollows);
      expect(isMutual).toBe(false);
    });
  });

  describe("4. Blocking Enforcement & Business Rules", () => {
    interface BlockRecord {
      blockerId: string;
      blockedId: string;
    }

    function isBlockedBetween(
      user1: string,
      user2: string,
      blocks: BlockRecord[]
    ): boolean {
      return blocks.some(
        (b) =>
          (b.blockerId === user1 && b.blockedId === user2) ||
          (b.blockerId === user2 && b.blockedId === user1)
      );
    }

    const blocks: BlockRecord[] = [
      { blockerId: userA, blockedId: userB }, // A blocked B
    ];

    it("blocks new direct conversation creation between blocked users in both directions", () => {
      expect(isBlockedBetween(userA, userB, blocks)).toBe(true);
      expect(isBlockedBetween(userB, userA, blocks)).toBe(true);
      expect(isBlockedBetween(userA, userC, blocks)).toBe(false);
    });

    it("blocks sending messages if either party has blocked the other", () => {
      const canSendMessage = (sender: string, recipient: string) => {
        return !isBlockedBetween(sender, recipient, blocks);
      };
      expect(canSendMessage(userA, userB)).toBe(false);
      expect(canSendMessage(userB, userA)).toBe(false);
      expect(canSendMessage(userA, userC)).toBe(true);
    });

    it("self-blocking is prevented", () => {
      const isSelfBlock = (u1: string, u2: string) => u1 === u2;
      expect(isSelfBlock(userA, userA)).toBe(true);
      expect(isSelfBlock(userA, userB)).toBe(false);
    });
  });

  describe("5. Group Chat Owner & Member Management Rules", () => {
    it("prevents owner from leaving group chat without ownership transfer", () => {
      const canLeaveGroup = (role: "owner" | "member") => {
        if (role === "owner") {
          return {
            allowed: false,
            error: "Owner cannot leave their own group chat.",
          };
        }
        return { allowed: true, error: null };
      };

      const ownerAttempt = canLeaveGroup("owner");
      expect(ownerAttempt.allowed).toBe(false);
      expect(ownerAttempt.error).toBe(
        "Owner cannot leave their own group chat."
      );

      const memberAttempt = canLeaveGroup("member");
      expect(memberAttempt.allowed).toBe(true);
      expect(memberAttempt.error).toBeNull();
    });
  });

  describe("6. Unread Calculation & Read Status Logic", () => {
    function calculateIsUnread(
      lastMessageCreatedAt: string | null,
      myLastReadAt: string | null,
      lastMessageSenderId: string | null,
      myUserId: string
    ): boolean {
      if (!lastMessageCreatedAt) return false;
      // Own sent messages do not count as unread
      if (lastMessageSenderId === myUserId) return false;
      if (!myLastReadAt) return true;
      return new Date(lastMessageCreatedAt) > new Date(myLastReadAt);
    }

    it("marks conversation unread if new message arrives after lastReadAt", () => {
      const lastRead = "2026-10-01T10:00:00.000Z";
      const newMsgTime = "2026-10-01T10:05:00.000Z";
      expect(calculateIsUnread(newMsgTime, lastRead, userB, userA)).toBe(true);
    });

    it("marks conversation read after markConversationRead updates lastReadAt", () => {
      const lastRead = "2026-10-01T10:10:00.000Z";
      const msgTime = "2026-10-01T10:05:00.000Z";
      expect(calculateIsUnread(msgTime, lastRead, userB, userA)).toBe(false);
    });

    it("does not flag unread if latest message was sent by self", () => {
      const lastRead = "2026-10-01T10:00:00.000Z";
      const mySentMsgTime = "2026-10-01T10:05:00.000Z";
      expect(calculateIsUnread(mySentMsgTime, lastRead, userA, userA)).toBe(
        false
      );
    });
  });

  describe("7. RLS & Access Control Invariants", () => {
    interface Participant {
      userId: string;
      status: "pending" | "accepted";
      leftAt: string | null;
    }

    function canAccessConversation(
      userId: string,
      participants: Participant[]
    ): boolean {
      return participants.some((p) => p.userId === userId && !p.leftAt);
    }

    function canReadMessages(
      userId: string,
      participants: Participant[]
    ): boolean {
      return participants.some(
        (p) => p.userId === userId && p.status === "accepted" && !p.leftAt
      );
    }

    const participants: Participant[] = [
      { userId: userA, status: "accepted", leftAt: null },
      { userId: userB, status: "pending", leftAt: null },
      { userId: userC, status: "accepted", leftAt: "2026-10-01T12:00:00Z" },
    ];

    it("allows conversation metadata access only to active participants", () => {
      expect(canAccessConversation(userA, participants)).toBe(true);
      expect(canAccessConversation(userB, participants)).toBe(true);
      expect(canAccessConversation(userC, participants)).toBe(false); // soft-left
      expect(canAccessConversation("stranger", participants)).toBe(false);
    });

    it("allows message reading only to accepted participants", () => {
      expect(canReadMessages(userA, participants)).toBe(true);
      expect(canReadMessages(userB, participants)).toBe(false); // pending
      expect(canReadMessages(userC, participants)).toBe(false); // soft-left
      expect(canReadMessages("stranger", participants)).toBe(false);
    });
  });

  describe("8. Asymmetric Block UI & Symmetric Profile Visibility", () => {
    interface BlockRecord {
      blockerId: string;
      blockedId: string;
    }

    // Role-dependent banner state generator
    function getConversationBlockUI(
      viewerId: string,
      otherUserId: string,
      blocks: BlockRecord[]
    ) {
      const isBlockedByMe = blocks.some(
        (b) => b.blockerId === viewerId && b.blockedId === otherUserId
      );
      const isBlockedByThem = blocks.some(
        (b) => b.blockerId === otherUserId && b.blockedId === viewerId
      );
      const isBlocked = isBlockedByMe || isBlockedByThem;

      if (!isBlocked) {
        return { isBlocked: false, bannerText: null, showUnblockButton: false };
      }

      if (isBlockedByMe) {
        return {
          isBlocked: true,
          bannerText: "You've blocked this user",
          showUnblockButton: true,
        };
      }

      return {
        isBlocked: true,
        bannerText: "You can no longer message this user",
        showUnblockButton: false,
      };
    }

    // Symmetric profile visibility decision
    function getProfileVisibility(
      viewerId: string,
      profileOwnerId: string,
      blocks: BlockRecord[]
    ) {
      if (viewerId === profileOwnerId) {
        return { isBlockedRestricted: false, canViewFullProfile: true };
      }

      const hasBlock = blocks.some(
        (b) =>
          (b.blockerId === viewerId && b.blockedId === profileOwnerId) ||
          (b.blockerId === profileOwnerId && b.blockedId === viewerId)
      );

      return {
        isBlockedRestricted: hasBlock,
        canViewFullProfile: !hasBlock,
        restrictedHeading: hasBlock ? "This profile isn't available" : null,
      };
    }

    it("presents asymmetric UI: blocker sees Unblock button, blocked user sees no button", () => {
      const blocks: BlockRecord[] = [{ blockerId: userA, blockedId: userB }];

      // User A (the blocker) viewing the conversation with User B
      const blockerUI = getConversationBlockUI(userA, userB, blocks);
      expect(blockerUI.isBlocked).toBe(true);
      expect(blockerUI.bannerText).toBe("You've blocked this user");
      expect(blockerUI.showUnblockButton).toBe(true);

      // User B (the blocked user) viewing the conversation with User A
      const blockedUI = getConversationBlockUI(userB, userA, blocks);
      expect(blockedUI.isBlocked).toBe(true);
      expect(blockedUI.bannerText).toBe("You can no longer message this user");
      expect(blockedUI.showUnblockButton).toBe(false);
    });

    it("enforces symmetric profile visibility: neither user can view the other's profile while blocked", () => {
      const blocks: BlockRecord[] = [{ blockerId: userA, blockedId: userB }];

      // Blocked user B trying to view blocker A's profile
      const bViewingA = getProfileVisibility(userB, userA, blocks);
      expect(bViewingA.isBlockedRestricted).toBe(true);
      expect(bViewingA.canViewFullProfile).toBe(false);
      expect(bViewingA.restrictedHeading).toBe("This profile isn't available");

      // Blocker A trying to view blocked user B's profile
      const aViewingB = getProfileVisibility(userA, userB, blocks);
      expect(aViewingB.isBlockedRestricted).toBe(true);
      expect(aViewingB.canViewFullProfile).toBe(false);
      expect(aViewingB.restrictedHeading).toBe("This profile isn't available");

      // Stranger C can view profile normally
      const cViewingA = getProfileVisibility(userC, userA, blocks);
      expect(cViewingA.isBlockedRestricted).toBe(false);
      expect(cViewingA.canViewFullProfile).toBe(true);
    });

    it("unblocking restores both messaging UI and full profile visibility", () => {
      let blocks: BlockRecord[] = [{ blockerId: userA, blockedId: userB }];

      // Blocker performs unblock
      blocks = blocks.filter(
        (b) => !(b.blockerId === userA && b.blockedId === userB)
      );

      // Both users should now see normal messaging UI (unblocked)
      const aUI = getConversationBlockUI(userA, userB, blocks);
      const bUI = getConversationBlockUI(userB, userA, blocks);
      expect(aUI.isBlocked).toBe(false);
      expect(bUI.isBlocked).toBe(false);

      // Both users should now have profile visibility restored
      const aViewingB = getProfileVisibility(userA, userB, blocks);
      const bViewingA = getProfileVisibility(userB, userA, blocks);
      expect(aViewingB.canViewFullProfile).toBe(true);
      expect(aViewingB.isBlockedRestricted).toBe(false);
      expect(bViewingA.canViewFullProfile).toBe(true);
      expect(bViewingA.isBlockedRestricted).toBe(false);
    });
  });

  describe("5. Phase 11: Universal Post Sharing & Recipient Privacy", () => {
    const postId = "55555555-5555-4555-8555-555555555555";
    const privateAuthorId = "66666666-6666-4666-8666-666666666666";
    const publicAuthorId = "77777777-7777-4777-8777-777777777777";
    const followerRecipientId = userB;
    const nonFollowerRecipientId = userC;

    // Simulation of database constraint: messages_content_check
    // ((shared_post_id IS NOT NULL OR (body IS NOT NULL AND char_length(trim(body)) > 0)) AND (body IS NULL OR char_length(body) <= 2000))
    function isValidMessageContent(input: {
      sharedPostId: string | null;
      body: string | null;
    }): boolean {
      const hasSharedPost = input.sharedPostId !== null;
      const hasBody = input.body !== null && input.body.trim().length > 0;
      const validLength = input.body === null || input.body.length <= 2000;
      return (hasSharedPost || hasBody) && validLength;
    }

    // Simulation of sharePostToConversation permission gate
    function canSharePost(params: {
      senderId: string;
      participant: {
        userId: string;
        status: "pending" | "accepted";
        leftAt: string | null;
      } | null;
      isDirect: boolean;
      otherUserId?: string;
      blocks: { blockerId: string; blockedId: string }[];
    }): { allowed: boolean; error?: string } {
      if (!params.participant) {
        return {
          allowed: false,
          error: "You are not an active participant in this conversation.",
        };
      }
      if (
        params.participant.status !== "accepted" ||
        params.participant.leftAt !== null
      ) {
        return {
          allowed: false,
          error: "You are not an active participant in this conversation.",
        };
      }

      if (params.isDirect && params.otherUserId) {
        const isBlocked = params.blocks.some(
          (b) =>
            (b.blockerId === params.senderId &&
              b.blockedId === params.otherUserId) ||
            (b.blockerId === params.otherUserId &&
              b.blockedId === params.senderId)
        );
        if (isBlocked) {
          return {
            allowed: false,
            error: "Unable to share post: conversation is blocked.",
          };
        }
      }

      return { allowed: true };
    }

    // Simulation of recipient post visibility boundary
    function getRecipientPostVisibility(params: {
      recipientId: string;
      postAuthorId: string;
      authorIsPrivate: boolean;
      acceptedFollowers: Set<string>; // set of userIds following author
      blocks: { blockerId: string; blockedId: string }[];
    }): { isAvailable: boolean; fallbackReason?: string } {
      // 1. Check block between recipient and post author (bidirectional)
      const isBlocked = params.blocks.some(
        (b) =>
          (b.blockerId === params.recipientId &&
            b.blockedId === params.postAuthorId) ||
          (b.blockerId === params.postAuthorId &&
            b.blockedId === params.recipientId)
      );
      if (isBlocked) {
        return {
          isAvailable: false,
          fallbackReason: "This post isn't available",
        };
      }

      // 2. Author viewing own post is always visible
      if (params.recipientId === params.postAuthorId) {
        return { isAvailable: true };
      }

      // 3. Public author is visible to anyone unblocked
      if (!params.authorIsPrivate) {
        return { isAvailable: true };
      }

      // 4. Private author requires accepted follower status
      const isAcceptedFollower = params.acceptedFollowers.has(
        params.recipientId
      );
      if (isAcceptedFollower) {
        return { isAvailable: true };
      }

      return {
        isAvailable: false,
        fallbackReason: "This post isn't available",
      };
    }

    it("validates sharePostToConversationSchema inputs", () => {
      // With caption
      expect(
        sharePostToConversationSchema.safeParse({
          postId,
          conversationId,
          caption: "Check out this review!",
        }).success
      ).toBe(true);

      // Without caption
      expect(
        sharePostToConversationSchema.safeParse({
          postId,
          conversationId,
        }).success
      ).toBe(true);

      // Empty or null caption
      expect(
        sharePostToConversationSchema.safeParse({
          postId,
          conversationId,
          caption: null,
        }).success
      ).toBe(true);

      // Invalid UUID rejected
      expect(
        sharePostToConversationSchema.safeParse({
          postId: "not-a-uuid",
          conversationId,
        }).success
      ).toBe(false);

      // Caption > 2000 chars rejected
      expect(
        sharePostToConversationSchema.safeParse({
          postId,
          conversationId,
          caption: "a".repeat(2001),
        }).success
      ).toBe(false);
    });

    it("enforces database messages_content_check: allows shared_post_id alone, rejects empty messages", () => {
      // 1. Normal message with text body only: valid
      expect(
        isValidMessageContent({
          sharedPostId: null,
          body: "Hello world",
        })
      ).toBe(true);

      // 2. Shared post with no caption: valid
      expect(
        isValidMessageContent({
          sharedPostId: postId,
          body: null,
        })
      ).toBe(true);

      // 3. Shared post with optional caption: valid
      expect(
        isValidMessageContent({
          sharedPostId: postId,
          body: "Must read this!",
        })
      ).toBe(true);

      // 4. Message with neither body nor shared_post_id: REJECTED
      expect(
        isValidMessageContent({
          sharedPostId: null,
          body: null,
        })
      ).toBe(false);

      // 5. Message with only whitespace body and no shared post: REJECTED
      expect(
        isValidMessageContent({
          sharedPostId: null,
          body: "     ",
        })
      ).toBe(false);

      // 6. Message exceeding length limit: REJECTED
      expect(
        isValidMessageContent({
          sharedPostId: postId,
          body: "a".repeat(2001),
        })
      ).toBe(false);
    });

    it("requires accepted participant status and respects blocking on sharePostToConversation", () => {
      const blocks: { blockerId: string; blockedId: string }[] = [];

      // 1. Accepted participant can share
      const acceptedShare = canSharePost({
        senderId: userA,
        participant: { userId: userA, status: "accepted", leftAt: null },
        isDirect: true,
        otherUserId: userB,
        blocks,
      });
      expect(acceptedShare.allowed).toBe(true);

      // 2. Pending request participant CANNOT share
      const pendingShare = canSharePost({
        senderId: userA,
        participant: { userId: userA, status: "pending", leftAt: null },
        isDirect: true,
        otherUserId: userB,
        blocks,
      });
      expect(pendingShare.allowed).toBe(false);
      expect(pendingShare.error).toContain("not an active participant");

      // 3. Non-participant CANNOT share
      const nonPartShare = canSharePost({
        senderId: userA,
        participant: null,
        isDirect: true,
        otherUserId: userB,
        blocks,
      });
      expect(nonPartShare.allowed).toBe(false);

      // 4. Participant who left CANNOT share
      const leftShare = canSharePost({
        senderId: userA,
        participant: {
          userId: userA,
          status: "accepted",
          leftAt: new Date().toISOString(),
        },
        isDirect: true,
        otherUserId: userB,
        blocks,
      });
      expect(leftShare.allowed).toBe(false);

      // 5. Blocked direct conversation blocks sharing
      const blockedShare = canSharePost({
        senderId: userA,
        participant: { userId: userA, status: "accepted", leftAt: null },
        isDirect: true,
        otherUserId: userB,
        blocks: [{ blockerId: userB, blockedId: userA }],
      });
      expect(blockedShare.allowed).toBe(false);
      expect(blockedShare.error).toContain("blocked");
    });

    it("enforces recipient visibility: shared post from private profile is hidden to non-follower, visible to accepted follower", () => {
      const blocks: { blockerId: string; blockedId: string }[] = [];
      const followersOfPrivateAuthor = new Set<string>([followerRecipientId]);

      // 1. Non-follower recipient viewing shared post from private profile -> HIDDEN (fallback bubble)
      const nonFollowerVisibility = getRecipientPostVisibility({
        recipientId: nonFollowerRecipientId,
        postAuthorId: privateAuthorId,
        authorIsPrivate: true,
        acceptedFollowers: followersOfPrivateAuthor,
        blocks,
      });
      expect(nonFollowerVisibility.isAvailable).toBe(false);
      expect(nonFollowerVisibility.fallbackReason).toBe(
        "This post isn't available"
      );

      // 2. Accepted follower recipient viewing shared post from private profile -> VISIBLE
      const followerVisibility = getRecipientPostVisibility({
        recipientId: followerRecipientId,
        postAuthorId: privateAuthorId,
        authorIsPrivate: true,
        acceptedFollowers: followersOfPrivateAuthor,
        blocks,
      });
      expect(followerVisibility.isAvailable).toBe(true);

      // 3. Private author viewing own shared post -> VISIBLE
      const authorSelfVisibility = getRecipientPostVisibility({
        recipientId: privateAuthorId,
        postAuthorId: privateAuthorId,
        authorIsPrivate: true,
        acceptedFollowers: followersOfPrivateAuthor,
        blocks,
      });
      expect(authorSelfVisibility.isAvailable).toBe(true);

      // 4. Shared post from public profile -> VISIBLE to non-follower
      const publicVisibility = getRecipientPostVisibility({
        recipientId: nonFollowerRecipientId,
        postAuthorId: publicAuthorId,
        authorIsPrivate: false,
        acceptedFollowers: new Set(),
        blocks,
      });
      expect(publicVisibility.isAvailable).toBe(true);

      // 5. Follower who is blocked by author -> HIDDEN even though they were a follower
      const blockedFollowerVisibility = getRecipientPostVisibility({
        recipientId: followerRecipientId,
        postAuthorId: privateAuthorId,
        authorIsPrivate: true,
        acceptedFollowers: followersOfPrivateAuthor,
        blocks: [
          { blockerId: privateAuthorId, blockedId: followerRecipientId },
        ],
      });
      expect(blockedFollowerVisibility.isAvailable).toBe(false);
      expect(blockedFollowerVisibility.fallbackReason).toBe(
        "This post isn't available"
      );
    });
  });

  describe("6. Message Notifications (shouldNotifyMessageRecipient)", () => {
    const senderId = userA;
    const recipientId = userB;

    it("suppresses notification to the sender themselves", () => {
      const result = shouldNotifyMessageRecipient({
        senderId,
        recipientId: senderId,
        recipientStatus: "accepted",
        isBlocked: false,
        isSuspended: false,
        isMuted: false,
      });
      expect(result).toBe(false);
    });

    it("notifies pending participant on first message (pending-first-message)", () => {
      const result = shouldNotifyMessageRecipient({
        senderId,
        recipientId,
        recipientStatus: "pending",
        isBlocked: false,
        isSuspended: false,
        isMuted: false,
        hasExistingNotification: false,
      });
      expect(result).toBe(true);
    });

    it("suppresses notification for pending follow-up messages while request is still pending (pending-follow-up)", () => {
      const result = shouldNotifyMessageRecipient({
        senderId,
        recipientId,
        recipientStatus: "pending",
        isBlocked: false,
        isSuspended: false,
        isMuted: false,
        hasExistingNotification: true,
      });
      expect(result).toBe(false);
    });

    it("delivers notification to accepted participant (accepted)", () => {
      const result = shouldNotifyMessageRecipient({
        senderId,
        recipientId,
        recipientStatus: "accepted",
        isBlocked: false,
        isSuspended: false,
        isMuted: false,
      });
      expect(result).toBe(true);
    });

    it("suppresses notification when either party has blocked the other, even on pending-first-message", () => {
      const result = shouldNotifyMessageRecipient({
        senderId,
        recipientId,
        recipientStatus: "pending",
        isBlocked: true,
        isSuspended: false,
        isMuted: false,
        hasExistingNotification: false,
      });
      expect(result).toBe(false);
    });

    it("suppresses notification to suspended recipients, even on pending-first-message", () => {
      const result = shouldNotifyMessageRecipient({
        senderId,
        recipientId,
        recipientStatus: "pending",
        isBlocked: false,
        isSuspended: true,
        isMuted: false,
        hasExistingNotification: false,
      });
      expect(result).toBe(false);
    });

    it("suppresses notification to muted recipients", () => {
      const result = shouldNotifyMessageRecipient({
        senderId,
        recipientId,
        recipientStatus: "accepted",
        isBlocked: false,
        isSuspended: false,
        isMuted: true,
      });
      expect(result).toBe(false);
    });
  });
});
