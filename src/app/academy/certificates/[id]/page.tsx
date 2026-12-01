import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getCachedAcademyConfigSetting } from "@/features/admin/settings-query";
import { getOwnCertificate } from "@/features/academy/queries";
import { CertificateViewClient } from "./certificate-view-client";
import { GraduationCap } from "lucide-react";

export const dynamic = "force-dynamic";

interface CertificatePageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Certificate · Academy · Kanon Light",
  description: "Printable Kanon Light Academy certificate.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function CertificateDetailPage({
  params,
}: CertificatePageProps) {
  const { id } = await params;
  const session = await getCurrentUser();

  if (!session?.user) {
    redirect(`/login?next=/academy/certificates/${encodeURIComponent(id)}`);
  }

  const configRes = await getCachedAcademyConfigSetting();
  if (!configRes.success || !configRes.value.enabled) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-16 sm:px-6">
        <div className="bg-surface border-border mx-auto max-w-md space-y-4 rounded-[var(--radius-card)] border p-10 text-center shadow-xs">
          <div className="bg-surface-2 border-border/80 text-muted mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-text text-xl font-bold">
              Academy isn&apos;t available yet
            </h1>
            <p className="text-text-secondary text-xs leading-relaxed">
              Academy certifications and exams are currently being configured
              and will be available soon.
            </p>
          </div>
          <Link
            href="/academy"
            className="border-border bg-surface-2 text-text hover:bg-surface hover:text-accent-fg inline-flex h-9 items-center justify-center rounded-full border px-4 text-xs font-semibold transition-colors"
          >
            Back to Academy
          </Link>
        </div>
      </div>
    );
  }

  const certificate = await getOwnCertificate(session.profile.id, id);
  if (!certificate) {
    notFound();
  }

  return <CertificateViewClient certificate={certificate} />;
}
