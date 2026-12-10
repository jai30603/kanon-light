import React from "react";
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TierBoard } from "./tier-board";

describe("TierBoard", () => {
  it("shows each full title as a visible caption, not only inside the poster", () => {
    const long = "Vinland Saga Season 2: The Farmland Arc";
    const html = renderToStaticMarkup(
      <TierBoard
        tiers={[{ key: "s", label: "S" }]}
        items={[
          {
            title: {
              id: "t1",
              slug: "vinland",
              title: long,
              type: "anime",
              year: 2023,
              format: "TV",
              coverUrl: null,
            },
            tierKey: "s",
            position: 0,
          },
        ]}
      />
    );
    expect(html).toContain(long);
    expect(html).not.toContain(`<span class="sr-only">${long}</span>`);
    expect(html).toContain("wrap-anywhere");
  });
});
