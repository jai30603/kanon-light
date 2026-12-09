/** Shared result shape for platform v2 server actions. */
export interface PlatformActionResponse<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
  code?:
    "unauthenticated" | "suspended" | "disabled" | "rate_limited" | "invalid";
}

export const FEATURE_OFF_ERROR = "This feature isn't available right now.";
export const RATE_LIMIT_ERROR =
  "You're doing that too fast. Try again in a bit.";
export const GENERIC_ERROR = "Something went wrong. Please try again.";
