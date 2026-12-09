import { requireAdminPage } from "@/features/admin/require-admin-page";
import { listPendingNewsAction } from "@/features/admin/news";
import { AdminNewsClient } from "./news-client";
import { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "News Review Queue — Kanon Light Admin",
  description: "Moderate user-submitted community news dispatches.",
};

export default async function AdminNewsPage() {
  await requireAdminPage();
  const res = await listPendingNewsAction();
  const items = res.data || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-text text-xl font-bold sm:text-2xl">
          News Review Queue
        </h1>
        <p className="text-muted text-xs sm:text-sm">
          Moderate community news submissions before they appear on the public
          feed.
        </p>
      </div>

      <AdminNewsClient initialNews={items} />
    </div>
  );
}
