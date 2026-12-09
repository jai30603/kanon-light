import { describe, it, expect, vi, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import {
  DEFAULT_PALETTE,
  PALETTE_INIT_SCRIPT,
  PALETTE_STORAGE_KEY,
  PALETTES,
  isPaletteId,
  paletteAttribute,
} from "./palette";

function runInitScript(stored: string | null, throws = false) {
  const attrs: Record<string, string> = {};
  const fakeDocument = {
    documentElement: {
      setAttribute: (k: string, v: string) => {
        attrs[k] = v;
      },
    },
  };
  const fakeStorage = {
    getItem: (key: string) => {
      if (throws) throw new Error("blocked");
      return key === PALETTE_STORAGE_KEY ? stored : null;
    },
  };
  new Function("localStorage", "document", PALETTE_INIT_SCRIPT)(
    fakeStorage,
    fakeDocument
  );
  return attrs;
}

describe("palettes", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("offers Aurora Mint (default), Nebula Violet and Ember", () => {
    expect(PALETTES.map((p) => p.id)).toEqual(["aurora", "nebula", "ember"]);
    expect(PALETTES.map((p) => p.name)).toEqual([
      "Aurora Mint",
      "Nebula Violet",
      "Ember",
    ]);
    expect(DEFAULT_PALETTE).toBe("aurora");
  });

  it("validates palette ids", () => {
    expect(isPaletteId("nebula")).toBe(true);
    expect(isPaletteId("ember")).toBe(true);
    expect(isPaletteId("aurora")).toBe(true);
    expect(isPaletteId("neon")).toBe(false);
    expect(isPaletteId(null)).toBe(false);
    expect(isPaletteId("<script>")).toBe(false);
  });

  it("uses no attribute for the default palette", () => {
    expect(paletteAttribute("aurora")).toBeNull();
    expect(paletteAttribute("nebula")).toBe("nebula");
    expect(paletteAttribute("ember")).toBe("ember");
  });

  it("init script applies a saved known palette before paint", () => {
    expect(runInitScript("nebula")).toEqual({ "data-palette": "nebula" });
    expect(runInitScript("ember")).toEqual({ "data-palette": "ember" });
  });

  it("init script ignores the default, unknown values and blocked storage", () => {
    expect(runInitScript("aurora")).toEqual({});
    expect(runInitScript('evil" onload="x')).toEqual({});
    expect(runInitScript(null)).toEqual({});
    expect(runInitScript("nebula", true)).toEqual({});
  });

  it("every palette has a CSS block for dark and light, and preview swatches", () => {
    const css = fs.readFileSync(
      path.resolve(__dirname, "../styles/tokens.css"),
      "utf-8"
    );
    for (const p of PALETTES) {
      expect(css).toContain(`[data-palette-swatch="${p.id}"]`);
      if (p.id === DEFAULT_PALETTE) continue;
      expect(css).toContain(`html[data-palette="${p.id}"] {`);
      expect(css).toContain(`html[data-palette="${p.id}"]:not(.dark) {`);
    }
  });

  it("the root layout runs the init script in <head> on both layouts", () => {
    const layout = fs.readFileSync(
      path.resolve(__dirname, "../app/layout.tsx"),
      "utf-8"
    );
    const matches = layout.match(
      /<head>\s*<script dangerouslySetInnerHTML=\{\{ __html: PALETTE_INIT_SCRIPT \}\} \/>\s*<\/head>/g
    );
    expect(matches).toHaveLength(2);
  });
});
