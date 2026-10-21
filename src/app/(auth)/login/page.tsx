import { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Log In - Kanon Light",
  description:
    "Log in to your Kanon Light account to manage your anime, manga, and manhwa library.",
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-surface-2 h-64 animate-pulse rounded-[var(--radius-card)]" />
      }
    >
      <LoginForm />
    </Suspense>
  );
}
