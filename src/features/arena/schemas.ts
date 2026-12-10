import { z } from "zod";

export const ARENA_DURATIONS = [1, 3, 7] as const;

const question = z
  .string()
  .trim()
  .min(3, "Ask a question of at least 3 characters.")
  .max(140, "Keep the question under 140 characters.");

const duration = z
  .number()
  .int()
  .refine((d) => (ARENA_DURATIONS as readonly number[]).includes(d), {
    message: "Pick 1, 3 or 7 days.",
  });

export const createArenaPollSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("titles"),
    question,
    durationDays: duration,
    titleIds: z
      .array(z.string().uuid())
      .min(2, "Pick at least 2 titles.")
      .max(4, "Pick at most 4 titles.")
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "Each title can only appear once.",
      }),
  }),
  z.object({
    kind: z.literal("text"),
    question,
    durationDays: duration,
    labels: z
      .array(
        z
          .string()
          .trim()
          .min(1, "Options can't be empty.")
          .max(80, "Keep options under 80 characters.")
      )
      .min(2, "Add at least 2 options.")
      .max(4, "Add at most 4 options.")
      .refine(
        (ls) => new Set(ls.map((l) => l.toLowerCase())).size === ls.length,
        { message: "Options must be different." }
      ),
  }),
]);
export type CreateArenaPollInput = z.input<typeof createArenaPollSchema>;

export const voteArenaSchema = z.object({
  pollId: z.string().uuid(),
  optionId: z.string().uuid(),
});

export const arenaPollIdSchema = z.object({ pollId: z.string().uuid() });
