/**
 * Colour palettes (Settings → Appearance).
 *
 * The palette is a per-browser preference kept in localStorage and applied
 * as `data-palette` on <html>. Aurora is the default and has no attribute.
 * Dark/light mode is separate and stays with next-themes.
 */

export const PALETTES = [
  {
    id: "aurora",
    name: "Aurora Mint",
    description: "Mint and cyan with a violet aurora. The Kanon Light classic.",
  },
  {
    id: "nebula",
    name: "Nebula Violet",
    description: "Violet into pink on a deep night sky.",
  },
  {
    id: "ember",
    name: "Ember",
    description: "Coral into amber on warm charcoal.",
  },
] as const;

export type PaletteId = (typeof PALETTES)[number]["id"];

export const DEFAULT_PALETTE: PaletteId = "aurora";
export const PALETTE_STORAGE_KEY = "kl-palette";
export const PALETTE_EVENT = "kl-palette-change";

export function isPaletteId(value: unknown): value is PaletteId {
  return PALETTES.some((p) => p.id === value);
}

/** The attribute value for <html>, or null for the default palette. */
export function paletteAttribute(id: PaletteId): string | null {
  return id === DEFAULT_PALETTE ? null : id;
}

export function readStoredPalette(): PaletteId {
  try {
    const value = window.localStorage.getItem(PALETTE_STORAGE_KEY);
    return isPaletteId(value) ? value : DEFAULT_PALETTE;
  } catch {
    return DEFAULT_PALETTE;
  }
}

export function applyPalette(id: PaletteId): void {
  const attr = paletteAttribute(id);
  const root = document.documentElement;
  if (attr) root.setAttribute("data-palette", attr);
  else root.removeAttribute("data-palette");
}

export function setPalette(id: PaletteId): void {
  if (!isPaletteId(id)) return;
  try {
    window.localStorage.setItem(PALETTE_STORAGE_KEY, id);
  } catch {
    // Storage can be blocked; the palette still applies for this page.
  }
  applyPalette(id);
  window.dispatchEvent(new CustomEvent(PALETTE_EVENT, { detail: id }));
}

/**
 * Runs in <head> before first paint so the saved palette shows without a
 * flash. Only known ids are applied; anything else is ignored.
 */
export const PALETTE_INIT_SCRIPT = `(function(){try{var v=localStorage.getItem(${JSON.stringify(
  PALETTE_STORAGE_KEY
)});if(${JSON.stringify(
  PALETTES.filter((p) => p.id !== DEFAULT_PALETTE).map((p) => p.id)
)}.indexOf(v)>-1){document.documentElement.setAttribute("data-palette",v)}}catch(e){}})();`;
