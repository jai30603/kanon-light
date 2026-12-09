import { requireAdminPage } from "@/features/admin/require-admin-page";
import { listCatalogTitlesAction } from "@/features/admin/catalog";
import { CatalogClient } from "./catalog-client";
import { PublishAllCard } from "./publish-all-card";
import { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Catalog Management — Kanon Light Admin",
  description:
    "Control title publishing status and edit metadata with importer edit locking.",
};

export default async function AdminCatalogPage() {
  await requireAdminPage();
  const res = await listCatalogTitlesAction({ limit: 50 });
  const titles = res.data?.titles || [];
  const total = res.data?.total || 0;
  const activeSource = (process.env.IMPORT_SOURCE || "tenrai")
    .toLowerCase()
    .trim();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-text text-xl font-bold sm:text-2xl">
          Catalog Management
        </h1>
        <p className="text-muted text-xs sm:text-sm">
          Activate titles for public release and edit metadata with automatic
          import-protection locks.
        </p>
      </div>

      <PublishAllCard />

      <CatalogClient
        initialTitles={titles}
        initialTotal={total}
        activeSource={activeSource}
      />
    </div>
  );
}
