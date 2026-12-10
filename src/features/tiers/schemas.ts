import { z } from "zod";
import { MAX_TIER_ITEMS, MAX_TIERS, MIN_TIERS } from "./rules";

export const saveTierListSchema = z
  .object({
    id: z.string().uuid().nullable().optional(),
    name: z
      .string()
      .trim()
      .min(1, "Give your tier list a name.")
      .max(80, "Keep the name under 80 characters."),
    description: z
      .string()
      .trim()
      .max(300, "Keep the description under 300 characters.")
      .default(""),
    isPublic: z.boolean().default(true),
    tiers: z
      .array(
        z.object({
          key: z.string().regex(/^[a-z0-9_]{1,16}$/),
          label: z
            .string()
            .trim()
            .min(1, "Tier labels can't be empty.")
            .max(24, "Keep tier labels under 24 characters."),
        })
      )
      .min(MIN_TIERS, `Use at least ${MIN_TIERS} tiers.`)
      .max(MAX_TIERS, `Use at most ${MAX_TIERS} tiers.`),
    items: z
      .array(
        z.object({
          titleId: z.string().uuid(),
          tierKey: z.string().regex(/^[a-z0-9_]{1,16}$/),
        })
      )
      .max(MAX_TIER_ITEMS, `A tier list can hold ${MAX_TIER_ITEMS} titles.`),
  })
  .refine((v) => new Set(v.tiers.map((t) => t.key)).size === v.tiers.length, {
    message: "Tier keys must be unique.",
  });
export type SaveTierListInput = z.input<typeof saveTierListSchema>;

export const tierListIdSchema = z.object({ id: z.string().uuid() });
