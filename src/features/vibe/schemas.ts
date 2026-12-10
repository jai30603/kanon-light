import { z } from "zod";
import { VIBE_MOOD_KEYS } from "./moods";

const optionalText = (min: number, max: number, msg: string) =>
  z
    .string()
    .trim()
    .max(max, msg)
    .transform((s) => (s.length === 0 ? null : s))
    .refine((s) => s === null || s.length >= min, { message: msg })
    .nullable()
    .optional();

export const setVibeSchema = z.object({
  mood: z.enum(VIBE_MOOD_KEYS),
  note: optionalText(1, 80, "Keep the note under 80 characters."),
  titleId: z.string().uuid().nullable().optional(),
  areaLabel: optionalText(
    2,
    40,
    "Use 2 to 40 characters for the area, like a city."
  ),
});
export type SetVibeInput = z.input<typeof setVibeSchema>;

export const removeVibeSchema = z.object({ userId: z.string().uuid() });
