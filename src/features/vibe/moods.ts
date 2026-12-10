/** Vibe moods. Pure module shared by server and client. */
export const VIBE_MOODS = [
  { key: "hyped", label: "Hyped", emoji: "🔥" },
  { key: "cozy", label: "Cozy", emoji: "☕" },
  { key: "crying", label: "Crying", emoji: "😭" },
  { key: "mindblown", label: "Mind blown", emoji: "🤯" },
  { key: "chilling", label: "Chilling", emoji: "😌" },
  { key: "bingeing", label: "Bingeing", emoji: "🍿" },
] as const;

export type VibeMood = (typeof VIBE_MOODS)[number]["key"];

export const VIBE_MOOD_KEYS = VIBE_MOODS.map((m) => m.key) as [
  VibeMood,
  ...VibeMood[],
];

/** How long a vibe stays up. */
export const VIBE_HOURS = 6;

export function moodMeta(key: string) {
  return VIBE_MOODS.find((m) => m.key === key) ?? VIBE_MOODS[4];
}
