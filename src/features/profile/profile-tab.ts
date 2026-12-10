/** Profile tabs that ?tab= may open. */
export const PROFILE_TABS = [
  "library",
  "reviews",
  "verdicts",
  "collections",
] as const;

export type ProfileTab = (typeof PROFILE_TABS)[number];

/** Reads ?tab= safely; anything unknown opens the Library tab. Pure. */
export function parseProfileTab(
  value: string | string[] | undefined
): ProfileTab {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  return PROFILE_TABS.find((t) => t === raw) ?? "library";
}
