import { describe, it, expect } from "vitest";
import { validateDeepLinkParam } from "./deep-links";

describe("Deep Link Parameter Validation (validateDeepLinkParam)", () => {
  const validUuid = "11111111-1111-4111-8111-111111111111";

  it("accepts a valid UUID string", () => {
    expect(validateDeepLinkParam(validUuid)).toBe(validUuid);
  });

  it("trims whitespace from around a valid UUID", () => {
    expect(validateDeepLinkParam(`   ${validUuid}   `)).toBe(validUuid);
  });

  it("extracts and validates the first element from a string array", () => {
    expect(validateDeepLinkParam([validUuid, "extra-value"])).toBe(validUuid);
  });

  it("returns null for empty string or whitespace-only string", () => {
    expect(validateDeepLinkParam("")).toBeNull();
    expect(validateDeepLinkParam("    ")).toBeNull();
  });

  it("returns null for undefined, null, or false", () => {
    expect(validateDeepLinkParam(undefined)).toBeNull();
    expect(validateDeepLinkParam(null)).toBeNull();
    expect(validateDeepLinkParam(false)).toBeNull();
  });

  it("returns null for empty array", () => {
    expect(validateDeepLinkParam([])).toBeNull();
  });

  it("returns null for non-UUID strings without throwing", () => {
    expect(validateDeepLinkParam("not-a-uuid")).toBeNull();
    expect(validateDeepLinkParam("12345")).toBeNull();
    expect(validateDeepLinkParam("../../etc/passwd")).toBeNull();
    expect(validateDeepLinkParam("' OR 1=1 --")).toBeNull();
    expect(validateDeepLinkParam("<script>alert(1)</script>")).toBeNull();
  });

  it("returns null for non-string types", () => {
    expect(validateDeepLinkParam(12345)).toBeNull();
    expect(validateDeepLinkParam({ id: validUuid })).toBeNull();
    expect(validateDeepLinkParam([12345])).toBeNull();
  });

  it("returns null when the first element of an array is not a valid UUID", () => {
    expect(validateDeepLinkParam(["invalid-first", validUuid])).toBeNull();
  });
});

