import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { CommentsSection } from "./comments-section";
import type { CommentItem } from "@/features/comments/queries";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/review/rev-123",
}));

vi.mock("@/hooks/use-require-auth", () => ({
  useRequireAuth: () => ({
    requireAuth: (fn: () => void) => fn(),
  }),
}));

describe("CommentsSection Server-Rendered Initial Comments", () => {
  it("renders initialComments immediately into server HTML without client loading state", () => {
    const mockComments: CommentItem[] = [
      {
        id: "comment-1",
        reviewId: "rev-123",
        collectionId: null,
        author: {
          id: "user-1",
          username: "otakureviewer",
          displayName: "Otaku Reviewer",
          avatarColor: "#2ef2a8",
        },
        parentId: null,
        body: "This is a masterpiece of anime storytelling!",
        containsSpoilers: false,
        deletedAt: null,
        isDeleted: false,
        isBlocked: false,
        replyCount: 2,
        createdAt: new Date("2026-01-01T10:00:00Z"),
        updatedAt: new Date("2026-01-01T10:00:00Z"),
      },
      {
        id: "comment-2",
        reviewId: "rev-123",
        collectionId: null,
        author: {
          id: "user-2",
          username: "mangafan",
          displayName: "Manga Fan",
          avatarColor: "#3b82f6",
        },
        parentId: null,
        body: "Agreed, the pacing and animation in the finale were top tier.",
        containsSpoilers: false,
        deletedAt: null,
        isDeleted: false,
        isBlocked: false,
        replyCount: 0,
        createdAt: new Date("2026-01-01T11:00:00Z"),
        updatedAt: new Date("2026-01-01T11:00:00Z"),
      },
    ];

    const html = renderToString(
      <CommentsSection
        targetType="review"
        targetId="rev-123"
        initialCommentCount={2}
        initialComments={mockComments}
      />
    );

    // Verify comment contents exist in the rendered markup
    expect(html).toContain("This is a masterpiece of anime storytelling!");
    expect(html).toContain(
      "Agreed, the pacing and animation in the finale were top tier."
    );

    // Verify author names and usernames are present
    expect(html).toContain("Otaku Reviewer");
    expect(html).toContain("otakureviewer");
    expect(html).toContain("Manga Fan");
    expect(html).toContain("mangafan");

    // Verify that loading skeleton is NOT rendered
    expect(html).not.toContain("animate-pulse");
  });
});
