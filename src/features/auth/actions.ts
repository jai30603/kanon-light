"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import {
  signupSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  usernameSchema,
} from "@/lib/validation/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  getClientIp,
  sanitizeNextUrl,
  sanitizeNextParam,
} from "@/lib/server-utils";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { logger } from "@/lib/logger";

export interface ActionResult<T = unknown> {
  success: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  data?: T;
  message?: string;
}

/**
 * Checks if a given username is valid and available.
 * Rate limited to 30 requests per minute per IP.
 */
export async function checkUsernameAvailabilityAction(
  username: string
): Promise<{ available: boolean; message?: string }> {
  // Rate limit: 30 checks per minute per IP
  const ip = await getClientIp();
  const rateLimit = await checkRateLimit({
    key: `username-check:${ip}`,
    maxAttempts: 30,
    windowMs: 60 * 1000,
  });

  if (!rateLimit.success) {
    return {
      available: false,
      message: "Too many checks. Please wait a moment.",
    };
  }

  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) {
    return {
      available: false,
      message: parsed.error.issues[0]?.message || "Invalid username",
    };
  }

  const cleanUsername = username.toLowerCase().trim();

  try {
    if (!process.env.DATABASE_URL) {
      return { available: true };
    }

    const existing = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(sql`lower(${profiles.username})`, cleanUsername))
      .limit(1);

    if (existing.length > 0) {
      return { available: false, message: "Username is already taken" };
    }

    return { available: true, message: "Username is available" };
  } catch {
    // Allow progression if database check fails in offline mock environment
    return { available: true };
  }
}

/**
 * Server action for user registration.
 */
export async function signupAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const rawData = {
    email: formData.get("email"),
    username: formData.get("username"),
    password: formData.get("password"),
    acceptTerms:
      formData.get("acceptTerms") === "on" ||
      formData.get("acceptTerms") === "true",
  };

  const parsed = signupSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      success: false,
      fieldErrors: parsed.error.flatten().fieldErrors,
      error: "Please correct the errors in the form.",
    };
  }

  const { email, username, password } = parsed.data;

  // Rate limit: 5 signups per hour per IP
  const ip = await getClientIp();
  const rateLimit = await checkRateLimit({
    key: `signup:${ip}`,
    maxAttempts: 5,
    windowMs: 60 * 60 * 1000,
  });

  if (!rateLimit.success) {
    return {
      success: false,
      error: "Too many signup attempts. Please try again later.",
    };
  }

  // Double check username availability
  const availability = await checkUsernameAvailabilityAction(username);
  if (!availability.available) {
    return {
      success: false,
      error: availability.message || "Username is not available.",
      fieldErrors: {
        username: [availability.message || "Username is not available"],
      },
    };
  }

  const headerList = await headers();
  const origin =
    headerList.get("origin") ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:3000";

  const rawNext = formData.get("next") as string | null;
  const safeNext = sanitizeNextParam(rawNext);
  const emailRedirectTo = safeNext
    ? `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`
    : `${origin}/auth/callback`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo,
      data: {
        username: username.toLowerCase(),
        display_name: username,
      },
    },
  });

  if (error) {
    logger.error("Supabase signup error", error.message);
    return {
      success: false,
      error: error.message || "Failed to create account. Please try again.",
    };
  }

  // If email confirmation is required and user is not auto-confirmed
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    // Identity already exists
    return {
      success: true,
      message:
        "An account with this email may already exist. If so, a confirmation link was sent.",
    };
  }

  return {
    success: true,
    message:
      "Account created successfully! Check your email to confirm your account.",
  };
}

/**
 * Server action for user login.
 */
export async function loginAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const rawData = {
    email: formData.get("email"),
    password: formData.get("password"),
  };

  const parsed = loginSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      success: false,
      fieldErrors: parsed.error.flatten().fieldErrors,
      error: "Please provide a valid email and password.",
    };
  }

  const { email, password } = parsed.data;

  // Rate limit: 5 attempts per 15 minutes per IP
  const ip = await getClientIp();
  const rateLimit = await checkRateLimit({
    key: `login:${ip}`,
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateLimit.success) {
    return {
      success: false,
      error: "Too many login attempts. Please try again in a few minutes.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    // Always return generic error to prevent account enumeration
    return {
      success: false,
      error: "Invalid email or password.",
    };
  }

  const next = formData.get("next") as string | null;
  const targetUrl = sanitizeNextUrl(next);

  redirect(targetUrl);
}

/**
 * Server action for user logout.
 */
export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

/**
 * Server action for requesting a password reset email.
 */
export async function forgotPasswordAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const rawData = {
    email: formData.get("email"),
  };

  const parsed = forgotPasswordSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      success: false,
      fieldErrors: parsed.error.flatten().fieldErrors,
      error: "Please provide a valid email address.",
    };
  }

  const { email } = parsed.data;

  // Rate limit: 3 attempts per hour per IP
  const ip = await getClientIp();
  const rateLimit = await checkRateLimit({
    key: `forgot-pw:${ip}`,
    maxAttempts: 3,
    windowMs: 60 * 60 * 1000,
  });

  if (!rateLimit.success) {
    return {
      success: false,
      error: "Too many password reset requests. Please try again later.",
    };
  }

  const headerList = await headers();
  const origin =
    headerList.get("origin") ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:3000";

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });

  // Always return generic friendly message without revealing email existence
  return {
    success: true,
    message:
      "If an account exists with that email address, we've sent password reset instructions.",
  };
}

/**
 * Server action for updating password with a recovery token.
 */
export async function resetPasswordAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const rawData = {
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  };

  const parsed = resetPasswordSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      success: false,
      fieldErrors: parsed.error.flatten().fieldErrors,
      error: "Please resolve the errors below.",
    };
  }

  const { password } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password,
  });

  if (error) {
    return {
      success: false,
      error:
        error.message || "Failed to reset password. The link may have expired.",
    };
  }

  return {
    success: true,
    message: "Your password has been successfully updated. You can now log in.",
  };
}
