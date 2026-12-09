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

/** Palettes (Settings → Appearance). Aurora is the base blocks above. */
const PALETTES = ["nebula", "ember"] as const;
const paletteThemes: Array<[string, Record<string, string>]> = [
  ["aurora dark", effectiveDark],
  ["aurora light", effectiveLight],
];
for (const name of PALETTES) {
  const dark = parseVars(blockBody(`html[data-palette="${name}"] {`));
  const light = parseVars(
    blockBody(`html[data-palette="${name}"]:not(.dark) {`)
  );
  paletteThemes.push([`${name} dark`, { ...effectiveDark, ...dark }]);
  paletteThemes.push([
    `${name} light`,
    { ...effectiveLight, ...dark, ...light },
  ]);
}

/** Tokens each palette sets in both its dark and light block. */
const PALETTE_TOKENS = [
  "--background-deep",
  "--background",
  "--surface",
  "--surface-2",
  "--elevated",
  "--border",
  "--border-strong",
  "--border-hover",
  "--text-soft",
  "--primary",
  "--primary-hover",
  "--primary-foreground",
  "--primary-subtle",
  "--accent-soft",
  "--accent-fg",
  "--ring",
  "--accent-2",
  "--accent-3",
  "--gradient-brand",
  "--gradient-brand-text",
  "--glow-primary",
  "--glow-soft",
  "--aurora-1",
  "--aurora-2",
  "--aurora-3",
  "--glass",
  "--glass-strong",
  "--logo-a",
  "--logo-b",
];

/** Redesign tokens every base theme block defines. */
const REDESIGN_TOKENS = [
  "--accent-2",
  "--accent-3",
  "--gradient-brand",
  "--gradient-brand-text",
  "--glow-primary",
  "--glow-soft",
  "--aurora-1",
  "--aurora-2",
  "--aurora-3",
  "--glass",
  "--glass-strong",
  "--glass-border",
  "--glass-highlight",
  "--logo-a",
  "--logo-b",
];

/** Export cards keep their fixed violet-dark look whatever the palette. */
const EXPORT_FIXED: Record<string, string> = {
  "--background": "#0b0a12",
  "--surface": "#12101c",
  "--surface-2": "#191626",
  "--elevated": "#221e33",
  "--border": "#2d2842",
  "--primary-hover": "#5cf7be",
  "--text-secondary": "#a9a7b8",
  "--text-soft": "#dad8e6",
  "--border-strong": "#3a3456",
  "--border-hover": "#6b5fa8",
  "--info": "#6db9ff",
  "--violet": "#8a63ff",
  "--violet-fg": "#b7a2ff",
  "--background-deep": "#07060d",
  "--logo-a": "#2ef2a8",
  "--logo-b": "#2ef2a8",
};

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

  it("export theme keeps its fixed violet-dark values whatever the palette", () => {
    for (const [token, value] of Object.entries(EXPORT_FIXED)) {
      expect(exportVars[token], `export-theme ${token}`).toBe(value);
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

  describe("palettes", () => {
    it("defines the redesign tokens in :root, .dark and light, mapped in @theme where they are colours", () => {
      for (const token of REDESIGN_TOKENS) {
        expect(rootVars[token], `:root ${token}`).toBeDefined();
        expect(darkVars[token], `.dark ${token}`).toBeDefined();
        expect(lightVars[token], `light ${token}`).toBeDefined();
      }
      for (const token of [
        "--accent-2",
        "--accent-3",
        "--glass",
        "--glass-strong",
        "--glass-border",
      ]) {
        expect(globalsCss).toMatch(
          new RegExp(`--color-${token.slice(2)}:\\s*var\\(${token}\\)`)
        );
      }
    });

    it("every palette sets the same tokens in its dark and light block", () => {
      for (const name of PALETTES) {
        const dark = parseVars(blockBody(`html[data-palette="${name}"] {`));
        const light = parseVars(
          blockBody(`html[data-palette="${name}"]:not(.dark) {`)
        );
        for (const token of PALETTE_TOKENS) {
          expect(dark[token], `${name} dark ${token}`).toBeDefined();
          expect(light[token], `${name} light ${token}`).toBeDefined();
        }
      }
    });

    it("palettes never change the six verdict colours", () => {
      for (const name of PALETTES) {
        for (const sel of [
          `html[data-palette="${name}"] {`,
          `html[data-palette="${name}"]:not(.dark) {`,
        ]) {
          const vars = parseVars(blockBody(sel));
          for (const token of Object.keys(vars)) {
            expect(token, `${sel} ${token}`).not.toMatch(/^--verdict-/);
          }
        }
      }
    });

    it("coloured glow lives only in --glow-* tokens, never in --shadow-*", () => {
      for (const [name, vars] of paletteThemes) {
        for (const [token, value] of Object.entries(vars)) {
          if (token.startsWith("--shadow")) {
            expect(value, `${name} ${token}`).not.toMatch(/#[0-9a-f]{3,8}\b/i);
          }
        }
        expect(vars["--glow-primary"], `${name} --glow-primary`).toMatch(
          /^rgba\(/
        );
      }
    });

    for (const [themeName, vars] of paletteThemes) {
      it(`${themeName}: text tokens meet 4.5:1 on every surface`, () => {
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

      it(`${themeName}: text on primary fills meets 4.5:1`, () => {
        for (const fill of ["--primary", "--primary-hover"]) {
          const ratio = contrastRatio(vars["--primary-foreground"], vars[fill]);
          expect(
            ratio,
            `${themeName}: --primary-foreground on ${fill} = ${ratio.toFixed(2)}:1`
          ).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  });

  describe("verdict chip", () => {
    const TIERS = [
      "goated",
      "masterpiece",
      "solid",
      "one-time",
      "not-for-me",
      "skip",
    ];

    function parseRgba(value: string): [number, number, number, number] {
      const m = value.match(
        /^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\s*\)$/
      );
      if (!m) throw new Error(`Not an rgba() value: ${value}`);
      return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
    }

    function toHex([r, g, b]: number[]): string {
      return (
        "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")
      );
    }

    // Alpha-composite a tint over an opaque surface.
    function composite(tint: string, surface: string): string {
      const [r, g, b, a] = parseRgba(tint);
      const base = hexToRgb(surface);
      return toHex(
        [r, g, b].map((c, i) => Math.round(c * a + base[i] * (1 - a)))
      );
    }

    const themes = [
      ["dark", effectiveDark],
      ["light", effectiveLight],
    ] as const;

    it("defines chip fill and border tokens in :root, .dark and light, mapped in @theme", () => {
      for (const tier of TIERS) {
        for (const part of ["chip-bg", "chip-border"]) {
          const token = `--verdict-${tier}-${part}`;
          expect(rootVars[token], `${token} in :root`).toBeDefined();
          expect(darkVars[token], `${token} in .dark`).toBeDefined();
          expect(lightVars[token], `${token} in light`).toBeDefined();
          expect(darkVars[token]).toBe(rootVars[token]);
          expect(globalsCss).toMatch(
            new RegExp(
              `--color-verdict-${tier}-${part}:\\s*var\\(\\s*${token}\\s*\\);`
            )
          );
        }
      }
    });

    it("uses a 14-16% tint of the verdict fill and a 35-45% border", () => {
      for (const [themeName, vars] of themes) {
        for (const tier of TIERS) {
          const [r, g, b, fillAlpha] = parseRgba(
            vars[`--verdict-${tier}-chip-bg`]
          );
          expect(toHex([r, g, b]), `${themeName} ${tier} tint colour`).toBe(
            vars[`--verdict-${tier}`]
          );
          expect(fillAlpha).toBeGreaterThanOrEqual(0.14);
          expect(fillAlpha).toBeLessThanOrEqual(0.16);
          const [br, bg, bb, borderAlpha] = parseRgba(
            vars[`--verdict-${tier}-chip-border`]
          );
          // The border is the same tier's fill or text colour, never another tier's.
          expect(
            [vars[`--verdict-${tier}`], vars[`--verdict-${tier}-text`]],
            `${themeName} ${tier} border colour`
          ).toContain(toHex([br, bg, bb]));
          expect(borderAlpha).toBeGreaterThanOrEqual(0.35);
          expect(borderAlpha).toBeLessThanOrEqual(0.45);
        }
      }
    });

    for (const [themeName, vars] of themes) {
      for (const tier of TIERS) {
        it(`${themeName}: ${tier} chip text meets 4.5:1 on its tint over every surface`, () => {
          const text = vars[`--verdict-${tier}-text`];
          for (const surface of SURFACES) {
            const bg = composite(
              vars[`--verdict-${tier}-chip-bg`],
              vars[surface]
            );
            const ratio = contrastRatio(text, bg);
            expect(
              ratio,
              `${themeName} ${tier}: ${text} on ${bg} (${surface}) = ${ratio.toFixed(2)}:1`
            ).toBeGreaterThanOrEqual(4.5);
          }
        });
      }
    }
  });

  it("defines the prototype type steps with line-heights and maps them in @theme", () => {
    for (const size of [13, 15, 17, 22, 26, 32, 44]) {
      for (const [blockName, vars] of [
        [":root", rootVars],
        [".dark", darkVars],
        ["light", lightVars],
      ] as const) {
        expect(vars[`--font-size-${size}`], `${blockName}`).toBe(`${size}px`);
        expect(vars[`--line-height-${size}`], `${blockName}`).toMatch(
          /^\d+px$/
        );
      }
      const lineHeight = parseInt(rootVars[`--line-height-${size}`], 10);
      expect(lineHeight).toBeGreaterThanOrEqual(size);
      expect(globalsCss).toContain(`--text-${size}: var(--font-size-${size});`);
      expect(globalsCss).toContain(
        `--text-${size}--line-height: var(--line-height-${size});`
      );
    }
  });
});
