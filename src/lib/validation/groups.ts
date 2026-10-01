import { z } from "zod";

// ==========================================
// Community Groups Schemas
// ==========================================

export const createGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Group name cannot be empty")
    .max(60, "Group name cannot exceed 60 characters"),
  description: z
    .string()
    .trim()
    .max(300, "Description cannot exceed 300 characters")
    .optional()
    .nullable(),
  isPublic: z.boolean().default(true),
});

export const updateGroupSchema = z.object({
  groupId: z.string().uuid("Invalid group ID format"),
  name: z
    .string()
    .trim()
    .min(1, "Group name cannot be empty")
    .max(60, "Group name cannot exceed 60 characters"),
  description: z
    .string()
    .trim()
    .max(300, "Description cannot exceed 300 characters")
    .optional()
    .nullable(),
  isPublic: z.boolean(),
});

export const deleteGroupSchema = z.object({
  groupId: z.string().uuid("Invalid group ID format"),
});

export const joinGroupSchema = z.object({
  groupId: z.string().uuid("Invalid group ID format"),
});

export const respondJoinRequestSchema = z.object({
  groupId: z.string().uuid("Invalid group ID format"),
  userId: z.string().uuid("Invalid user ID format"),
  accept: z.boolean(),
});

export const leaveGroupSchema = z.object({
  groupId: z.string().uuid("Invalid group ID format"),
});

export const removeMemberSchema = z.object({
  groupId: z.string().uuid("Invalid group ID format"),
  userId: z.string().uuid("Invalid user ID format"),
});

export const createGroupPostSchema = z.object({
  groupId: z.string().uuid("Invalid group ID format"),
  postTitle: z
    .string()
    .trim()
    .max(120, "Title cannot exceed 120 characters")
    .optional()
    .nullable(),
  body: z
    .string()
    .trim()
    .min(1, "Post body cannot be empty")
    .max(2000, "Post body cannot exceed 2000 characters"),
});

export const deleteGroupPostSchema = z.object({
  postId: z.string().uuid("Invalid post ID format"),
});

export const groupQuerySchema = z.object({
  cursor: z.string().optional().nullable(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().optional().nullable(),
});
