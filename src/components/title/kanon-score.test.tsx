import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { KanonScoreBadge, summarizeScore } from "./kanon-score";
import { moveVerdict } from "@/app/title/[slug]/title-community-data";

const empty = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 } as const;

describe("Kanon Score", () => {
  it("summarizes counts into a score and the tier it leans to", () => {
    const s = summarizeScore({ ...empty, 5: 3, 6: 1 });
    expect(s.total).toBe(4);
    expect(s.score).toBe(8.5);
    expect(s.tier?.label).toBe("Peak");
    expect(summarizeScore({ ...empty, 6: 2 }).score).toBeNull();
  });

  it("names the score Kanon Score in the badge, with a waiting state", () => {
    const scored = renderToStaticMarkup(
      <KanonScoreBadge counts={{ ...empty, 5: 3, 6: 1 }} />
    );
    expect(scored).toContain("Kanon Score");
    expect(scored).toContain("8.5");
    expect(scored).toContain("Leans Peak");
    const waiting = renderToStaticMarkup(
      <KanonScoreBadge counts={{ ...empty, 4: 1 }} />
    );
    expect(waiting).toContain("Not scored yet");
    expect(waiting).toContain("1/3");
  });

  it("moves a verdict between any of the six tiers", () => {
    expect(moveVerdict({ ...empty, 6: 1 }, 6, 5)).toEqual({ ...empty, 5: 1 });
    expect(moveVerdict({ ...empty }, null, 6)).toEqual({ ...empty, 6: 1 });
    expect(moveVerdict({ ...empty }, 2, null)).toEqual({ ...empty });
  });
});
