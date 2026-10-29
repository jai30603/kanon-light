import { z } from "zod";

export const submitUserNewsSchema = z.object({
  headline: z
    .string()
    .trim()
    .min(1, "Headline is required.")
    .max(200, "Headline cannot exceed 200 characters."),
  excerpt: z
    .string()
    .trim()
    .max(500, "Excerpt cannot exceed 500 characters.")
    .optional()
    .nullable()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),
  sourceUrl: z
    .string()
    .trim()
    .url("A valid source link (http/https) is required.")
    .max(1000, "URL is too long."),
});

export const submitAdminNewsSchema = z.object({
  headline: z
    .string()
    .trim()
    .min(1, "Headline is required.")
    .max(200, "Headline cannot exceed 200 characters."),
  excerpt: z
    .string()
    .trim()
    .max(500, "Excerpt cannot exceed 500 characters.")
    .optional()
    .nullable()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),
  sourceUrl: z
    .string()
    .trim()
    .url("Invalid URL format.")
    .max(1000, "URL is too long.")
    .optional()
    .nullable()
    .or(z.literal(""))
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),
});

export const moderateNewsItemSchema = z.object({
  id: z.string().uuid("Invalid news item ID."),
});

export const loadMoreNewsSchema = z.object({
  sourceFilter: z.enum(["all", "aggregated", "community"]).optional(),
  cursor: z.string().min(1, "Cursor is required."),
  limit: z.number().int().min(1).max(50).optional(),
});

export type SubmitUserNewsInput = z.input<typeof submitUserNewsSchema>;
export type SubmitAdminNewsInput = z.input<typeof submitAdminNewsSchema>;
