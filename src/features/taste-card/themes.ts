/**
 * TASTE CARD THEMES & SIZES
 *
 * DELIBERATE EXCEPTION TO "DESIGN TOKENS ONLY":
 * The exported PNG must produce identical, pixel-perfect, high-contrast dark
 * presentation regardless of the user's active client theme (dark, light, or system).
 * If the card relied on CSS variables or theme-dependent DOM tokens, exporting a card
 * while in light mode would invert the colors and produce washed-out exports.
 * Therefore, fixed dark palettes are defined here once as a typed constant.
 * All other UI in the application strictly uses design tokens.
 */

export type TasteCardSizeKey = "square" | "portrait" | "story";
export type TasteCardThemeKey = "midnight" | "graphite" | "outline";

export interface TasteCardDimensions {
  width: number;
  height: number;
  exportWidth: number;
  exportHeight: number;
  pixelRatio: number;
  aspectRatio: string;
}

export const TASTE_CARD_SIZES: Record<TasteCardSizeKey, TasteCardDimensions> = {
  square: {
    width: 540,
    height: 540,
    exportWidth: 1080,
    exportHeight: 1080,
    pixelRatio: 2,
    aspectRatio: "1/1",
  },
  portrait: {
    width: 540,
    height: 675,
    exportWidth: 1080,
    exportHeight: 1350,
    pixelRatio: 2,
    aspectRatio: "4/5",
  },
  story: {
    width: 360,
    height: 640,
    exportWidth: 1080,
    exportHeight: 1920,
    pixelRatio: 3,
    aspectRatio: "9/16",
  },
};

export interface TasteCardThemeColors {
  background: string;
  cardSurface: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentBg: string;
  accentText: string;
  verdicts: {
    skip: string;
    not_for_me: string;
    one_time: string;
    solid: string;
    masterpiece: string;
    goated: string;
  };
}

export const TASTE_CARD_THEMES: Record<
  TasteCardThemeKey,
  TasteCardThemeColors
> = {
  // Midnight: Deep pitch charcoal-black background with subtle card container
  midnight: {
    background: "#08080A",
    cardSurface: "#101013",
    border: "#1F1F24",
    textPrimary: "#F2F2F3",
    textSecondary: "#A1A1A8",
    textMuted: "#6B6B74",
    accent: "#2EF2A8",
    accentBg: "rgba(46, 242, 168, 0.12)",
    accentText: "#2EF2A8",
    verdicts: {
      skip: "#F07478",
      not_for_me: "#F5AA74",
      one_time: "#BDC5D3",
      solid: "#86CBFF",
      masterpiece: "#C9B8FF",
      goated: "#FFD166",
    },
  },
  // Graphite: Sleek industrial slate-graphite with subtle borders
  graphite: {
    background: "#141417",
    cardSurface: "#1A1A1F",
    border: "#282830",
    textPrimary: "#FFFFFF",
    textSecondary: "#9E9EA6",
    textMuted: "#6E6E78",
    accent: "#2EF2A8",
    accentBg: "rgba(46, 242, 168, 0.15)",
    accentText: "#2EF2A8",
    verdicts: {
      skip: "#F07478",
      not_for_me: "#F5AA74",
      one_time: "#BDC5D3",
      solid: "#86CBFF",
      masterpiece: "#C9B8FF",
      goated: "#FFD166",
    },
  },
  // Outline: Minimalist wireframe design with crisp borders and dark surface
  outline: {
    background: "#0B0B0D",
    cardSurface: "transparent",
    border: "#33333C",
    textPrimary: "#F5F5F7",
    textSecondary: "#A8A8B0",
    textMuted: "#666670",
    accent: "#2EF2A8",
    accentBg: "rgba(46, 242, 168, 0.10)",
    accentText: "#2EF2A8",
    verdicts: {
      skip: "#F07478",
      not_for_me: "#F5AA74",
      one_time: "#BDC5D3",
      solid: "#86CBFF",
      masterpiece: "#C9B8FF",
      goated: "#FFD166",
    },
  },
};
