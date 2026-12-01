import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getCachedAcademyConfigSetting } from "@/features/admin/settings-query";
import { getOwnCertificates } from "@/features/academy/queries";
import {
  GraduationCap,
  Award,
  ChevronLeft,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Certificates · Academy · Kanon Light",
  description: "View and print your earned Kanon Light Academy certificates.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function CertificatesPage() {
  const session = await getCurrentUser();

  if (!session?.user) {
    redirect("/login?next=/academy/certificates");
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

  const certificates = await getOwnCertificates(session.profile.id);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-4 py-8 sm:px-6">
      <div>
        <Link
          href="/academy"
          className="text-text-secondary hover:text-text inline-flex items-center gap-1.5 text-xs font-semibold transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Academy Catalog
        </Link>
      </div>

      <div className="flex items-center gap-3">
        <div className="bg-surface-2 border-border/80 text-accent-fg flex h-10 w-10 items-center justify-center rounded-xl border">
          <Award className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-text text-2xl font-bold tracking-tight">
            My Certificates
          </h1>
          <p className="text-text-secondary text-sm">
            Your earned Kanon Light Academy credentials.
          </p>
        </div>
      </div>

      {certificates.length === 0 ? (
        <div className="bg-surface border-border rounded-[var(--radius-card)] border p-12 text-center">
          <Award className="text-muted mx-auto h-10 w-10" />
          <h2 className="font-display text-text mt-3 text-lg font-bold">
            No certificates earned yet
          </h2>
          <p className="text-text-secondary mt-1 text-xs">
            Pass an Academy exam to earn your first certificate.
          </p>
          <Link
            href="/academy"
            className="bg-primary text-primary-foreground hover:bg-primary/90 mt-5 inline-flex h-9 items-center justify-center rounded-full px-4 text-xs font-semibold transition-colors"
          >
            Browse Exams
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {certificates.map((cert) => (
            <div
              key={cert.id}
              className="bg-surface border-border flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="bg-surface-2 text-text-secondary border-border/80 rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider uppercase">
                    {cert.examTier} Tier
                  </span>
                  {cert.isValid ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500">
                      <CheckCircle2 className="h-3 w-3" />
                      Valid
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-500">
                      <AlertTriangle className="h-3 w-3" />
                      Expired
                    </span>
                  )}
                  <span className="text-muted font-mono text-[11px]">
                    Ref: {cert.referenceCode}
                  </span>
                </div>

                <h2 className="font-display text-text text-lg font-bold">
                  {cert.examTitle}
                </h2>

                <div className="text-text-secondary flex flex-wrap items-center gap-3 text-xs">
                  <span>
                    Issued{" "}
                    {new Date(cert.issuedAt).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                  <span>•</span>
                  <span>
                    {cert.validUntil
                      ? `Valid until ${new Date(
                          cert.validUntil
                        ).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}`
                      : "No expiry"}
                  </span>
                </div>
              </div>

              <Link
                href={`/academy/certificates/${cert.id}`}
                className="border-border bg-surface-2 text-text hover:bg-surface hover:text-accent-fg focus-visible:ring-ring inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2"
              >
                View Certificate
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
