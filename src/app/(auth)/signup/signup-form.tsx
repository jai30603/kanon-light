"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  signupAction,
  checkUsernameAvailabilityAction,
  ActionResult,
} from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, Loader2, AlertCircle, Eye, EyeOff } from "lucide-react";

export function SignupForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const [state, setState] = React.useState<ActionResult | null>(null);
  const [isPending, setIsPending] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  // Username live check state
  const [username, setUsername] = React.useState("");
  const [usernameCheck, setUsernameCheck] = React.useState<{
    checking: boolean;
    available?: boolean;
    message?: string;
  }>({ checking: false });

  // Debounced username availability check
  React.useEffect(() => {
    if (!username || username.length < 3) {
      return;
    }

    const timer = setTimeout(async () => {
      setUsernameCheck({ checking: true });
      try {
        const res = await checkUsernameAvailabilityAction(username);
        setUsernameCheck({
          checking: false,
          available: res.available,
          message: res.message,
        });
      } catch {
        setUsernameCheck({ checking: false, available: true });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [username]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsPending(true);
    setState(null);

    const formData = new FormData(e.currentTarget);
    if (next) {
      formData.set("next", next);
    }
    try {
      const res = await signupAction(state, formData);
      setState(res);
    } catch (err) {
      setState({
        success: false,
        error:
          err instanceof Error ? err.message : "An unexpected error occurred.",
      });
    } finally {
      setIsPending(false);
    }
  }

  if (state?.success) {
    return (
      <div className="space-y-4 py-4 text-center">
        <div className="bg-success/15 border-success/30 text-success mx-auto flex h-12 w-12 items-center justify-center rounded-full border">
          <Check className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h2 className="font-heading text-text text-lg font-bold">
            Check your email
          </h2>
          <p className="text-text-secondary text-sm">
            {state.message ||
              "We've sent a verification link to confirm your account."}
          </p>
        </div>
        <div className="pt-2">
          <Link href="/login">
            <Button variant="secondary" className="w-full">
              Back to log in
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-1 text-center">
        <h1 className="font-heading text-text text-xl font-bold tracking-tight">
          Create an account
        </h1>
        <p className="text-text-secondary text-xs">
          Join Kanon Light to rate, review, and track your library
        </p>
      </div>

      {state?.error && (
        <div
          role="alert"
          className="border-danger/30 bg-danger/10 text-danger flex items-center gap-2 rounded-xl border p-3 text-xs"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      {/* Email Field */}
      <div className="space-y-1">
        <label htmlFor="email" className="text-text block text-xs font-medium">
          Email address
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          aria-describedby={
            state?.fieldErrors?.email ? "email-error" : undefined
          }
          aria-invalid={!!state?.fieldErrors?.email}
          className="w-full"
        />
        {state?.fieldErrors?.email && (
          <p id="email-error" className="text-danger text-[11px]">
            {state.fieldErrors.email[0]}
          </p>
        )}
      </div>

      {/* Username Field with Live Availability */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <label
            htmlFor="username"
            className="text-text block text-xs font-medium"
          >
            Username
          </label>
          {username.length >= 3 && (
            <div className="flex items-center gap-1 text-[11px]">
              {usernameCheck.checking ? (
                <span className="text-muted flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" /> checking...
                </span>
              ) : usernameCheck.available ? (
                <span className="text-success flex items-center gap-1 font-medium">
                  <Check className="h-3 w-3" /> available
                </span>
              ) : (
                <span className="text-danger flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" /> taken
                </span>
              )}
            </div>
          )}
        </div>
        <Input
          id="username"
          name="username"
          type="text"
          value={username}
          onChange={(e) => {
            const val = e.target.value.toLowerCase().trim();
            setUsername(val);
            if (val.length < 3) {
              setUsernameCheck({ checking: false });
            }
          }}
          autoComplete="username"
          required
          placeholder="username"
          aria-describedby="username-hint username-error"
          aria-invalid={
            !!state?.fieldErrors?.username || usernameCheck.available === false
          }
          className="w-full font-mono text-base md:text-xs"
        />
        <p id="username-hint" className="text-muted text-[11px]">
          3-20 lowercase letters, numbers, or underscores.
        </p>
        {state?.fieldErrors?.username && (
          <p id="username-error" className="text-danger text-[11px]">
            {state.fieldErrors.username[0]}
          </p>
        )}
      </div>

      {/* Password Field */}
      <div className="space-y-1">
        <label
          htmlFor="password"
          className="text-text block text-xs font-medium"
        >
          Password
        </label>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            placeholder="At least 8 characters"
            aria-describedby={
              state?.fieldErrors?.password ? "password-error" : undefined
            }
            aria-invalid={!!state?.fieldErrors?.password}
            className="w-full pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="text-muted hover:text-text absolute top-1/2 right-2.5 -translate-y-1/2 p-1 focus:outline-none"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
        {state?.fieldErrors?.password && (
          <p id="password-error" className="text-danger text-[11px]">
            {state.fieldErrors.password[0]}
          </p>
        )}
      </div>

      {/* Terms & 13+ Checkbox */}
      <div className="space-y-1.5 pt-1">
        <label className="text-text-secondary flex cursor-pointer items-start gap-2 text-xs select-none">
          <input
            type="checkbox"
            name="acceptTerms"
            required
            className="border-border dark:accent-primary accent-accent-fg focus-visible:ring-ring focus-visible:ring-offset-background mt-0.5 h-4 w-4 cursor-pointer rounded transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="text-accent-fg hover:underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-accent-fg hover:underline">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        <p className="text-muted pl-6 text-[11px]">
          You must be 13 years of age or older to create an account.
        </p>
        {state?.fieldErrors?.acceptTerms && (
          <p className="text-danger pl-6 text-[11px]">
            {state.fieldErrors.acceptTerms[0]}
          </p>
        )}
      </div>

      {/* Submit Button */}
      <Button
        type="submit"
        disabled={
          isPending ||
          usernameCheck.checking ||
          usernameCheck.available === false
        }
        className="mt-2 w-full"
        size="default"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Creating account...
          </>
        ) : (
          "Create account"
        )}
      </Button>

      {/* Login link */}
      <p className="text-text-secondary pt-2 text-center text-xs">
        Already have an account?{" "}
        <Link
          href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
          className="text-accent-fg font-medium hover:underline"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}
