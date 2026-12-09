import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Kanon Light",
  description: "How Kanon Light handles your account, library, and privacy.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="glass space-y-5 rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)] sm:p-8">
        <div>
          <span className="text-accent-fg text-xs font-bold tracking-widest uppercase">
            Legal
          </span>
          <h1 className="font-heading mt-1 text-3xl font-bold tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-muted mt-1 text-xs">Last updated: December 2026</p>
        </div>
        <div className="text-text-secondary space-y-4 text-sm leading-relaxed">
          <p>
            Kanon Light stores your account profile, library tracking, verdicts,
            reviews, collections, and social interactions solely to operate the
            platform and compute your Taste Circle compatibility.
          </p>
          <p>
            You can switch your profile to private, block users, or permanently
            delete your account and associated data at any time from{" "}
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
