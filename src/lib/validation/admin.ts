import { z } from "zod";

export const suspendUserSchema = z.object({
  userId: z.string().uuid("Invalid user ID."),
  reason: z
    .string()
    .min(5, "Reason must be at least 5 characters.")
    .max(500, "Reason must be 500 characters or fewer.")
    .trim(),
});

export const unsuspendUserSchema = z.object({
  userId: z.string().uuid("Invalid user ID."),
});

export const submitReportSchema = z.object({
  targetType: z.enum([
    "user",
    "review",
    "post",
    "collection",
    "message",
    "news_item",
    "comment",
  ]),
  targetId: z.string().uuid("Invalid target ID."),
  reason: z
    .string()
    .min(1, "Reason is required.")
    .max(500, "Reason must be 500 characters or fewer.")
    .trim(),
});

export const moderateReportSchema = z.object({
  reportId: z.string().uuid("Invalid report ID."),
});

export const adminUpdateTitleSchema = z.object({
  titleId: z.string().uuid("Invalid title ID."),
  title: z.string().min(1, "Title is required.").max(300).optional(),
  titleEnglish: z.string().max(300).nullable().optional(),
  titleNative: z.string().max(300).nullable().optional(),
  type: z.enum(["anime", "manga", "manhwa", "novel"]).optional(),
  format: z.string().nullable().optional(),
  year: z.number().int().min(1900).max(2100).nullable().optional(),
  season: z.string().nullable().optional(),
  status: z.string().optional(),
  episodes: z.number().int().nullable().optional(),
  chapters: z.number().int().nullable().optional(),
  volumes: z.number().int().nullable().optional(),
  durationMinutes: z.number().int().nullable().optional(),
  countryOfOrigin: z.string().nullable().optional(),
  ageRating: z.string().nullable().optional(),
  synopsis: z.string().nullable().optional(),
  trailerYoutubeId: z.string().nullable().optional(),
  isPublishable: z.boolean().optional(),
  isAdminLocked: z.boolean().optional(),
});

export const adminSetPublishableSchema = z.object({
  titleId: z.string().uuid("Invalid title ID."),
  isPublishable: z.boolean(),
});

export const listCatalogTitlesSchema = z.object({
  query: z.string().max(200).optional(),
  type: z.string().max(50).optional(),
  publishable: z.boolean().optional(),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
});

export const listReportsSchema = z.object({
  status: z.enum(["pending", "resolved", "dismissed", "all"]).optional(),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
});

export const listUsersSchema = z.object({
  query: z.string().max(200).optional(),
  status: z.enum(["all", "active", "suspended"]).optional(),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
});

export type SuspendUserInput = z.infer<typeof suspendUserSchema>;
export type UnsuspendUserInput = z.infer<typeof unsuspendUserSchema>;
export type SubmitReportInput = z.infer<typeof submitReportSchema>;
export type ModerateReportInput = z.infer<typeof moderateReportSchema>;
export type AdminUpdateTitleInput = z.infer<typeof adminUpdateTitleSchema>;
export type AdminSetPublishableInput = z.infer<
  typeof adminSetPublishableSchema
>;
