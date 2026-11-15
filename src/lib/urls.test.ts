import { describe, it, expect } from "vitest";
import { isValidHttpUrl, safeExternalHref } from "./urls";

describe("URL Security & Sanitization (isValidHttpUrl & safeExternalHref)", () => {
  describe("isValidHttpUrl", () => {
    it("accepts valid https URLs", () => {
      expect(isValidHttpUrl("https://example.com")).toBe(true);
      expect(
        isValidHttpUrl(
          "https://news.crunchyroll.com/article/123?page=1#heading"
        )
      ).toBe(true);
    });

    it("accepts valid http URLs", () => {
      expect(isValidHttpUrl("http://example.org/news")).toBe(true);
    });

    it("rejects javascript: and other dangerous pseudo-schemes", () => {
      expect(isValidHttpUrl("javascript:alert(1)")).toBe(false);
      expect(isValidHttpUrl("JAVASCRIPT:alert(document.cookie)")).toBe(false);
      expect(
        isValidHttpUrl(
          "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=="
        )
      ).toBe(false);
      expect(isValidHttpUrl("vbscript:MsgBox(1)")).toBe(false);
      expect(isValidHttpUrl("file:///etc/passwd")).toBe(false);
    });

    it("rejects URLs containing embedded credentials (user:pass)", () => {
      expect(isValidHttpUrl("https://admin:secret@example.com")).toBe(false);
      expect(isValidHttpUrl("https://admin@example.com")).toBe(false);
      expect(isValidHttpUrl("https://:password@example.com")).toBe(false);
    });

    it("rejects empty, relative, malformed, or non-string inputs", () => {
      expect(isValidHttpUrl("")).toBe(false);
      expect(isValidHttpUrl("   ")).toBe(false);
      expect(isValidHttpUrl("//example.com")).toBe(false);
      expect(isValidHttpUrl("/local/path")).toBe(false);
      expect(isValidHttpUrl(null)).toBe(false);
      expect(isValidHttpUrl(undefined)).toBe(false);
      expect(isValidHttpUrl("not-a-url")).toBe(false);
    });
  });

  describe("safeExternalHref", () => {
    it("returns normalized URL for valid http and https links", () => {
      expect(safeExternalHref("https://example.com/anime")).toBe(
        "https://example.com/anime"
      );
      expect(safeExternalHref("http://example.com")).toBe(
        "http://example.com/"
      );
      expect(safeExternalHref("  https://example.com/trimmed  ")).toBe(
        "https://example.com/trimmed"
      );
    });

    it("returns undefined for javascript: and dangerous schemes", () => {
      expect(safeExternalHref("javascript:alert('pwn')")).toBeUndefined();
      expect(safeExternalHref("javascript:void(0)")).toBeUndefined();
      expect(
        safeExternalHref("data:text/html,<script>alert(1)</script>")
      ).toBeUndefined();
      expect(safeExternalHref("vbscript:test")).toBeUndefined();
      expect(safeExternalHref("file:///C:/boot.ini")).toBeUndefined();
    });

    it("returns undefined for URLs containing embedded credentials", () => {
      expect(
        safeExternalHref("https://user:pass@evil.com/leak")
      ).toBeUndefined();
      expect(safeExternalHref("https://attacker@site.com")).toBeUndefined();
    });

    it("returns undefined for empty, invalid, or relative URLs", () => {
      expect(safeExternalHref("")).toBeUndefined();
      expect(safeExternalHref("   ")).toBeUndefined();
      expect(safeExternalHref("/local/route")).toBeUndefined();
      expect(safeExternalHref("//evil.com")).toBeUndefined();
      expect(safeExternalHref(null)).toBeUndefined();
      expect(safeExternalHref(undefined)).toBeUndefined();
    });
  });
});
