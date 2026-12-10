import type { Metadata } from "next";
import { requireAdminPage } from "@/features/admin/require-admin-page";
import { getAppSetting } from "@/features/admin/settings-query";
import { getPlatformFeatures } from "@/features/platform/config";
import { listAppeals, listAuditLog } from "@/features/safety/queries";
import { formatRelativeTime } from "@/lib/utils";
import { WordFilterEditor } from "./word-filter-editor";
import { AppealsClient } from "./appeals-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Safety — Kanon Light Admin",
};

function auditDetails(details: Record<string, unknown>): string {
  const parts = Object.entries(details)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(
      ([k, v]) =>
        `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`
    );
  return parts.join(" · ").slice(0, 160);
}

export default async function AdminSafetyPage() {
  await requireAdminPage();
  const [features, filter, appeals, audit] = await Promise.all([
    getPlatformFeatures(),
    getAppSetting<{ words: string[] }>("word_filter", { words: [] }),
    listAppeals("pending", 50),
    listAuditLog(100),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-text text-xl font-bold sm:text-2xl">
          Safety
        </h1>
        <p className="text-muted text-xs sm:text-sm">
          Appeals, the word filter and a record of every moderation action.
        </p>
      </div>

      <section
        aria-labelledby="appeals-heading"
        className="border-border bg-surface space-y-4 rounded-[var(--radius-card)] border p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="appeals-heading" className="font-heading text-text font-bold">
            Suspension appeals
          </h2>
          {!features.appeals && (
            <span className="border-border text-muted rounded-full border px-2.5 py-0.5 text-xs">
              Appeals switch is off: members can&apos;t send new ones
            </span>
          )}
        </div>
        <AppealsClient initial={appeals} />
      </section>

      <section
        aria-labelledby="filter-heading"
        className="border-border bg-surface space-y-4 rounded-[var(--radius-card)] border p-5"
      >
        <h2 id="filter-heading" className="font-heading text-text font-bold">
          Word filter
        </h2>
        <WordFilterEditor
          initialWords={filter.value?.words ?? []}
          enabled={features.wordFilter}
        />
      </section>

      <section
        aria-labelledby="audit-heading"
        className="border-border bg-surface space-y-4 rounded-[var(--radius-card)] border p-5"
      >
        <h2 id="audit-heading" className="font-heading text-text font-bold">
          Audit log
        </h2>
        {audit.length === 0 ? (
          <p className="text-muted text-sm">No moderation actions yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-muted text-left text-xs">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    When
                  </th>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Admin
                  </th>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Action
                  </th>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Target
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {audit.map((row) => (
                  <tr key={row.id}>
                    <td className="text-muted py-2 pr-3 text-xs whitespace-nowrap">
                      {formatRelativeTime(row.createdAt)}
                    </td>
                    <td className="text-text py-2 pr-3">
                      {row.adminUsername
                        ? `@${row.adminUsername}`
                        : "Deleted admin"}
                    </td>
                    <td className="text-text py-2 pr-3 font-mono text-xs">
                      {row.action}
                    </td>
                    <td className="text-text-secondary py-2 pr-3 font-mono text-xs">
                      {row.targetType}:{row.targetId.slice(0, 12)}
                    </td>
                    <td className="text-muted py-2 text-xs">
                      {auditDetails(row.details)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
