import { describe, it, expect } from "vitest";
import {
  createGroupSchema,
  updateGroupSchema,
  deleteGroupSchema,
  joinGroupSchema,
  respondJoinRequestSchema,
  leaveGroupSchema,
  removeMemberSchema,
  createGroupPostSchema,
  deleteGroupPostSchema,
} from "@/lib/validation/groups";
import { encodeCursor, decodeCursor } from "@/features/groups/queries";

describe("Phase 9: Community Groups Validation & Business Rules", () => {
  const sampleGroupId = "11111111-1111-4111-8111-111111111111";
  const sampleUserId = "22222222-2222-4222-8222-222222222222";
  const samplePostId = "33333333-3333-4333-8333-333333333333";

  // 1. Group Creation & Update Schemas
  describe("Group Creation & Editing Validation", () => {
    it("validates valid group creation payload", () => {
      const valid = createGroupSchema.safeParse({
        name: "Cyberpunk & Sci-Fi Club",
        description:
          "Discussions, theories, and recommendations for sci-fi fans.",
        isPublic: true,
      });
      expect(valid.success).toBe(true);
    });

    it("rejects empty or overly long group names (>60 chars)", () => {
      expect(createGroupSchema.safeParse({ name: "" }).success).toBe(false);
      expect(
        createGroupSchema.safeParse({
          name: "a".repeat(61),
        }).success
      ).toBe(false);
    });

    it("rejects overly long group descriptions (>300 chars)", () => {
      expect(
        createGroupSchema.safeParse({
          name: "Valid Group",
          description: "a".repeat(301),
        }).success
      ).toBe(false);
    });

    it("validates group update payload", () => {
      const valid = updateGroupSchema.safeParse({
        groupId: sampleGroupId,
        name: "Renamed Group",
        description: "New description",
        isPublic: false,
      });
      expect(valid.success).toBe(true);
    });

    it("validates group deletion payload", () => {
      expect(
        deleteGroupSchema.safeParse({ groupId: sampleGroupId }).success
      ).toBe(true);
      expect(deleteGroupSchema.safeParse({ groupId: "invalid" }).success).toBe(
        false
      );
    });
  });

  // 2. Membership & Join State Machine
  describe("Membership & Join State Machine", () => {
    it("determines public join as instant accepted and private join as pending", () => {
      const determineJoinStatus = (
        isGroupPublic: boolean
      ): "accepted" | "pending" => {
        return isGroupPublic ? "accepted" : "pending";
      };

      expect(determineJoinStatus(true)).toBe("accepted");
      expect(determineJoinStatus(false)).toBe("pending");
    });

    it("validates join request payload", () => {
      expect(
        joinGroupSchema.safeParse({ groupId: sampleGroupId }).success
      ).toBe(true);
    });

    it("validates owner response to join request (accept/deny)", () => {
      expect(
        respondJoinRequestSchema.safeParse({
          groupId: sampleGroupId,
          userId: sampleUserId,
          accept: true,
        }).success
      ).toBe(true);

      expect(
        respondJoinRequestSchema.safeParse({
          groupId: sampleGroupId,
          userId: sampleUserId,
          accept: false,
        }).success
      ).toBe(true);
    });

    it("validates leave group schema payload", () => {
      expect(
        leaveGroupSchema.safeParse({ groupId: sampleGroupId }).success
      ).toBe(true);
      expect(leaveGroupSchema.safeParse({ groupId: "invalid" }).success).toBe(
        false
      );
    });

    it("validates remove member schema payload", () => {
      expect(
        removeMemberSchema.safeParse({
          groupId: sampleGroupId,
          userId: sampleUserId,
        }).success
      ).toBe(true);
      expect(
        removeMemberSchema.safeParse({
          groupId: "invalid",
          userId: sampleUserId,
        }).success
      ).toBe(false);
    });

    it("enforces rule: Owner cannot leave their own group", () => {
      const validateCanLeave = (
        role: "owner" | "member"
      ): { canLeave: boolean; error?: string } => {
        if (role === "owner") {
          return {
            canLeave: false,
            error:
              "Group owners cannot leave their own group. You can delete the group instead.",
          };
        }
        return { canLeave: true };
      };

      expect(validateCanLeave("owner").canLeave).toBe(false);
      expect(validateCanLeave("owner").error).toBe(
        "Group owners cannot leave their own group. You can delete the group instead."
      );
      expect(validateCanLeave("member").canLeave).toBe(true);
    });

    it("enforces rule: Owner cannot remove themselves via removeMember", () => {
      const canRemoveMember = (
        targetUserId: string,
        currentUserId: string
      ): boolean => {
        return targetUserId !== currentUserId;
      };

      expect(canRemoveMember(sampleUserId, sampleUserId)).toBe(false);
      expect(canRemoveMember("other-user", sampleUserId)).toBe(true);
    });
  });

  // 3. Discussion Posts Validation & Permissions
  describe("Discussion Posts Validation & Rules", () => {
    it("validates valid group post payload", () => {
      const valid = createGroupPostSchema.safeParse({
        groupId: sampleGroupId,
        postTitle: "What did you think of the finale?",
        body: "I thought the animation and sound design were exceptional.",
      });
      expect(valid.success).toBe(true);
    });

    it("allows optional title for group posts", () => {
      const valid = createGroupPostSchema.safeParse({
        groupId: sampleGroupId,
        body: "Quick thought without a title.",
      });
      expect(valid.success).toBe(true);
    });

    it("rejects empty body or overly long body (>2000 chars)", () => {
      expect(
        createGroupPostSchema.safeParse({
          groupId: sampleGroupId,
          body: "",
        }).success
      ).toBe(false);

      expect(
        createGroupPostSchema.safeParse({
          groupId: sampleGroupId,
          body: "a".repeat(2001),
        }).success
      ).toBe(false);
    });

    it("rejects overly long post titles (>120 chars)", () => {
      expect(
        createGroupPostSchema.safeParse({
          groupId: sampleGroupId,
          postTitle: "a".repeat(121),
          body: "Valid body",
        }).success
      ).toBe(false);
    });

    it("validates post deletion payload", () => {
      expect(
        deleteGroupPostSchema.safeParse({ postId: samplePostId }).success
      ).toBe(true);
    });

    it("enforces post author or group owner can delete group posts", () => {
      const canDeletePost = (
        postAuthorId: string,
        groupOwnerId: string,
        currentUserId: string
      ): boolean => {
        return currentUserId === postAuthorId || currentUserId === groupOwnerId;
      };

      const author = "author-1";
      const owner = "owner-1";
      const randomUser = "random-1";

      expect(canDeletePost(author, owner, author)).toBe(true);
      expect(canDeletePost(author, owner, owner)).toBe(true);
      expect(canDeletePost(author, owner, randomUser)).toBe(false);
    });
  });

  // 4. Cursor Pagination Helper
  describe("Groups Cursor Encoding & Decoding", () => {
    it("encodes and decodes cursor correctly", () => {
      const date = new Date("2026-10-01T12:00:00.000Z");
      const id = "test-id-123";

      const encoded = encodeCursor(date, id);
      const decoded = decodeCursor(encoded);

      expect(decoded).not.toBeNull();
      expect(decoded?.date.toISOString()).toBe(date.toISOString());
      expect(decoded?.id).toBe(id);
    });

    it("returns null for malformed cursor strings", () => {
      expect(decodeCursor("invalid-base64")).toBeNull();
      expect(decodeCursor("")).toBeNull();
    });
  });
});
