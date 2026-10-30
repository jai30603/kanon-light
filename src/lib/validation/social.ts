import { z } from "zod";

// ==========================================
// Follow System Schemas
// ==========================================

export const followUserSchema = z.object({
  targetUserId: z.string().uuid("Invalid user ID format"),
});

export const unfollowUserSchema = z.object({
  targetUserId: z.string().uuid("Invalid user ID format"),
});

export const respondFollowRequestSchema = z.object({
  followId: z.string().uuid("Invalid follow request ID format"),
  accept: z.boolean(),
});

// ==========================================
// Collections Schemas
// ==========================================

export const createCollectionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Collection name cannot be empty")
    .max(60, "Collection name cannot exceed 60 characters"),
  description: z
    .string()
    .trim()
    .max(300, "Description cannot exceed 300 characters")
    .optional()
    .nullable(),
  isPublic: z.boolean().default(true),
  coverTitleId: z.string().uuid("Invalid title ID").optional().nullable(),
});

export const updateCollectionSchema = z.object({
  collectionId: z.string().uuid("Invalid collection ID"),
  name: z
    .string()
    .trim()
    .min(1, "Collection name cannot be empty")
    .max(60, "Collection name cannot exceed 60 characters"),
  description: z
    .string()
    .trim()
    .max(300, "Description cannot exceed 300 characters")
    .optional()
    .nullable(),
  isPublic: z.boolean(),
  coverTitleId: z.string().uuid("Invalid title ID").optional().nullable(),
});

export const deleteCollectionSchema = z.object({
  collectionId: z.string().uuid("Invalid collection ID"),
});

export const addTitleToCollectionSchema = z.object({
  collectionId: z.string().uuid("Invalid collection ID"),
  titleId: z.string().uuid("Invalid title ID"),
});

export const removeTitleFromCollectionSchema = z.object({
  collectionId: z.string().uuid("Invalid collection ID"),
  titleId: z.string().uuid("Invalid title ID"),
});

export const reorderCollectionItemsSchema = z.object({
  collectionId: z.string().uuid("Invalid collection ID"),
  titleIds: z.array(z.string().uuid()).min(1, "Title list cannot be empty"),
});

export const shareCollectionSchema = z.object({
  collectionId: z.string().uuid("Invalid collection ID"),
});

// ==========================================
// Text Posts & Feed Schemas
// ==========================================

export const createTextPostSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Post body cannot be empty")
    .max(500, "Post body cannot exceed 500 characters"),
});

export const deleteTextPostSchema = z.object({
  postId: z.string().uuid("Invalid post ID format"),
});

export const togglePostLikeSchema = z.object({
  postId: z.string().uuid("Invalid post ID format"),
});

// ==========================================
// Feed Query Schemas
// ==========================================

export const feedQuerySchema = z.object({
  cursor: z.string().optional().nullable(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  feedTab: z.enum(["following", "discover"]).default("discover"),
  postType: z.enum(["all", "text_post", "review", "collection"]).default("all"),
});

export const newPostsCountQuerySchema = z.object({
  feedTab: z.enum(["following", "discover"]).default("discover"),
  newestPostCreatedAt: z
    .string()
    .datetime({ message: "Invalid ISO timestamp" }),
  newestPostId: z.string().uuid("Invalid post ID format"),
});

export const toggleDirectoryUnlistedSchema = z.object({
  collectionId: z.string().uuid("Invalid collection ID format"),
  unlisted: z.boolean(),
});

export const loadCollectionsDirectorySchema = z.object({
  q: z.string().max(100).optional(),
  mediaType: z.enum(["anime", "manga", "manhwa", "novel"]).optional(),
  sort: z.enum(["newest", "titles", "discussed"]).default("newest"),
  cursor: z.string().max(500).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});

export const shareVerdictToFeedSchema = z.object({
  titleId: z.string().uuid("Invalid title ID format."),
});
