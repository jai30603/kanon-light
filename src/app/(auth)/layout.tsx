import * as React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100vh-8rem)] w-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <Link
            href="/"
            className="group focus-visible:ring-primary flex items-center gap-2.5 rounded-[var(--radius-button)] p-1 transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2"
          >
            <div className="bg-primary text-background flex h-9 w-9 items-center justify-center rounded-[var(--radius-button)] shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="font-heading text-text text-xl font-bold tracking-tight">
              Kanon<span className="text-primary font-normal">Light</span>
            </span>
          </Link>
        </div>

        {/* Card Container */}
        <div className="border-border bg-surface rounded-[var(--radius-panel)] border p-6 shadow-sm sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
