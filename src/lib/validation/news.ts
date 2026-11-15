import { z } from "zod";
import { isValidHttpUrl } from "@/lib/urls";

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
    .max(1000, "URL is too long.")
    .refine((val) => isValidHttpUrl(val), {
      message: "A valid source link (http/https) is required.",
    }),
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
    .max(1000, "URL is too long.")
    .optional()
    .nullable()
    .or(z.literal(""))
    .refine((val) => !val || isValidHttpUrl(val), {
      message: "Invalid URL format (must be http/https).",
    })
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
