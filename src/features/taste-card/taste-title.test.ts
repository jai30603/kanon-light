import { describe, it, expect } from "vitest";
import {
  getTasteTitle,
  type TasteTitleInput,
  STORY_GENRE_SLUGS,
} from "./taste-title";

describe("Taste Title Generator (Pure, deterministic)", () => {
  const baseInput: TasteTitleInput = {
    totalRatings: 100,
    verdictCounts: { 1: 10, 2: 10, 3: 20, 4: 40, 5: 15, 6: 5 },
    topGenres: [
      { name: "Action", slug: "action", count: 25 },
      { name: "Sci-Fi", slug: "sci-fi", count: 20 },
      { name: "Comedy", slug: "comedy", count: 15 },
    ],
    distinctGenreCount: 8,
  };

  it("identifies The Harsh Critic (Skip >= 40%)", () => {
    // Exactly at threshold 40%
    const input40: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 40, 2: 10, 3: 10, 4: 20, 5: 15, 6: 5 },
    };
    const res40 = getTasteTitle(input40);
    expect(res40.key).toBe("harsh_critic");
    expect(res40.title).toBe("The Harsh Critic");
    expect(res40.sentence).toBe("Skips often and only rewards what earns it.");

    // Just below threshold 39%
    const input39: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 39, 2: 11, 3: 10, 4: 20, 5: 15, 6: 5 },
    };
    const res39 = getTasteTitle(input39);
    expect(res39.key).not.toBe("harsh_critic");
  });

  it("identifies The Masterpiece Collector (Masterpiece + Goated >= 30%)", () => {
    // Exactly at threshold 30%
    const input30: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 15, 2: 10, 3: 15, 4: 30, 5: 20, 6: 10 },
    };
    const res30 = getTasteTitle(input30);
    expect(res30.key).toBe("masterpiece_collector");
    expect(res30.title).toBe("The Masterpiece Collector");
    expect(res30.sentence).toBe("Finds a masterpiece more often than most.");

    // Just below threshold 29%
    const input29: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 15, 2: 10, 3: 16, 4: 30, 5: 20, 6: 9 },
    };
    const res29 = getTasteTitle(input29);
    expect(res29.key).not.toBe("masterpiece_collector");
  });

  it("identifies The Optimist (Solid + Masterpiece + Goated >= 70% AND Skip <= 10%)", () => {
    // Exactly 70% positive (45 Solid + 20 Masterpiece + 5 Goated), exactly 10% skip
    const inputOpt: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 10, 2: 10, 3: 10, 4: 45, 5: 20, 6: 5 },
    };
    const res = getTasteTitle(inputOpt);
    expect(res.key).toBe("optimist");
    expect(res.title).toBe("The Optimist");
    expect(res.sentence).toBe("Sees the good in nearly everything.");

    // Skip at 11% fails optimist
    const inputSkip11: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 11, 2: 9, 3: 10, 4: 45, 5: 20, 6: 5 },
    };
    expect(getTasteTitle(inputSkip11).key).not.toBe("optimist");

    // Positive at 69% fails optimist
    const inputPos69: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 10, 2: 11, 3: 10, 4: 44, 5: 20, 6: 5 },
    };
    expect(getTasteTitle(inputPos69).key).not.toBe("optimist");
  });

  it("identifies The Genre Devotee (top-genre share >= 40%)", () => {
    // Top genre exactly 40/100
    const inputDev: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 15, 2: 15, 3: 20, 4: 35, 5: 10, 6: 5 },
      topGenres: [
        { name: "Psychological", slug: "psychological", count: 40 },
        { name: "Action", slug: "action", count: 30 },
      ],
    };
    const res = getTasteTitle(inputDev);
    expect(res.key).toBe("genre_devotee");
    expect(res.title).toBe("The Genre Devotee");
    expect(res.sentence).toBe("Always comes back to Psychological.");

    // Just below at 39/100
    const input39: TasteTitleInput = {
      ...inputDev,
      topGenres: [{ name: "Psychological", slug: "psychological", count: 39 }],
    };
    expect(getTasteTitle(input39).key).not.toBe("genre_devotee");
  });

  it("identifies The Story Seeker (>= 2 story-driven genres in top 3)", () => {
    // Slugs alignment: drama, mystery, romance, suspense, slice-of-life; psychological removed
    expect(STORY_GENRE_SLUGS.has("psychological")).toBe(false);
    expect(STORY_GENRE_SLUGS.has("drama")).toBe(true);
    expect(STORY_GENRE_SLUGS.has("mystery")).toBe(true);
    expect(STORY_GENRE_SLUGS.has("romance")).toBe(true);
    expect(STORY_GENRE_SLUGS.has("suspense")).toBe(true);
    expect(STORY_GENRE_SLUGS.has("slice-of-life")).toBe(true);

    // Fires for drama + mystery
    const inputDramaMystery: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 15, 2: 15, 3: 20, 4: 35, 5: 10, 6: 5 },
      topGenres: [
        { name: "Drama", slug: "drama", count: 25 },
        { name: "Sci-Fi", slug: "sci-fi", count: 20 },
        { name: "Mystery", slug: "mystery", count: 18 },
      ],
    };
    const res = getTasteTitle(inputDramaMystery);
    expect(res.key).toBe("story_seeker");
    expect(res.title).toBe("The Story Seeker");
    expect(res.sentence).toBe("Here for the story, every time.");

    // Fires for suspense + romance
    const inputSuspenseRomance: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 15, 2: 15, 3: 20, 4: 35, 5: 10, 6: 5 },
      topGenres: [
        { name: "Suspense", slug: "suspense", count: 25 },
        { name: "Romance", slug: "romance", count: 20 },
        { name: "Action", slug: "action", count: 18 },
      ],
    };
    expect(getTasteTitle(inputSuspenseRomance).key).toBe("story_seeker");

    // Does NOT fire for action + fantasy
    const inputActionFantasy: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 15, 2: 15, 3: 20, 4: 35, 5: 10, 6: 5 },
      topGenres: [
        { name: "Action", slug: "action", count: 25 },
        { name: "Fantasy", slug: "fantasy", count: 20 },
        { name: "Comedy", slug: "comedy", count: 18 },
      ],
    };
    expect(getTasteTitle(inputActionFantasy).key).not.toBe("story_seeker");

    // Psychological is removed: Drama + Psychological + Action only has 1 story genre (Drama), does NOT fire
    const inputDramaPsych: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 15, 2: 15, 3: 20, 4: 35, 5: 10, 6: 5 },
      topGenres: [
        { name: "Drama", slug: "drama", count: 25 },
        { name: "Psychological", slug: "psychological", count: 20 },
        { name: "Action", slug: "action", count: 18 },
      ],
    };
    expect(getTasteTitle(inputDramaPsych).key).not.toBe("story_seeker");

    // Only 1 story genre in top 3 fails
    const inputOnly1Story: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 15, 2: 15, 3: 20, 4: 35, 5: 10, 6: 5 },
      topGenres: [
        { name: "Action", slug: "action", count: 25 },
        { name: "Drama", slug: "drama", count: 20 },
        { name: "Comedy", slug: "comedy", count: 18 },
      ],
    };
    expect(getTasteTitle(inputOnly1Story).key).not.toBe("story_seeker");

    // Story genre in 4th position does NOT count
    const inputStoryIn4th: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 15, 2: 15, 3: 20, 4: 35, 5: 10, 6: 5 },
      topGenres: [
        { name: "Drama", slug: "drama", count: 25 },
        { name: "Action", slug: "action", count: 20 },
        { name: "Comedy", slug: "comedy", count: 18 },
        { name: "Mystery", slug: "mystery", count: 15 },
      ],
    };
    expect(getTasteTitle(inputStoryIn4th).key).not.toBe("story_seeker");
  });

  it("identifies The Genre Hopper (>= 10 distinct genres AND top share < 20%)", () => {
    // 10 distinct genres, top share 18/100 = 18% < 20%
    const inputHopper: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 15, 2: 15, 3: 20, 4: 35, 5: 10, 6: 5 },
      distinctGenreCount: 10,
      topGenres: [
        { name: "Action", slug: "action", count: 18 },
        { name: "Comedy", slug: "comedy", count: 15 },
      ],
    };
    const res = getTasteTitle(inputHopper);
    expect(res.key).toBe("genre_hopper");
    expect(res.title).toBe("The Genre Hopper");
    expect(res.sentence).toBe("Samples everything, settles for nothing.");

    // Exactly 20% top share fails
    const input20: TasteTitleInput = {
      ...inputHopper,
      topGenres: [{ name: "Action", slug: "action", count: 20 }],
    };
    expect(getTasteTitle(input20).key).not.toBe("genre_hopper");

    // 9 distinct genres fails
    const input9: TasteTitleInput = {
      ...inputHopper,
      distinctGenreCount: 9,
    };
    expect(getTasteTitle(input9).key).not.toBe("genre_hopper");
  });

  it("identifies The Fair Judge (One Time >= 40%)", () => {
    const inputJudge: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 15, 2: 10, 3: 40, 4: 20, 5: 10, 6: 5 },
    };
    const res = getTasteTitle(inputJudge);
    expect(res.key).toBe("fair_judge");
    expect(res.title).toBe("The Fair Judge");
    expect(res.sentence).toBe("Weighs every story on its merits.");
  });

  it("falls back to The Balanced Fan when no specialized rule matches", () => {
    const inputBalanced: TasteTitleInput = {
      totalRatings: 100,
      verdictCounts: { 1: 20, 2: 15, 3: 15, 4: 30, 5: 15, 6: 5 },
      topGenres: [
        { name: "Action", slug: "action", count: 25 },
        { name: "Comedy", slug: "comedy", count: 20 },
        { name: "Adventure", slug: "adventure", count: 15 },
      ],
      distinctGenreCount: 7,
    };
    const res = getTasteTitle(inputBalanced);
    expect(res.key).toBe("balanced_fan");
    expect(res.title).toBe("The Balanced Fan");
    expect(res.sentence).toBe("A steady mix of hits and misses.");
  });

  it("strictly respects priority ordering when multiple conditions are met", () => {
    // Both Harsh Critic (Skip 45%) AND Masterpiece Collector (Masterpiece+Goated 35%)
    const inputBoth: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 45, 2: 5, 3: 5, 4: 10, 5: 25, 6: 10 },
    };
    // Harsh Critic is rule #1, Masterpiece Collector is #2 -> Harsh Critic wins!
    expect(getTasteTitle(inputBoth).key).toBe("harsh_critic");

    // Both Masterpiece Collector (35%) AND Optimist (Pos 75%, Skip 5%)
    const inputMpOpt: TasteTitleInput = {
      ...baseInput,
      verdictCounts: { 1: 5, 2: 10, 3: 10, 4: 40, 5: 25, 6: 10 },
    };
    // Masterpiece Collector is #2, Optimist is #3 -> Masterpiece Collector wins!
    expect(getTasteTitle(inputMpOpt).key).toBe("masterpiece_collector");
  });
});
