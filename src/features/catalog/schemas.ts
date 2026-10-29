import { z } from "zod";

export const toggleTitleFavoriteSchema = z.object({
  titleId: z.string().uuid(),
});

export type ToggleTitleFavoriteInput = z.infer<
  typeof toggleTitleFavoriteSchema
>;

export const trailersFiltersSchema = z.object({
  cursor: z.string().optional(),
  type: z.enum(["anime", "manga", "manhwa", "novel"]).optional(),
  limit: z.number().int().min(1).max(50).optional(),
});
