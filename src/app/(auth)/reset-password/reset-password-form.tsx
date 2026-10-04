"use client";

import * as React from "react";
import Link from "next/link";
import { resetPasswordAction, ActionResult } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertCircle, Check, Eye, EyeOff, Loader2 } from "lucide-react";

export function ResetPasswordForm() {
  const [state, setState] = React.useState<ActionResult | null>(null);
  const [isPending, setIsPending] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsPending(true);
    setState(null);

    const formData = new FormData(e.currentTarget);
    try {
      const res = await resetPasswordAction(state, formData);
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
        <div className="bg-success/15 border-success/30 text-success mx-auto flex h-12 w-12 items-center justify-center rounded-none border">
          <Check className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h2 className="font-heading text-text text-lg font-bold">
            Password Updated
          </h2>
          <p className="text-text-secondary text-xs">
            {state.message ||
              "Your password has been changed. You can now log in with your new credentials."}
          </p>
        </div>
        <div className="pt-2">
          <Link href="/login">
            <Button variant="default" className="w-full">
              Proceed to log in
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
          Set new password
        </h1>
        <p className="text-text-secondary text-xs">
          Enter your new password below (at least 8 characters)
        </p>
      </div>

      {state?.error && (
        <div
          role="alert"
          className="border-danger/30 bg-danger/10 text-danger flex items-center gap-2 rounded-none border p-3 text-xs"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      {/* New Password */}
      <div className="space-y-1">
        <label
          htmlFor="password"
          className="text-text block text-xs font-medium"
        >
          New password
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

      {/* Confirm Password */}
      <div className="space-y-1">
        <label
          htmlFor="confirmPassword"
          className="text-text block text-xs font-medium"
        >
          Confirm new password
        </label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          required
          placeholder="Re-enter new password"
          aria-describedby={
            state?.fieldErrors?.confirmPassword
              ? "confirmPassword-error"
              : undefined
          }
          aria-invalid={!!state?.fieldErrors?.confirmPassword}
          className="w-full"
        />
        {state?.fieldErrors?.confirmPassword && (
          <p id="confirmPassword-error" className="text-danger text-[11px]">
            {state.fieldErrors.confirmPassword[0]}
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
            Updating password...
          </>
        ) : (
          "Save new password"
        )}
      </Button>
    </form>
  );
}
