"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireActiveUser } from "@/lib/auth";
import {
  updateProfileSchema,
  updatePrivacySchema,
  changeEmailSchema,
  changePasswordSchema,
  deleteAccountSchema,
} from "@/lib/validation/auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logger } from "@/lib/logger";

export interface ProfileActionResult<T = unknown> {
  success: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  message?: string;
  data?: T;
}

/**
 * Updates public profile fields (display name, bio, avatar color).
 */
export async function updateProfileAction(
  prevState: ProfileActionResult | null,
  formData: FormData
): Promise<ProfileActionResult> {
  const auth = await requireActiveUser();
  if (!auth.ok) {
    return {
      success: false,
      error: auth.error,
    };
  }
  const user = auth.user.user;

  const rawData = {
    displayName: formData.get("displayName") || "",
    bio: formData.get("bio") || "",
    avatarColor: formData.get("avatarColor"),
  };

  const parsed = updateProfileSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      success: false,
      fieldErrors: parsed.error.flatten().fieldErrors,
      error: "Please correct the errors in the profile form.",
    };
  }

  const { displayName, bio, avatarColor } = parsed.data;

  try {
    if (process.env.DATABASE_URL) {
      await db
        .update(profiles)
        .set({
          displayName: displayName || null,
          bio: bio || null,
          avatarColor,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, user.id));
    }

    revalidatePath("/settings");
    revalidatePath(`/u/${user.user_metadata?.username || ""}`);
    return { success: true, message: "Profile updated successfully!" };
  } catch (error) {
    logger.error("Failed to update profile", error);
    return {
      success: false,
      error: "Failed to update profile. Please try again.",
    };
  }
}

/**
 * Updates profile privacy setting.
 */
export async function updatePrivacyAction(
  prevState: ProfileActionResult | null,
  formData: FormData
): Promise<ProfileActionResult> {
  const auth = await requireActiveUser();
  if (!auth.ok) {
    return {
      success: false,
      error: auth.error,
    };
  }
  const user = auth.user.user;

  const rawData: Record<string, boolean> = {};
  if (formData.has("isPrivate")) {
    rawData.isPrivate =
      formData.get("isPrivate") === "true" ||
      formData.get("isPrivate") === "on";
  }
  if (formData.has("shareLikesWithFollowers")) {
    rawData.shareLikesWithFollowers =
      formData.get("shareLikesWithFollowers") === "true" ||
      formData.get("shareLikesWithFollowers") === "on";
  }
  if (formData.has("searchIndexingOptOut")) {
    rawData.searchIndexingOptOut =
      formData.get("searchIndexingOptOut") === "true" ||
      formData.get("searchIndexingOptOut") === "on";
  }

  const parsed = updatePrivacySchema.safeParse(rawData);
  if (!parsed.success || Object.keys(parsed.data).length === 0) {
    return { success: false, error: "Invalid privacy setting." };
  }

  const updateFields: {
    isPrivate?: boolean;
    shareLikesWithFollowers?: boolean;
    searchIndexingOptOut?: boolean;
    updatedAt: Date;
  } = {
    updatedAt: new Date(),
  };

  if (parsed.data.isPrivate !== undefined) {
    updateFields.isPrivate = parsed.data.isPrivate;
  }
  if (parsed.data.shareLikesWithFollowers !== undefined) {
    updateFields.shareLikesWithFollowers = parsed.data.shareLikesWithFollowers;
  }
  if (parsed.data.searchIndexingOptOut !== undefined) {
    updateFields.searchIndexingOptOut = parsed.data.searchIndexingOptOut;
  }

  try {
    if (process.env.DATABASE_URL) {
      await db
        .update(profiles)
        .set(updateFields)
        .where(eq(profiles.id, user.id));
    }

    revalidatePath("/settings");
    revalidatePath(`/u/${user.user_metadata?.username || ""}`);
    return {
      success: true,
      message: "Privacy settings updated successfully.",
    };
  } catch (error) {
    logger.error("Failed to update privacy", error);
    return { success: false, error: "Failed to update privacy settings." };
  }
}

/**
 * Requests an email change (triggers confirmation flow).
 */
export async function changeEmailAction(
  prevState: ProfileActionResult | null,
  formData: FormData
): Promise<ProfileActionResult> {
  const auth = await requireActiveUser();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  const rawData = {
    newEmail: formData.get("newEmail"),
  };

  const parsed = changeEmailSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      success: false,
      fieldErrors: parsed.error.flatten().fieldErrors,
      error: "Please provide a valid email address.",
    };
  }

  const { newEmail } = parsed.data;
  const supabase = await createClient();

  const { error } = await supabase.auth.updateUser({
    email: newEmail,
  });

  if (error) {
    return {
      success: false,
      error: error.message || "Failed to update email.",
    };
  }

  return {
    success: true,
    message:
      "A confirmation email has been sent to your new email address. Please click the link to confirm.",
  };
}

/**
 * Changes password after verifying current password.
 */
export async function changePasswordAction(
  prevState: ProfileActionResult | null,
  formData: FormData
): Promise<ProfileActionResult> {
  const auth = await requireActiveUser();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }
  const user = auth.user.user;

  if (!user.email) {
    return {
      success: false,
      error: "You must be logged in with a valid email.",
    };
  }

  const rawData = {
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmNewPassword: formData.get("confirmNewPassword"),
  };

  const parsed = changePasswordSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      success: false,
      fieldErrors: parsed.error.flatten().fieldErrors,
      error: "Please resolve the password errors.",
    };
  }

  const { currentPassword, newPassword } = parsed.data;
  const supabase = await createClient();

  // Verify current password first
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });

  if (verifyError) {
    return {
      success: false,
      error: "Incorrect current password.",
      fieldErrors: { currentPassword: ["Current password is incorrect"] },
    };
  }

  // Update password
  const { error: updateError } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (updateError) {
    return {
      success: false,
      error: updateError.message || "Failed to update password.",
    };
  }

  return {
    success: true,
    message: "Password changed successfully!",
  };
}

/**
 * Signs user out of all sessions/devices.
 */
export async function logoutAllDevicesAction(): Promise<void> {
  const auth = await requireActiveUser({ allowlistedAction: "logout" });
  if (!auth.ok && auth.code === "unauthenticated") {
    redirect("/login");
  }
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/login");
}

/**
 * Danger Zone: Delete user account completely.
 * Uses the server-only admin client with the service role key to delete auth.users (cascades to profile).
 */
export async function deleteAccountAction(
  prevState: ProfileActionResult | null,
  formData: FormData
): Promise<ProfileActionResult> {
  const auth = await requireActiveUser({
    allowlistedAction: "delete_account",
  });
  if (!auth.ok) {
    return {
      success: false,
      error: auth.error,
    };
  }
  const user = auth.user.user;

  if (!user.email) {
    return {
      success: false,
      error: "You must be logged in with a valid email.",
    };
  }

  const rawData = {
    usernameConfirmation: formData.get("usernameConfirmation"),
    password: formData.get("password"),
  };

  const parsed = deleteAccountSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      success: false,
      fieldErrors: parsed.error.flatten().fieldErrors,
      error: "Please provide both confirmation username and password.",
    };
  }

  const { usernameConfirmation, password } = parsed.data;
  const supabase = await createClient();

  // Verify username match
  const expectedUsername = user.user_metadata?.username;
  if (
    !expectedUsername ||
    usernameConfirmation.toLowerCase() !== expectedUsername.toLowerCase()
  ) {
    return {
      success: false,
      error: "The username you typed does not match your current username.",
      fieldErrors: {
        usernameConfirmation: ["Username does not match"],
      },
    };
  }

  // Verify password
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password,
  });

  if (verifyError) {
    return {
      success: false,
      error: "Incorrect password. Account deletion aborted.",
      fieldErrors: { password: ["Incorrect password"] },
    };
  }

  try {
    const adminClient = createAdminClient();
    const { error: deleteError } = await adminClient.auth.admin.deleteUser(
      user.id
    );

    if (deleteError) {
      logger.error("Failed to delete user via admin API", deleteError);
      return {
        success: false,
        error: "Failed to delete account. Please try again.",
      };
    }

    await supabase.auth.signOut();
  } catch (err) {
    logger.error("Account deletion exception", err);
    return {
      success: false,
      error: "Failed to delete account due to a server error.",
    };
  }

  redirect("/account-deleted");
}
