import { z } from "zod";

/**
 * Allowlist of known setting keys with a Zod schema per key.
 */
export const appSettingSchemas = {
  comments_enabled: z.object({
    enabled: z.boolean(),
  }),
  collections_directory_enabled: z.object({
    enabled: z.boolean(),
  }),
  social_proof_enabled: z.object({
    enabled: z.boolean(),
  }),
  guest_feed_preview_count: z.union([
    z.number().int().min(0).max(20),
    z.object({
      count: z.number().int().min(0).max(20),
    }),
  ]),
  feed_prioritize_following: z.object({
    enabled: z.boolean(),
  }),
  feed_unseen_window_days: z.union([
    z.number().int().min(1).max(30),
    z.object({
      days: z.number().int().min(1).max(30),
    }),
  ]),
  seo_indexing_enabled: z.object({
    enabled: z.boolean(),
  }),
  permalink_pages_enabled: z.object({
    enabled: z.boolean(),
  }),
} as const;

export type AppSettingKey = keyof typeof appSettingSchemas;

export const updateAppSettingSchema = z
  .object({
    key: z.string(),
    value: z.unknown(),
  })
  .superRefine((data, ctx) => {
    const schema = appSettingSchemas[data.key as AppSettingKey];
    if (!schema) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Unknown or disallowed app setting key: '${data.key}'`,
        path: ["key"],
      });
      return;
    }
    const result = schema.safeParse(data.value);
    if (!result.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Invalid value for setting '${data.key}': ${
          result.error.issues[0]?.message || "Invalid value"
        }`,
        path: ["value"],
      });
    }
  });
