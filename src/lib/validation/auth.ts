import { z } from "zod";

export const RESERVED_USERNAMES = [
  "admin",
  "root",
  "support",
  "kanon",
  "kanonlight",
  "moderator",
  "settings",
  "login",
  "signup",
  "api",
  "help",
  "null",
  "undefined",
] as const;

export const AVATAR_COLOR_TOKENS = [
  "text-primary",
  "text-cyan",
  "text-amber",
  "text-rose",
  "text-emerald",
  "text-blue",
  "text-indigo",
  "text-fuchsia",
] as const;

export type AvatarColorToken = (typeof AVATAR_COLOR_TOKENS)[number];

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters")
  .max(20, "Username cannot exceed 20 characters")
  .regex(
    /^[a-z0-9_]+$/,
    "Username can only contain lowercase letters, numbers, and underscores"
  )
  .refine(
    (val) =>
      !RESERVED_USERNAMES.includes(
        val.toLowerCase() as (typeof RESERVED_USERNAMES)[number]
      ),
    {
      message: "This username is reserved and cannot be registered",
    }
  );

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .email("Please enter a valid email address")
  .max(255, "Email is too long");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password cannot exceed 128 characters");

export const signupSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  password: passwordSchema,
  acceptTerms: z.boolean().refine((val) => val === true, {
    message: "You must agree to the Terms of Service and Privacy Policy",
  }),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .max(40, "Display name cannot exceed 40 characters")
    .optional()
    .or(z.literal("")),
  bio: z
    .string()
    .trim()
    .max(200, "Bio cannot exceed 200 characters")
    .optional()
    .or(z.literal("")),
  avatarColor: z
    .string()
    .transform((val) => (val === "text-brand-orange" ? "text-primary" : val))
    .refine((val) => AVATAR_COLOR_TOKENS.includes(val as AvatarColorToken), {
      message: "Please select a valid avatar color",
    }),
});

export const updatePrivacySchema = z.object({
  isPrivate: z.boolean().optional(),
  shareLikesWithFollowers: z.boolean().optional(),
  searchIndexingOptOut: z.boolean().optional(),
});

export const changeEmailSchema = z.object({
  newEmail: emailSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordSchema,
    confirmNewPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: "New passwords do not match",
    path: ["confirmNewPassword"],
  });

export const deleteAccountSchema = z.object({
  usernameConfirmation: z
    .string()
    .trim()
    .min(1, "Please type your username to confirm"),
  password: z.string().min(1, "Password is required to delete account"),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdatePrivacyInput = z.infer<typeof updatePrivacySchema>;
export type ChangeEmailInput = z.infer<typeof changeEmailSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
