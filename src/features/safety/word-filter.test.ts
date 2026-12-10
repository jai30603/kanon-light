import { describe, it, expect } from "vitest";
import {
  findBlockedWord,
  isNewAccount,
  limitFor,
  MAX_FILTER_WORDS,
  normalizeForFilter,
  parseWordList,
} from "./word-filter";

describe("word filter", () => {
  const words = ["badword", "two words"];

  it("matches whole words through case, look-alikes and punctuation", () => {
    expect(findBlockedWord("This is a BADWORD.", words)).toBe("badword");
    expect(findBlockedWord("b4dw0rd!", words)).toBe("badword");
    expect(findBlockedWord("b.a.d.w.o.r.d", words)).toBe("badword");
    expect(findBlockedWord("say TWO   words now", words)).toBe("two words");
  });

  it("does not match inside other words or with an empty list", () => {
    expect(findBlockedWord("notbadwordish", words)).toBeNull();
    expect(findBlockedWord("anything", [])).toBeNull();
    expect(normalizeForFilter("Héllo, World")).toBe(" hello world ");
  });
});

describe("new account limits", () => {
  it("treats accounts under 24 hours as new and cuts limits to a third", () => {
    const now = new Date("2026-12-09T12:00:00Z");
    expect(isNewAccount("2026-12-09T00:00:00Z", now)).toBe(true);
    expect(isNewAccount("2026-12-08T11:00:00Z", now)).toBe(false);
    expect(limitFor(30, true)).toBe(10);
    expect(limitFor(2, true)).toBe(1);
    expect(limitFor(30, false)).toBe(30);
  });
});

describe("parseWordList", () => {
  it("splits lines and commas, cleans, dedupes and sorts", () => {
    expect(parseWordList("Spoil, spoil\n  bad   word \nx\n\nzed")).toEqual([
      "bad word",
      "spoil",
      "zed",
    ]);
  });

  it("drops entries over 40 characters and caps the list", () => {
    expect(parseWordList("a".repeat(41))).toEqual([]);
    const many = Array.from({ length: 600 }, (_, i) => `w${i}`).join("\n");
    expect(parseWordList(many)).toHaveLength(MAX_FILTER_WORDS);
  });
});
