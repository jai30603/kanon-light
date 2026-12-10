import { describe, expect, it } from "vitest";
import { operationSuffix } from "../pipeline/operation";

describe("operationSuffix", () => {
  it("keeps popular, newest and refresh checkpoints apart", () => {
    expect(operationSuffix({})).toBe("");
    expect(operationSuffix({ order: "popular" })).toBe("");
    expect(operationSuffix({ order: "newest" })).toBe("_newest");
    expect(operationSuffix({ order: "newest", refresh: true })).toBe(
      "_newest_refresh"
    );
  });
});
