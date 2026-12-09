import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | Kanon Light",
  description: "Community guidelines and terms of service for Kanon Light.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="glass space-y-5 rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)] sm:p-8">
        <div>
          <span className="text-accent-fg text-xs font-bold tracking-widest uppercase">
            Legal
          </span>
          <h1 className="font-heading mt-1 text-3xl font-bold tracking-tight">
            Terms of Service
          </h1>
          <p className="text-muted mt-1 text-xs">Last updated: December 2026</p>
        </div>
        <div className="text-text-secondary space-y-4 text-sm leading-relaxed">
          <p>
            By using Kanon Light, you agree to treat community members with
            respect, mark plot spoilers appropriately in reviews and KanonGram
            posts, and refrain from spam, harassment, or automated scraping.
          </p>
          <p>
            You retain ownership of the reviews, collections, and posts you
            publish, and grant Kanon Light a license to display them within the
            platform. Questions or moderation appeals can be managed via{" "}
            <Link href="/settings" className="text-accent-fg underline">
              Settings
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
