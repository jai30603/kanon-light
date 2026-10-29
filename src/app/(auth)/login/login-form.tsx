"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { loginAction, ActionResult } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";

export function LoginForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const urlError = searchParams.get("error");

  const [state, setState] = React.useState<ActionResult | null>(() =>
    urlError === "auth_callback_failed"
      ? {
          success: false,
          error:
            "Authentication session expired or invalid. Please log in again.",
        }
      : null
  );
  const [isPending, setIsPending] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsPending(true);
    setState(null);

    const formData = new FormData(e.currentTarget);
    if (next) {
      formData.set("next", next);
    }

    try {
      const res = await loginAction(state, formData);
      if (res && !res.success) {
        setState(res);
      }
    } catch (err) {
      // If redirect throws Next.js redirection signal, let it bubble
      if (err instanceof Error && err.message.includes("NEXT_REDIRECT")) {
        throw err;
      }
      setState({
        success: false,
        error: "Invalid email or password.",
      });
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-1 text-center">
        <h1 className="font-heading text-text text-xl font-bold tracking-tight">
          Welcome back
        </h1>
        <p className="text-text-secondary text-xs">
          Enter your credentials to access your library and profile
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

      {/* Password Field */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <label
            htmlFor="password"
            className="text-text block text-xs font-medium"
          >
            Password
          </label>
          <Link
            href="/forgot-password"
            className="text-accent-fg text-[11px] hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder="••••••••"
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

      {/* Submit Button */}
      <Button
        type="submit"
        disabled={isPending}
        className="mt-2 w-full"
        size="default"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Signing in...
          </>
        ) : (
          "Sign in"
        )}
      </Button>

      {/* Signup Link */}
      <p className="text-text-secondary pt-2 text-center text-xs">
        Don&apos;t have an account?{" "}
        <Link
          href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"}
          className="text-accent-fg font-medium hover:underline"
        >
          Sign up
        </Link>
      </p>
    </form>
  );
}
