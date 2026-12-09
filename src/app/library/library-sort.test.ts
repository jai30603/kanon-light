import { describe, it, expect } from "vitest";
import { libraryCompletion, sortLibrary } from "./library-client";
import type { UserLibraryItem } from "@/features/library/queries";

function item(
  name: string,
  progress: number | null,
  total: number | null,
  updated: string,
  status = "watching"
): UserLibraryItem {
  return {
    status,
    title: {
      id: name,
      slug: name,
      title: name,
      type: "anime",
      episodes: total,
    },
    rawEntry: { progress, updatedAt: new Date(updated) },
  } as unknown as UserLibraryItem;
}

describe("library sorting and completion", () => {
  const a = item("Beta", 6, 12, "2026-01-02");
  const b = item("Alpha", 12, 12, "2026-01-01");
  const c = item("Gamma", 3, null, "2026-01-03");

  it("computes completion only when the total is known", () => {
    expect(libraryCompletion(a)).toBe(0.5);
    expect(libraryCompletion(c)).toBeNull();
    expect(
      libraryCompletion(item("Done", 0, null, "2026-01-01", "completed"))
    ).toBe(1);
  });

  it("sorts by recent update, title and progress", () => {
    const names = (l: UserLibraryItem[]) => l.map((i) => i.title.title);
    expect(names(sortLibrary([a, b, c], "recent"))).toEqual([
      "Gamma",
      "Beta",
      "Alpha",
    ]);
    expect(names(sortLibrary([a, b, c], "title"))).toEqual([
      "Alpha",
      "Beta",
      "Gamma",
    ]);
    expect(names(sortLibrary([a, b, c], "progress"))).toEqual([
      "Alpha",
      "Beta",
      "Gamma",
    ]);
  });
});
