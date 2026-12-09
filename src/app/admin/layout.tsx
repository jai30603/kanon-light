import { getCurrentUser } from "@/lib/auth/get-user";
import { isAdmin } from "@/features/admin/auth";
import { redirect } from "next/navigation";
import { AdminNav } from "./admin-nav";
import { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Dashboard — Kanon Light",
  description: "Administrative moderation console for Kanon Light.",
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentUser();
  if (!session?.user) {
    redirect("/");
  }

  const callerIsAdmin = await isAdmin(session.user.id);
  if (!callerIsAdmin) {
    redirect("/");
  }

  return (
    <div className="animate-fade-up min-h-[calc(100vh-4rem)]">
      <AdminNav />
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </div>
    </div>
  );
}
