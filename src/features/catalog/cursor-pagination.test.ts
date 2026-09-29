import { describe, it, expect } from "vitest";

interface CursorPayload {
  val: string | number;
  id: string;
}

function decodeCursor(cursorStr?: string): CursorPayload | null {
  if (!cursorStr) return null;
  try {
    const json = Buffer.from(cursorStr, "base64url").toString("utf-8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
}

describe("Cursor Pagination Logic", () => {
  it("encodes and decodes cursors reliably", () => {
    const payload: CursorPayload = {
      val: "2026-09-29T06:37:20.000Z",
      id: "title-uuid-1234",
    };

    const encoded = encodeCursor(payload);
    expect(typeof encoded).toBe("string");

    const decoded = decodeCursor(encoded);
    expect(decoded).toEqual(payload);
  });

  it("handles invalid or corrupted cursors gracefully without throwing", () => {
    expect(decodeCursor(undefined)).toBeNull();
    expect(decodeCursor("not-a-valid-base64-json")).toBeNull();
    expect(decodeCursor("")).toBeNull();
  });

  it("paginates without duplicates or missing items across multiple pages", () => {
    // Simulated dataset of 25 sorted items
    const dataset = Array.from({ length: 25 }, (_, i) => ({
      id: `item-${String(i + 1).padStart(3, "0")}`,
      title: `Title ${i + 1}`,
      createdAt: new Date(2026, 0, 25 - i).toISOString(),
    }));

    const pageSize = 10;
    const pages: Array<typeof dataset> = [];
    let currentCursor: string | undefined = undefined;

    // Simulate keyset pagination loop
    for (let p = 0; p < 5; p++) {
      let candidateItems = dataset;
      const cursorPayload = decodeCursor(currentCursor);

      if (cursorPayload) {
        candidateItems = candidateItems.filter((item) => {
          if (item.createdAt < String(cursorPayload.val)) return true;
          if (
            item.createdAt === String(cursorPayload.val) &&
            item.id > cursorPayload.id
          )
            return true;
          return false;
        });
      }

      const pageItems = candidateItems.slice(0, pageSize);
      if (pageItems.length === 0) break;

      pages.push(pageItems);

      const hasNext = candidateItems.length > pageSize;
      if (hasNext) {
        const last = pageItems[pageItems.length - 1];
        currentCursor = encodeCursor({ val: last.createdAt, id: last.id });
      } else {
        currentCursor = undefined;
        break;
      }
    }

    // Combine all pages
    const flattened = pages.flat();

    // 1. Total items match dataset size
    expect(flattened).toHaveLength(25);

    // 2. No duplicate IDs across pages
    const ids = flattened.map((item) => item.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(25);

    // 3. Exact 1-to-1 match with original sorted dataset
    expect(flattened.map((i) => i.id)).toEqual(dataset.map((i) => i.id));
  });
});
