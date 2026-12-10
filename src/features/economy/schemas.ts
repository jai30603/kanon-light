import { z } from "zod";

const itemKey = z.string().regex(/^[a-z0-9_]{2,40}$/, "Unknown item.");

export const buyItemSchema = z.object({ itemKey });

export const equipItemSchema = z.object({
  kind: z.enum(["frame", "banner"]),
  itemKey: itemKey.nullable(),
});
