import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ReviewCard } from "@/components/ui/review-card";
import { PostCardShell } from "@/components/feed/post-card-shell";
import { TasteMatchRow } from "@/components/taste/taste-match-row";
import { TasteCircleView } from "@/components/taste/taste-circle-view";
import { RatingPicker } from "@/components/taste/rating-picker";
import { MOCK_REVIEWS } from "@/lib/mock/data";

// MOCK-ONLY REGRESSION TEST:
// Verifies that neither ReviewCard nor PostCardShell renders nested <a> tags
// (which triggers React hydration error "<a> cannot be a descendant of <a>")
// or <a> tags inside <button> elements. Uses pure static HTML rendering with mock data.

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/test",
}));

vi.mock("@/hooks/use-require-auth", () => ({
  useRequireAuth: () => ({
    requireAuth: (fn: () => void) => fn(),
  }),
}));

function assertNoNestedLinksOrButtons(html: string) {
  const tagRegex = /<\/?([a-zA-Z0-9\-]+)(?:\s+[^>]*?)?(\/?)>/g;
  const stack: string[] = [];
  const voidTags = new Set([
    "area",
    "base",
    "br",
    "col",
    "embed",
    "hr",
    "img",
    "input",
    "link",
    "meta",
    "param",
    "source",
    "track",
    "wbr",
  ]);

  let match;
  while ((match = tagRegex.exec(html)) !== null) {
    const fullTag = match[0];
    const tagName = match[1].toLowerCase();
    const isClosing = fullTag.startsWith("</");
    const isSelfClosing = match[2] === "/" || voidTags.has(tagName);

    if (isClosing) {
      const idx = stack.lastIndexOf(tagName);
      if (idx !== -1) {
        stack.splice(idx, stack.length - idx);
      }
    } else if (!isSelfClosing) {
      if (tagName === "a") {
        const hasAnchorAncestor = stack.includes("a");
        expect(
          hasAnchorAncestor,
          `Found <a> tag nested inside another <a> tag in HTML: ${html}`
        ).toBe(false);

        const hasButtonAncestor = stack.includes("button");
        expect(
          hasButtonAncestor,
          `Found <a> tag nested inside a <button> tag in HTML: ${html}`
        ).toBe(false);
      }
      stack.push(tagName);
    }
  }
}

describe("Nested Links and Buttons Regression Tests (Mock-only)", () => {
  it("renders ReviewCard with no <a> inside <a> and no <a> inside <button>", () => {
    const mockReview = MOCK_REVIEWS[0];
    const html = renderToStaticMarkup(
      <ReviewCard
        review={mockReview}
        showTitleLink={true}
        autoOpenComments={false}
      />
    );

    // Verify HTML contains links
    expect(html).toContain('href="/u/cinematic_weeb"');
    expect(html).toContain(`href="/review/${mockReview.id}"`);
    expect(html).toContain(`href="/title/${mockReview.titleSlug}"`);

    // Strict structural hierarchy assertion
    assertNoNestedLinksOrButtons(html);
  });

  it("renders PostCardShell with no <a> inside <a> and no <a> inside <button>", () => {
    const html = renderToStaticMarkup(
      <PostCardShell
        postId="post-xyz-789"
        author={{
          username: "otakureviewer",
          displayName: "Otaku Reviewer",
          avatarColor: "#2ef2a8",
        }}
        createdAt={new Date("2026-01-01T12:00:00Z")}
        postType="text_post"
        footerCta={{
          label: "Explore Title",
          href: "/title/frieren-beyond-journeys-end",
        }}
      >
        <div>Mock post content</div>
      </PostCardShell>
    );

    // Verify HTML contains links
    expect(html).toContain('href="/u/otakureviewer"');
    expect(html).toContain('href="/post/post-xyz-789"');
    expect(html).toContain('href="/title/frieren-beyond-journeys-end"');

    // Strict structural hierarchy assertion
    assertNoNestedLinksOrButtons(html);
  });

  it("renders TasteMatchRow with no <a> inside <a> and no <a> inside <button>", () => {
    const html = renderToStaticMarkup(
      <TasteMatchRow
        match={{
          id: "user-abc-123",
          username: "tastefriend",
          displayName: "Taste Friend",
          avatarColor: "text-primary",
          matchPercent: 88,
          sharedCount: 14,
          confidence: "solid",
          lowVariety: true,
        }}
        currentUserId="viewer-id"
        isFollowing={false}
      />
    );

    // Verify HTML contains profile link and compare link
    expect(html).toContain('href="/u/tastefriend"');
    expect(html).toContain('href="/taste/compare/tastefriend"');
    expect(html).toContain("Compare");

    // Strict structural hierarchy assertion
    assertNoNestedLinksOrButtons(html);
  });

  it("renders RatingPicker with no <a> inside <a> and no <a> inside <button>", () => {
    const html = renderToStaticMarkup(
      <RatingPicker
        titles={[
          {
            id: "title-1",
            slug: "frieren-beyond-journeys-end",
            title: "Frieren: Beyond Journey's End",
            type: "anime",
            year: 2023,
            format: "tv",
            coverImageUrl: null,
          },
        ]}
      />
    );

    // Verify HTML contains title link
    expect(html).toContain('href="/title/frieren-beyond-journeys-end"');

    // Strict structural hierarchy assertion
    assertNoNestedLinksOrButtons(html);
  });

  it("renders TasteCircleView with no <a> inside <a> and no <a> inside <button>", () => {
    const html = renderToStaticMarkup(
      <TasteCircleView
        matches={[
          {
            id: "user-1",
            username: "circlefriend1",
            displayName: "Circle Friend 1",
            avatarColor: "#2ef2a8",
            matchPercent: 92,
            sharedCount: 15,
            confidence: "solid",
            lowVariety: false,
            isTasteTwin: true,
          },
          {
            id: "user-2",
            username: "circlefriend2",
            displayName: "Circle Friend 2",
            avatarColor: "#3b82f6",
            matchPercent: 84,
            sharedCount: 12,
            confidence: "solid",
            lowVariety: false,
          },
        ]}
      />
    );

    // Verify HTML contains compare links
    expect(html).toContain('href="/taste/compare/circlefriend1"');
    expect(html).toContain('href="/taste/compare/circlefriend2"');

    // Strict structural hierarchy assertion
    assertNoNestedLinksOrButtons(html);
  });

  it("fails assertion if HTML contains nested <a> tags", () => {
    const invalidHtml =
      '<div><a href="/u/test"><a href="/nested">link</a></a></div>';
    expect(() => assertNoNestedLinksOrButtons(invalidHtml)).toThrow(
      "Found <a> tag nested inside another <a> tag"
    );
  });

  it("fails assertion if HTML contains <a> tag inside <button>", () => {
    const invalidHtml =
      '<div><button><a href="/nested">link</a></button></div>';
    expect(() => assertNoNestedLinksOrButtons(invalidHtml)).toThrow(
      "Found <a> tag nested inside a <button> tag"
    );
  });
});
