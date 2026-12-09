import { requireAdminPage } from "@/features/admin/require-admin-page";
import { ContentModerationClient } from "./content-client";
import { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Content Moderation — Kanon Light Admin",
  description:
    "Direct content deletion tool for reviews, posts, collections, and messages.",
};

export default async function AdminContentPage() {
  await requireAdminPage();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-text text-xl font-bold sm:text-2xl">
          Content Moderation
        </h1>
        <p className="text-muted text-xs sm:text-sm">
          Remove reported or policy-violating content using administrative
          deletion overrides.
        </p>
      </div>

      <ContentModerationClient />
    </div>
  );
}
