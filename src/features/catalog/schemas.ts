import { z } from "zod";

export const toggleTitleFavoriteSchema = z.object({
  titleId: z.string().uuid(),
});

export type ToggleTitleFavoriteInput = z.infer<
  typeof toggleTitleFavoriteSchema
>;
