import { platformFeaturesSchema } from "@/features/platform/features";
import { z } from "zod";
import { BADGE_KEYS, type BadgeKey } from "@/features/badges/definitions";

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
  taste_circle_config: z.object({
    enabled: z.boolean().default(true),
    minShared: z.number().int().min(1).max(50).default(5),
    minTypeShared: z.number().int().min(1).max(20).default(3),
    minMatchPercent: z.number().int().min(0).max(100).default(70),
    gateRatings: z.number().int().min(1).max(50).default(5),
    goalRatings: z.number().int().min(1).max(100).default(10),
    cacheMinutes: z.number().int().min(1).max(1440).default(15),
    baselinePercent: z.number().int().min(0).max(100).default(65),
    summaryEnabled: z.boolean().default(true),
    shareEnabled: z.boolean().default(true),
    twinEnabled: z.boolean().default(true),
    twinMinPercent: z.number().int().min(50).max(100).default(85),
    twinMinShared: z.number().int().min(5).max(200).default(25),
    hotTakesEnabled: z.boolean().default(true),
    hotTakeMinRaters: z.number().int().min(5).max(1000).default(20),
    hotTakeMinGap: z.number().min(1).max(3).default(1.5),
    groupEnabled: z.boolean().default(true),
    groupMaxMembers: z.number().int().min(2).max(6).default(4),
    notificationsEnabled: z.boolean().default(true),
    notifyCooldownDays: z.number().int().min(1).max(30).default(7),
    circleEnabled: z.boolean().default(false),
  }),
  taste_card_config: z.object({
    enabled: z.boolean().default(true),
    minRatings: z.number().int().min(3).max(100).default(10),
    publicPageEnabled: z.boolean().default(false),
  }),
  badges_config: z.object({
    enabled: z.boolean().default(false),
    disabledKeys: z
      .array(z.string())
      .default([])
      .transform((keys) => {
        const knownSet = new Set<string>(BADGE_KEYS);
        return keys.filter((k): k is BadgeKey => knownSet.has(k));
      }),
    foundingCutoff: z
      .string()
      .refine(
        (val) => {
          const ms = Date.parse(val);
          return (
            !isNaN(ms) && (val.includes("T") || /^\d{4}-\d{2}-\d{2}$/.test(val))
          );
        },
        { message: "Invalid ISO date string" }
      )
      .nullable()
      .default(null),
  }),
  academy_config: z.object({
    enabled: z.boolean().default(false),
  }),
  platform_features: platformFeaturesSchema,
  word_filter: z.object({
    words: z
      .array(z.string().trim().toLowerCase().min(2).max(40))
      .max(500)
      .default([]),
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

export type TasteCircleConfig = z.infer<
  typeof appSettingSchemas.taste_circle_config
>;

export const DEFAULT_TASTE_CIRCLE_CONFIG: TasteCircleConfig = {
  enabled: true,
  minShared: 5,
  minTypeShared: 3,
  minMatchPercent: 70,
  gateRatings: 5,
  goalRatings: 10,
  cacheMinutes: 15,
  baselinePercent: 65,
  summaryEnabled: true,
  shareEnabled: true,
  twinEnabled: true,
  twinMinPercent: 85,
  twinMinShared: 25,
  hotTakesEnabled: true,
  hotTakeMinRaters: 20,
  hotTakeMinGap: 1.5,
  groupEnabled: true,
  groupMaxMembers: 4,
  notificationsEnabled: true,
  notifyCooldownDays: 7,
  circleEnabled: false,
};

export type TasteCardConfig = z.infer<
  typeof appSettingSchemas.taste_card_config
>;

export const DEFAULT_TASTE_CARD_CONFIG: TasteCardConfig = {
  enabled: true,
  minRatings: 10,
  publicPageEnabled: false,
};

export type BadgesConfig = z.infer<typeof appSettingSchemas.badges_config>;
export const badgesConfigSchema = appSettingSchemas.badges_config;

export const DEFAULT_BADGES_CONFIG: BadgesConfig = {
  enabled: false,
  disabledKeys: [],
  foundingCutoff: null,
};

export type AcademyConfig = z.infer<typeof appSettingSchemas.academy_config>;
export const academyConfigSchema = appSettingSchemas.academy_config;

export const DEFAULT_ACADEMY_CONFIG: AcademyConfig = {
  enabled: false,
};
