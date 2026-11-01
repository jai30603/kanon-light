import { describe, it, expect } from "vitest";
import {
  isReviewIndexable,
  isPostIndexable,
  MIN_INDEXABLE_REVIEW_CHARS,
  MIN_INDEXABLE_POST_CHARS,
  createPermalinkDescription,
} from "./rules";

describe("Review Permalink Indexability Invariants", () => {
  const baseValidInput = {
    masterIndexingAllowed: true,
    permalinksEnabled: true,
    isSpoiler: false,
    bodyLength: 200,
    author: {
      isPrivate: false,
      isSuspended: false,
      searchIndexingOptOut: false,
    },
    title: {
      isPublishable: true,
    },
  };

  it("returns true for a fully eligible review", () => {
    expect(isReviewIndexable(baseValidInput)).toBe(true);
  });

  it("returns false if master indexing switch is off", () => {
    expect(
      isReviewIndexable({
        ...baseValidInput,
        masterIndexingAllowed: false,
      })
    ).toBe(false);
  });

  it("returns false if permalinks master switch is disabled", () => {
    expect(
      isReviewIndexable({
        ...baseValidInput,
        permalinksEnabled: false,
      })
    ).toBe(false);
  });

  it("returns false if review contains story spoilers", () => {
    expect(
      isReviewIndexable({
        ...baseValidInput,
        isSpoiler: true,
      })
    ).toBe(false);
  });

  it("returns false if review text length is below minimum threshold (150 chars)", () => {
    expect(MIN_INDEXABLE_REVIEW_CHARS).toBe(150);
    expect(
      isReviewIndexable({
        ...baseValidInput,
        bodyLength: 149,
      })
    ).toBe(false);
    expect(
      isReviewIndexable({
        ...baseValidInput,
        bodyLength: 150,
      })
    ).toBe(true);
  });

  it("returns false if author is private", () => {
    expect(
      isReviewIndexable({
        ...baseValidInput,
        author: {
          ...baseValidInput.author,
          isPrivate: true,
        },
      })
    ).toBe(false);
  });

  it("returns false if author is suspended", () => {
    expect(
      isReviewIndexable({
        ...baseValidInput,
        author: {
          ...baseValidInput.author,
          isSuspended: true,
        },
      })
    ).toBe(false);
  });

  it("returns false if author has opted out of search indexing", () => {
    expect(
      isReviewIndexable({
        ...baseValidInput,
        author: {
          ...baseValidInput.author,
          searchIndexingOptOut: true,
        },
      })
    ).toBe(false);
  });

  it("returns false if the reviewed title is not publishable", () => {
    expect(
      isReviewIndexable({
        ...baseValidInput,
        title: {
          isPublishable: false,
        },
      })
    ).toBe(false);
  });
});

describe("Permalink Description Sanitizer", () => {
  it("cleans and truncates to 160 characters with ellipsis", () => {
    const longText =
      "This is a masterpiece that completely redefined the genre of anime storytelling. Every episode delivers extraordinary emotional weight and impeccable character depth. [Written by MAL Rewrite]";
    const desc = createPermalinkDescription(longText, 100);
    expect(desc).not.toContain("[Written by MAL Rewrite]");
    expect(desc.length).toBeLessThanOrEqual(100);
    expect(desc.endsWith("…")).toBe(true);
  });
});

describe("Post Permalink Indexability Invariants", () => {
  const baseValidPost = {
    masterIndexingAllowed: true,
    permalinksEnabled: true,
    postType: "text_post",
    bodyLength: 250,
    author: {
      isPrivate: false,
      isSuspended: false,
      searchIndexingOptOut: false,
    },
  };

  it("returns true for a long, eligible text post", () => {
    expect(isPostIndexable(baseValidPost)).toBe(true);
  });

  it("enforces MIN_INDEXABLE_POST_CHARS = 200 for text posts", () => {
    expect(MIN_INDEXABLE_POST_CHARS).toBe(200);
    expect(
      isPostIndexable({
        ...baseValidPost,
        bodyLength: 199,
      })
    ).toBe(false);
    expect(
      isPostIndexable({
        ...baseValidPost,
        bodyLength: 200,
      })
    ).toBe(true);
  });

  it("returns false if master indexing or permalinks disabled", () => {
    expect(
      isPostIndexable({
        ...baseValidPost,
        masterIndexingAllowed: false,
      })
    ).toBe(false);
    expect(
      isPostIndexable({
        ...baseValidPost,
        permalinksEnabled: false,
      })
    ).toBe(false);
  });

  it("returns false if author is private, suspended, or opted out", () => {
    expect(
      isPostIndexable({
        ...baseValidPost,
        author: { ...baseValidPost.author, isPrivate: true },
      })
    ).toBe(false);
    expect(
      isPostIndexable({
        ...baseValidPost,
        author: { ...baseValidPost.author, isSuspended: true },
      })
    ).toBe(false);
    expect(
      isPostIndexable({
        ...baseValidPost,
        author: { ...baseValidPost.author, searchIndexingOptOut: true },
      })
    ).toBe(false);
  });

  it("returns false if sharedTitle is not publishable", () => {
    expect(
      isPostIndexable({
        ...baseValidPost,
        postType: "verdict_share",
        sharedTitle: { isPublishable: false },
      })
    ).toBe(false);
    expect(
      isPostIndexable({
        ...baseValidPost,
        postType: "verdict_share",
        sharedTitle: { isPublishable: true },
      })
    ).toBe(true);
  });

  it("returns false if shared review is a spoiler or title unpublishable", () => {
    expect(
      isPostIndexable({
        ...baseValidPost,
        postType: "review",
        review: { isSpoiler: true, titleIsPublishable: true },
      })
    ).toBe(false);
    expect(
      isPostIndexable({
        ...baseValidPost,
        postType: "review",
        review: { isSpoiler: false, titleIsPublishable: false },
      })
    ).toBe(false);
    expect(
      isPostIndexable({
        ...baseValidPost,
        postType: "review",
        review: { isSpoiler: false, titleIsPublishable: true },
      })
    ).toBe(true);
  });

  it("returns false if shared collection is unlisted or hidden", () => {
    expect(
      isPostIndexable({
        ...baseValidPost,
        postType: "collection_share",
        collection: {
          isPublic: true,
          directoryUnlisted: true,
          adminHiddenFromDirectory: false,
        },
      })
    ).toBe(false);
    expect(
      isPostIndexable({
        ...baseValidPost,
        postType: "collection_share",
        collection: {
          isPublic: true,
          directoryUnlisted: false,
          adminHiddenFromDirectory: false,
        },
      })
    ).toBe(true);
  });
});
