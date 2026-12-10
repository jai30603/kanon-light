import { requireAdminPage } from "@/features/admin/require-admin-page";
import { listUsersAction } from "@/features/admin/users";
import { UsersClient } from "./users-client";
import { getPlatformFeatures } from "@/features/platform/config";
import { getAllTrustedCriticIds } from "@/features/platform/extras";
import { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "User Management — Kanon Light Admin",
  description: "Manage users, inspect roles, and handle account suspensions.",
};

export default async function AdminUsersPage() {
  const session = await requireAdminPage();
  const res = await listUsersAction({ limit: 50 });
  const users = res.data?.users || [];
  const total = res.data?.total || 0;
  const features = await getPlatformFeatures();
  const trustedCriticIds = features.trustedCritics
    ? await getAllTrustedCriticIds()
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-text text-xl font-bold sm:text-2xl">
          User Management
        </h1>
        <p className="text-muted text-xs sm:text-sm">
          Inspect user accounts, verify roles, and apply or lift suspensions.
        </p>
      </div>

      <UsersClient
        initialUsers={users}
        initialTotal={total}
        currentAdminId={session.user.id}
        trustedCriticIds={trustedCriticIds}
      />
    </div>
  );
}
