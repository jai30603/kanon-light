import { describe, it, expect } from "vitest";
import { cn, formatCompactCount } from "./utils";

describe("Social Metric Counts: formatCompactCount", () => {
  it("guards negatives, NaN, and non-numbers to '0'", () => {
    expect(formatCompactCount(-1)).toBe("0");
    expect(formatCompactCount(-500)).toBe("0");
    expect(formatCompactCount(NaN)).toBe("0");
    expect(formatCompactCount(null)).toBe("0");
    expect(formatCompactCount(undefined)).toBe("0");
    expect(formatCompactCount("1000" as unknown as number)).toBe("0");
  });

  it("formats 0 to 999 as-is", () => {
    expect(formatCompactCount(0)).toBe("0");
    expect(formatCompactCount(1)).toBe("1");
    expect(formatCompactCount(42)).toBe("42");
    expect(formatCompactCount(999)).toBe("999");
  });

  it("handles boundary transitions accurately", () => {
    expect(formatCompactCount(1000)).toBe("1K");
    expect(formatCompactCount(1049)).toBe("1K");
    expect(formatCompactCount(1050)).toBe("1.1K");
    expect(formatCompactCount(1200)).toBe("1.2K");
    expect(formatCompactCount(9999)).toBe("10K");
    expect(formatCompactCount(10000)).toBe("10K");
    expect(formatCompactCount(12400)).toBe("12.4K");
    expect(formatCompactCount(120000)).toBe("120K");
    expect(formatCompactCount(999999)).toBe("1M");
    expect(formatCompactCount(1000000)).toBe("1M");
    expect(formatCompactCount(1200000)).toBe("1.2M");
  });
});

describe("cn: named type steps", () => {
  it("keeps the text colour when a named type step is added", () => {
    expect(cn("text-text", "text-13")).toBe("text-text text-13");
    expect(cn("text-verdict-goated-text", "text-15")).toBe(
      "text-verdict-goated-text text-15"
    );
  });

  it("merges named type steps with other font sizes, last one wins", () => {
    expect(cn("text-sm", "text-13")).toBe("text-13");
    expect(cn("text-22", "text-lg")).toBe("text-lg");
    expect(cn("text-44", "text-32")).toBe("text-32");
  });
});
