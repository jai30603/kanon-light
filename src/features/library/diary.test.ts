import { describe, it, expect } from "vitest";
import { groupDiaryByMonth } from "./diary";

const e = (id: string, updatedAt: string) => ({ title: { id }, updatedAt });

describe("groupDiaryByMonth", () => {
  it("groups by month, newest month and newest entry first", () => {
    const months = groupDiaryByMonth([
      e("a", "2026-04-02T10:00:00Z"),
      e("b", "2026-05-20T10:00:00Z"),
      e("c", "2026-05-03T10:00:00Z"),
    ]);
    expect(
      months.map((m) => [m.label, m.entries.map((x) => x.title.id)])
    ).toEqual([
      ["May 2026", ["b", "c"]],
      ["April 2026", ["a"]],
    ]);
  });

  it("uses UTC so a late-night update stays in its UTC month", () => {
    const months = groupDiaryByMonth([e("a", "2026-05-31T23:30:00Z")]);
    expect(months[0].key).toBe("2026-05");
  });

  it("filters out reviewed titles only when asked, and drops bad dates", () => {
    const list = [
      e("a", "2026-05-01T00:00:00Z"),
      e("b", "2026-05-02T00:00:00Z"),
      e("c", "nope"),
    ];
    expect(
      groupDiaryByMonth(list, { reviewedTitleIds: ["a"] })[0].entries.map(
        (x) => x.title.id
      )
    ).toEqual(["b", "a"]);
    expect(
      groupDiaryByMonth(list, {
        reviewedTitleIds: ["a"],
        onlyUnreviewed: true,
      })[0].entries.map((x) => x.title.id)
    ).toEqual(["b"]);
  });

  it("returns no months for an empty library", () => {
    expect(groupDiaryByMonth([])).toEqual([]);
  });
});
