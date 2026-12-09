import React from "react";
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PosterTile } from "./poster-tile";
import { ProfileHighlights } from "@/components/profile/profile-highlights";
import { PersonalRows } from "@/components/home/personal-rows";
import { PlatformFeaturesProvider } from "@/components/ui/covers-context";
import { FAIL_CLOSED_PLATFORM_FEATURES } from "@/features/platform/features";
import type { TitleLite } from "@/features/platform/title-lite";

const title: TitleLite = {
  id: "t1",
  slug: "frieren",
  title: "Frieren",
  type: "anime",
  year: 2023,
  format: "TV",
  coverUrl: "https://cdn.myanimelist.net/x.jpg",
};

describe("PosterTile", () => {
  it("links to the title, shows a labelled progress bar and the real cover", () => {
    const html = renderToStaticMarkup(
      <PosterTile
        title={title}
        progress={0.5}
        progressLabel="Ep 6 of 12"
        caption="Hi"
      />
    );
    expect(html).toContain('href="/title/frieren"');
    expect(html).toContain('aria-valuenow="50"');
    expect(html).toContain('aria-label="Ep 6 of 12"');
    expect(html).toContain("cdn.myanimelist.net");
  });

  it("falls back to the generated poster when real covers are switched off", () => {
    const html = renderToStaticMarkup(
      <PlatformFeaturesProvider
        features={{ ...FAIL_CLOSED_PLATFORM_FEATURES, realCovers: false }}
      >
        <PosterTile title={title} />
      </PlatformFeaturesProvider>
    );
    expect(html).not.toContain("cdn.myanimelist.net");
  });
});

describe("ProfileHighlights", () => {
  it("renders all six verdict tiers best first with counts and shares", () => {
    const html = renderToStaticMarkup(
      <ProfileHighlights
        breakdown={{ 1: 1, 2: 0, 3: 0, 4: 1, 5: 0, 6: 2 }}
        rightNow={[]}
      />
    );
    const order = [
      "Goated",
      "Masterpiece",
      "Solid",
      "One Time",
      "Not for Me",
      "Skip",
    ].map((l) => html.indexOf(l));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).toContain("4 rated");
    expect(html).toContain("2 · 50%");
  });

  it("renders nothing when there is nothing to show", () => {
    expect(
      renderToStaticMarkup(<ProfileHighlights breakdown={null} rightNow={[]} />)
    ).toBe("");
  });
});

describe("PersonalRows", () => {
  it("hides empty rows and shows the welcome banner only when asked", () => {
    const empty = renderToStaticMarkup(
      <PersonalRows
        showWelcome={false}
        welcomeRatings={0}
        continueWatching={[]}
        forYou={[]}
        freshVerdicts={[]}
        friendsWatching={[]}
      />
    );
    expect(empty).toBe("");

    const html = renderToStaticMarkup(
      <PersonalRows
        showWelcome
        welcomeRatings={3}
        continueWatching={[{ title, progress: 6, total: 12 }]}
        forYou={[{ title, recommenders: 2, reason: "taste" }]}
        freshVerdicts={[]}
        friendsWatching={[{ title, friends: 1 }]}
      />
    );
    expect(html).toContain('href="/welcome"');
    expect(html).toContain("3 done so far.");
    expect(html).toContain("Ep 6 of 12");
    expect(html).toContain("Loved by 2 with your taste");
    expect(html).toContain("1 friend on it");
    expect(html).not.toContain("Fresh verdicts");
  });
});
