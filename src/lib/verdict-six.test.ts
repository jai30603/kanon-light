import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  VERDICT_TIERS,
  listVerdictsInOrder,
  getVerdictByKey,
  mapLegacyVerdictKey,
  mapLegacyVerdictLevel,
  calculateVerdictScore,
  getVerdict,
} from "./verdict-config";

describe("Six-Verdict System Configuration & Migration", () => {
  it("lists all 6 tiers in exact best-to-worst order with expected keys, labels, and hexes", () => {
    const ordered = listVerdictsInOrder("best");
    expect(ordered).toHaveLength(6);
    expect(ordered.map((t) => t.key)).toEqual([
      "goated",
      "masterpiece",
      "solid",
      "one_time",
      "not_for_me",
      "skip",
    ]);
    expect(ordered.map((t) => t.label)).toEqual([
      "Goated",
      "Masterpiece",
      "Solid",
      "One Time",
      "Not for Me",
      "Skip",
    ]);
    expect(ordered.map((t) => t.hex)).toEqual([
      "#FFD166",
      "#C9B8FF",
      "#86CBFF",
      "#BDC5D3",
      "#F5AA74",
      "#F07478",
    ]);
    expect(listVerdictsInOrder("worst").map((t) => t.key)).toEqual([
      "skip",
      "not_for_me",
      "one_time",
      "solid",
      "masterpiece",
      "goated",
    ]);
  });

  it("assigns strictly monotonic weights and distinct icons to all 6 tiers", () => {
    const icons = new Set(VERDICT_TIERS.map((t) => t.icon));
    expect(icons.size).toBe(6);

    for (let i = 0; i < VERDICT_TIERS.length - 1; i++) {
      expect(VERDICT_TIERS[i].weight).toBeGreaterThan(
        VERDICT_TIERS[i + 1].weight
      );
      expect(VERDICT_TIERS[i].level).toBeGreaterThan(
        VERDICT_TIERS[i + 1].level
      );
    }
    expect(getVerdictByKey("goated")?.weight).toBe(5);
    expect(getVerdictByKey("skip")?.weight).toBe(0);
  });

  it("maps legacy 4-tier keys and levels to the 6-tier system", () => {
    expect(mapLegacyVerdictKey("masterpiece")).toBe("masterpiece");
    expect(mapLegacyVerdictKey("recommended")).toBe("solid");
    expect(mapLegacyVerdictKey("decent")).toBe("one_time");
    expect(mapLegacyVerdictKey("skip")).toBe("skip");

    expect(mapLegacyVerdictLevel(4)).toBe(5);
    expect(mapLegacyVerdictLevel(3)).toBe(4);
    expect(mapLegacyVerdictLevel(2)).toBe(3);
    expect(mapLegacyVerdictLevel(1)).toBe(1);
    expect(getVerdict(99).key).toBe("one_time");
  });

  it("calculates aggregate 0..10 score cleanly including zero-count distributions", () => {
    expect(calculateVerdictScore({})).toBe(0);
    expect(calculateVerdictScore({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 })).toBe(
      0
    );
    expect(calculateVerdictScore({ 1: 10 })).toBe(0);
    expect(calculateVerdictScore({ 6: 10 })).toBe(10);
    expect(calculateVerdictScore({ 4: 10 })).toBe(6);
    expect(calculateVerdictScore({ 1: 1, 6: 1 })).toBe(5);
  });

  it("includes manual migration 0034_six_verdicts.sql with idempotent CHECKs, remapping, and trigger updates", () => {
    const migrationPath = path.join(
      process.cwd(),
      "drizzle/0034_six_verdicts.sql"
    );
    expect(fs.existsSync(migrationPath)).toBe(true);
    const sql = fs.readFileSync(migrationPath, "utf-8");

    expect(sql).toContain("v5_count");
    expect(sql).toContain("v6_count");
    expect(sql).toContain("verdict IN (1, 2, 3, 4, 5, 6)");
    expect(sql).toContain("WHEN 4 THEN 5");
    expect(sql).toContain("WHEN 3 THEN 4");
    expect(sql).toContain("WHEN 2 THEN 3");
    expect(sql).toContain("WHEN 1 THEN 1");
    expect(sql).toContain("handle_verdict_summary_update");
  });
});
