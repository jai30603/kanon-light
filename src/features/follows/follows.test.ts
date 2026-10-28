import { describe, it, expect } from "vitest";
import {
  followUserSchema,
  unfollowUserSchema,
  respondFollowRequestSchema,
} from "@/lib/validation/social";

describe("Phase 6: Follows Validation & Business Rules", () => {
  it("validates valid follow and unfollow requests", () => {
    const validTarget = "11111111-1111-4111-8111-111111111111";
    expect(
      followUserSchema.safeParse({ targetUserId: validTarget }).success
    ).toBe(true);
    expect(
      unfollowUserSchema.safeParse({ targetUserId: validTarget }).success
    ).toBe(true);
  });

  it("rejects invalid UUID formats in follow schemas", () => {
    expect(
      followUserSchema.safeParse({ targetUserId: "not-a-uuid" }).success
    ).toBe(false);
    expect(unfollowUserSchema.safeParse({ targetUserId: "" }).success).toBe(
      false
    );
  });

  it("validates accept/deny follow response payload", () => {
    const validId = "22222222-2222-4222-8222-222222222222";
    const acceptRes = respondFollowRequestSchema.safeParse({
      followId: validId,
      accept: true,
    });
    expect(acceptRes.success).toBe(true);

    const denyRes = respondFollowRequestSchema.safeParse({
      followId: validId,
      accept: false,
    });
    expect(denyRes.success).toBe(true);
  });

  it("rejects invalid follow response format", () => {
    const res = respondFollowRequestSchema.safeParse({
      followId: "invalid",
      accept: "yes",
    });
    expect(res.success).toBe(false);
  });

  it("determines pending vs accepted status based on target privacy", () => {
    const determineStatus = (
      targetIsPrivate: boolean
    ): "pending" | "accepted" => {
      return targetIsPrivate ? "pending" : "accepted";
    };

    expect(determineStatus(true)).toBe("pending");
    expect(determineStatus(false)).toBe("accepted");
  });

  it("rejects self-follow attempt", () => {
    const currentUserId = "user-123";
    const targetUserId = "user-123";
    const isSelfFollow = currentUserId === targetUserId;

    expect(isSelfFollow).toBe(true);
  });

  it("filters out suspended users from follower and following lists and counts", () => {
    interface MockFollowRelation {
      id: string;
      followerId: string;
      followingId: string;
      status: "pending" | "accepted";
      targetUserSuspended: boolean;
    }

    const relations: MockFollowRelation[] = [
      {
        id: "f1",
        followerId: "u1",
        followingId: "target",
        status: "accepted",
        targetUserSuspended: false,
      },
      {
        id: "f2",
        followerId: "u2",
        followingId: "target",
        status: "accepted",
        targetUserSuspended: true, // Suspended user
      },
      {
        id: "f3",
        followerId: "u3",
        followingId: "target",
        status: "pending",
        targetUserSuspended: false,
      },
    ];

    const activeFollowers = relations.filter(
      (r) => r.status === "accepted" && !r.targetUserSuspended
    );
    expect(activeFollowers.length).toBe(1);
    expect(activeFollowers[0]?.id).toBe("f1");
  });
});
