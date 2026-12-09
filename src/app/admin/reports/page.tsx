import { requireAdminPage } from "@/features/admin/require-admin-page";
import { listReportsAction } from "@/features/admin/reports";
import { ReportsClient } from "./reports-client";
import { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reports Queue — Kanon Light Admin",
  description:
    "Review and resolve user-submitted reports on content and accounts.",
};

export default async function AdminReportsPage() {
  await requireAdminPage();
  const res = await listReportsAction({ status: "pending", limit: 50 });
  const reports = res.data?.reports || [];
  const total = res.data?.total || 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-text text-xl font-bold sm:text-2xl">
          Reports Queue
        </h1>
        <p className="text-muted text-xs sm:text-sm">
          Review community reports, take moderation action, and resolve or
          dismiss items.
        </p>
      </div>

      <ReportsClient initialReports={reports} initialTotal={total} />
    </div>
  );
}
