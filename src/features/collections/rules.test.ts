import { describe, it, expect } from "vitest";
import {
  isCollectionListable,
  encodeDirectoryCursor,
  decodeDirectoryCursor,
  escapeLikePattern,
  calculateNextLikeCount,
  type IsCollectionListableParams,
} from "./rules";

describe("Collections Directory: isCollectionListable rule", () => {
  const baseValidParams: IsCollectionListableParams = {
    isPublic: true,
    isCreatorPrivate: false,
    isCreatorSuspended: false,
    isAdminHidden: false,
    isDirectoryUnlisted: false,
    isBlocked: false,
    visibleTitleCount: 5,
    isGlobalDirectoryEnabled: true,
  };

  it("returns true when all conditions for public listing are satisfied", () => {
    expect(isCollectionListable(baseValidParams)).toBe(true);
  });

  it("returns false if collection is marked private", () => {
    expect(
      isCollectionListable({
        ...baseValidParams,
        isPublic: false,
      })
    ).toBe(false);
  });

  it("returns false if creator profile is private (even if collection is public)", () => {
    expect(
      isCollectionListable({
        ...baseValidParams,
        isCreatorPrivate: true,
      })
    ).toBe(false);
  });

  it("returns false if creator is suspended", () => {
    expect(
      isCollectionListable({
        ...baseValidParams,
        isCreatorSuspended: true,
      })
    ).toBe(false);
  });

  it("returns false if collection is admin-hidden from directory", () => {
    expect(
      isCollectionListable({
        ...baseValidParams,
        isAdminHidden: true,
      })
    ).toBe(false);
  });

  it("returns false if collection is unlisted by owner", () => {
    expect(
      isCollectionListable({
        ...baseValidParams,
        isDirectoryUnlisted: true,
      })
    ).toBe(false);
  });

  it("returns false if viewer and creator have a block relationship", () => {
    expect(
      isCollectionListable({
        ...baseValidParams,
        isBlocked: true,
      })
    ).toBe(false);
  });

  it("returns false if collection contains zero visible/rights-gated titles", () => {
    expect(
      isCollectionListable({
        ...baseValidParams,
        visibleTitleCount: 0,
      })
    ).toBe(false);
  });

  it("returns false if global collections directory switch is disabled", () => {
    expect(
      isCollectionListable({
        ...baseValidParams,
        isGlobalDirectoryEnabled: false,
      })
    ).toBe(false);
  });
});

describe("Collections Directory: cursor encode/decode", () => {
  it("encodes and decodes newest sort cursor round-trip", () => {
    const data = {
      id: "c8e03001-f2f7-41e9-911b-fa2a3e0f9891",
      createdAt: "2026-10-28T12:00:00.000Z",
    };
    const encoded = encodeDirectoryCursor(data);
    expect(typeof encoded).toBe("string");
    expect(decodeDirectoryCursor(encoded)).toEqual(data);
  });

  it("encodes and decodes titles sort cursor with titleCount", () => {
    const data = {
      id: "77e38708-cf1f-4b08-8e6c-ffb5ecb26801",
      createdAt: "2026-10-27T10:00:00.000Z",
      titleCount: 42,
    };
    const encoded = encodeDirectoryCursor(data);
    expect(decodeDirectoryCursor(encoded)).toEqual(data);
  });

  it("encodes and decodes discussed sort cursor with commentCount", () => {
    const data = {
      id: "19d1fa98-3f59-4ae6-a6ae-f1f3e7a02c52",
      createdAt: "2026-10-26T08:00:00.000Z",
      commentCount: 15,
    };
    const encoded = encodeDirectoryCursor(data);
    expect(decodeDirectoryCursor(encoded)).toEqual(data);
  });

  it("returns null for invalid, corrupted, or non-json cursors", () => {
    expect(decodeDirectoryCursor(null)).toBeNull();
    expect(decodeDirectoryCursor("")).toBeNull();
    expect(decodeDirectoryCursor("not-base64-json!#$*")).toBeNull();
    expect(
      decodeDirectoryCursor(Buffer.from("123").toString("base64url"))
    ).toBeNull();
    expect(
      decodeDirectoryCursor(
        Buffer.from(JSON.stringify({ only: "random" })).toString("base64url")
      )
    ).toBeNull();
  });
});

describe("Collections Directory: escapeLikePattern", () => {
  it("escapes %, _, and \\ characters for PostgreSQL LIKE patterns", () => {
    expect(escapeLikePattern("100% anime_list\\test")).toBe(
      "100\\% anime\\_list\\\\test"
    );
  });

  it("leaves standard characters untouched", () => {
    expect(escapeLikePattern("Demon Slayer 2024")).toBe("Demon Slayer 2024");
  });

  it("handles repeated special characters", () => {
    expect(escapeLikePattern("%%__\\\\")).toBe("\\%\\%\\_\\_\\\\\\\\");
  });
});

describe("Collection Like Counter: calculateNextLikeCount", () => {
  it("increments count when action is 'like'", () => {
    expect(calculateNextLikeCount(0, "like")).toBe(1);
    expect(calculateNextLikeCount(5, "like")).toBe(6);
  });

  it("does not change count when rows deleted/affected is 0 ('rows deleted = 0 => no change')", () => {
    expect(calculateNextLikeCount(5, "unlike", 0)).toBe(5);
    expect(calculateNextLikeCount(1, "unlike", 0)).toBe(1);
    expect(calculateNextLikeCount(0, "unlike", 0)).toBe(0);
    expect(calculateNextLikeCount(5, "like", 0)).toBe(5);
  });

  it("decrements count when action is 'unlike'", () => {
    expect(calculateNextLikeCount(5, "unlike")).toBe(4);
    expect(calculateNextLikeCount(1, "unlike")).toBe(0);
  });

  it("never allows count to fall below 0", () => {
    expect(calculateNextLikeCount(0, "unlike")).toBe(0);
    expect(calculateNextLikeCount(-1, "unlike")).toBe(0);
    expect(calculateNextLikeCount(-10, "like")).toBe(1);
  });

  it("handles invalid or non-finite current counts safely", () => {
    expect(calculateNextLikeCount(NaN, "like")).toBe(1);
    expect(calculateNextLikeCount(NaN, "unlike")).toBe(0);
  });
});
