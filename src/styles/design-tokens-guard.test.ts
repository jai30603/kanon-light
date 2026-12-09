import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

/**
 * Guard for the design tokens in src/styles/tokens.css.
 *
 * tokens.css has three theme blocks:
 *   - `:root`                                   dark defaults (fallback)
 *   - `.light, [data-theme="light"], html:not(.dark)`  light theme
 *   - `.dark, [data-theme="dark"]`              dark theme (next-themes class)
 * The effective dark theme is `:root` overridden by `.dark`; the effective
 * light theme is `:root` overridden by the light block.
 */

const rootDir = path.resolve(__dirname, "../..");
const tokensCss = fs.readFileSync(
  path.join(rootDir, "src/styles/tokens.css"),
  "utf-8"
);
const globalsCss = fs.readFileSync(
  path.join(rootDir, "src/app/globals.css"),
  "utf-8"
);

function blockBody(selectorStart: string): string {
  const start = tokensCss.indexOf(selectorStart);
  if (start === -1) throw new Error(`Block not found: ${selectorStart}`);
  const open = tokensCss.indexOf("{", start);
  const close = tokensCss.indexOf("\n}", open);
  return tokensCss.slice(open + 1, close);
}

function parseVars(body: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const re = /(--[a-z0-9-]+)\s*:\s*([^;]+);/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    vars[m[1]] = m[2].replace(/\s+/g, " ").replace("!important", "").trim();
  }
  return vars;
}

const rootVars = parseVars(blockBody(":root {"));
const lightVars = parseVars(blockBody(".light,"));
const darkVars = parseVars(blockBody(".dark,"));
const exportVars = parseVars(blockBody(".export-theme {"));

const effectiveDark = { ...rootVars, ...darkVars };
const effectiveLight = { ...rootVars, ...lightVars };

const NEW_TOKENS = [
  "--background-deep",
  "--border-strong",
  "--border-hover",
  "--text-soft",
  "--info",
  "--violet",
  "--violet-fg",
  "--radius-row",
  "--radius-poster",
  "--radius-menu",
  "--radius-hero",
  "--shadow-overlay",
];

// Tokens used as text or icon colour on neutral surfaces.
const TEXT_TOKENS = [
  "--text",
  "--text-secondary",
  "--text-soft",
  "--muted",
  "--accent-fg",
  "--danger",
  "--info",
  "--violet-fg",
  "--verdict-goated-text",
  "--verdict-masterpiece-text",
  "--verdict-solid-text",
  "--verdict-one-time-text",
  "--verdict-not-for-me-text",
  "--verdict-skip-text",
];

const SURFACES = ["--background", "--surface", "--surface-2", "--elevated"];

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`Not a 6-digit hex: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [
    number,
    number,
    number,
  ];
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe("Design tokens guard", () => {
  it("computes WCAG contrast correctly (sanity check)", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });

  it("defines every new token in the dark (:root and .dark) and light blocks", () => {
    for (const token of NEW_TOKENS) {
      expect(rootVars[token], `${token} missing in :root`).toBeDefined();
      expect(darkVars[token], `${token} missing in .dark`).toBeDefined();
      expect(lightVars[token], `${token} missing in light theme`).toBeDefined();
      expect(darkVars[token], `${token} differs between :root and .dark`).toBe(
        rootVars[token]
      );
    }
  });

  it("maps every new token into the Tailwind @theme", () => {
    const themeNames: Record<string, string> = {
      "--background-deep": "--color-background-deep",
      "--border-strong": "--color-border-strong",
      "--border-hover": "--color-border-hover",
      "--text-soft": "--color-text-soft",
      "--info": "--color-info",
      "--violet": "--color-violet",
      "--violet-fg": "--color-violet-fg",
      "--radius-row": "--radius-row",
      "--radius-poster": "--radius-poster",
      "--radius-menu": "--radius-menu",
      "--radius-hero": "--radius-hero",
      "--shadow-overlay": "--shadow-overlay",
    };
    for (const [token, themeName] of Object.entries(themeNames)) {
      expect(globalsCss).toContain(`${themeName}: var(${token});`);
    }
  });

  it("defines the eyebrow utility with the accent text token", () => {
    const m = globalsCss.match(/@utility eyebrow \{([^}]*)\}/);
    expect(m, "eyebrow utility missing").not.toBeNull();
    const body = m![1];
    expect(body).toContain("font-size: 12px");
    expect(body).toContain("font-weight: 600");
    expect(body).toContain("letter-spacing: 0.16em");
    expect(body).toContain("text-transform: uppercase");
    expect(body).toContain("color: var(--accent-fg)");
  });

  it("keeps the retuned dark values and the light values unchanged", () => {
    expect(effectiveDark["--text-secondary"]).toBe("#a9a7b8");
    expect(effectiveDark["--primary-hover"]).toBe("#5cf7be");
    expect(effectiveLight["--text-secondary"]).toBe("#55555c");
    expect(effectiveLight["--primary-hover"]).toBe("#1fd992");
  });

  it("uses one dark --danger value that meets 4.5:1 on dark surfaces", () => {
    expect(rootVars["--danger"]).toBe(darkVars["--danger"]);
    expect(exportVars["--danger"]).toBe(darkVars["--danger"]);
  });

  for (const [themeName, vars] of [
    ["dark", effectiveDark],
    ["light", effectiveLight],
  ] as const) {
    it(`text tokens meet 4.5:1 on every ${themeName} surface`, () => {
      for (const token of TEXT_TOKENS) {
        for (const surface of SURFACES) {
          const ratio = contrastRatio(vars[token], vars[surface]);
          expect(
            ratio,
            `${themeName}: ${token} ${vars[token]} on ${surface} ${vars[surface]} = ${ratio.toFixed(2)}:1`
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  }

  it("text on mint fills meets 4.5:1 for primary and primary-hover in both themes", () => {
    for (const vars of [effectiveDark, effectiveLight]) {
      for (const fill of ["--primary", "--primary-hover"]) {
        expect(
          contrastRatio(vars["--primary-foreground"], vars[fill])
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("export theme uses the violet-dark surfaces and text values", () => {
    for (const token of [
      "--background",
      "--surface",
      "--surface-2",
      "--elevated",
      "--border",
      "--primary-hover",
      "--text-secondary",
      "--text-soft",
      "--border-strong",
      "--border-hover",
      "--info",
      "--violet",
      "--violet-fg",
      "--background-deep",
    ]) {
      expect(exportVars[token], `export-theme ${token}`).toBe(
        effectiveDark[token]
      );
    }
  });

  it("no shadow token uses a coloured glow", () => {
    const blocks = { rootVars, lightVars, darkVars, exportVars };
    for (const [blockName, vars] of Object.entries(blocks)) {
      for (const [name, value] of Object.entries(vars)) {
        if (!name.startsWith("--shadow")) continue;
        expect(value, `${blockName} ${name} uses a hex colour`).not.toMatch(
          /#[0-9a-f]{3,8}\b/i
        );
        const colours = [...value.matchAll(/rgba?\(([^)]+)\)/g)];
        expect(
          colours.length,
          `${blockName} ${name} has no colour`
        ).toBeGreaterThan(0);
        for (const c of colours) {
          const [r, g, b] = c[1].split(",").map((v) => parseFloat(v));
          const spread = Math.max(r, g, b) - Math.min(r, g, b);
          expect(
            spread,
            `${blockName} ${name} uses a coloured shadow rgba(${c[1]})`
          ).toBeLessThanOrEqual(2);
        }
      }
    }
  });

  it("white text on --danger-fill meets 4.5:1 in both themes", () => {
    for (const [themeName, vars] of [
      ["dark", effectiveDark],
      ["light", effectiveLight],
    ] as const) {
      const fill = vars["--danger-fill"];
      const fg = vars["--danger-fill-foreground"];
      expect(fill, `${themeName} --danger-fill`).toBeDefined();
      expect(fg, `${themeName} --danger-fill-foreground`).toBe("#ffffff");
      const ratio = contrastRatio(fg, fill);
      expect(
        ratio,
        `${themeName}: white on --danger-fill ${fill} = ${ratio.toFixed(2)}:1`
      ).toBeGreaterThanOrEqual(4.5);
    }
    expect(exportVars["--danger-fill"]).toBe(effectiveDark["--danger-fill"]);
    expect(globalsCss).toContain("--color-danger-fill: var(--danger-fill);");
  });

  it("no file under src/ puts text-white on a solid bg-danger (use bg-danger-fill)", () => {
    // A class string with bg-danger or bg-danger/NN (any variant prefix, but not
    // bg-danger-subtle or bg-danger-fill) together with text-white.
    const solidDanger = /(?:^|[\s"'`:])bg-danger(?:\/\d+)?(?=[\s"'`]|$)/;
    const stringLiteral = /"[^"\n]*"|'[^'\n]*'|`[^`]*`/g;
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (
          /\.(tsx?|jsx?)$/.test(entry.name) &&
          !/\.test\./.test(entry.name)
        ) {
          const content = fs.readFileSync(full, "utf-8");
          for (const lit of content.match(stringLiteral) ?? []) {
            if (
              solidDanger.test(lit) &&
              /(?:^|[\s"'`:])text-white(?=[\s"'`]|$)/.test(lit)
            ) {
              offenders.push(`${path.relative(rootDir, full)}: ${lit.trim()}`);
            }
          }
        }
      }
    };
    walk(path.join(rootDir, "src"));
    expect(offenders).toEqual([]);
  });
});
