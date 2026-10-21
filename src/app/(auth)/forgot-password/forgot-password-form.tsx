"use client";

import * as React from "react";
import Link from "next/link";
import { forgotPasswordAction, ActionResult } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertCircle, Check, Loader2 } from "lucide-react";

export function ForgotPasswordForm() {
  const [state, setState] = React.useState<ActionResult | null>(null);
  const [isPending, setIsPending] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsPending(true);
    setState(null);

    const formData = new FormData(e.currentTarget);
    try {
      const res = await forgotPasswordAction(state, formData);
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
            Check your inbox
          </h2>
          <p className="text-text-secondary text-xs leading-relaxed">
            {state.message}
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
          Reset password
        </h1>
        <p className="text-text-secondary text-xs">
          Enter your email and we&apos;ll send you a password recovery link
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
            Sending link...
          </>
        ) : (
          "Send reset link"
        )}
      </Button>

      {/* Back to Login Link */}
      <p className="text-text-secondary pt-2 text-center text-xs">
        Remember your password?{" "}
        <Link
          href="/login"
          className="text-accent-fg font-medium hover:underline"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}
