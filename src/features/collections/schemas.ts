import { z } from "zod";

export const toggleCollectionLikeSchema = z.object({
  collectionId: z.string().uuid(),
});

export type ToggleCollectionLikeInput = z.infer<
  typeof toggleCollectionLikeSchema
>;

