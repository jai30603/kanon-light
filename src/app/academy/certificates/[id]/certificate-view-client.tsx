"use client";

import Link from "next/link";
import { Printer, ChevronLeft, Award } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AcademyCertificateItem } from "@/features/academy/queries";

interface CertificateViewClientProps {
  certificate: AcademyCertificateItem;
}

export const CERTIFICATE_DISCLAIMER =
  "Issued by Kanon Light Academy for fan knowledge. Not an academic or professional qualification.";

export function CertificateViewClient({
  certificate,
}: CertificateViewClientProps) {
  const issuedLabel = new Date(certificate.issuedAt).toLocaleDateString(
    "en-US",
    {
      year: "numeric",
      month: "long",
      day: "numeric",
    }
  );

  const validUntilLabel = certificate.validUntil
    ? new Date(certificate.validUntil).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "No expiry";

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6 print:mx-auto print:max-w-none print:p-0">
      {/* Top Action Bar (hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/academy/certificates"
          className="text-text-secondary hover:text-text inline-flex items-center gap-1.5 text-xs font-semibold transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to My Certificates
        </Link>

        <Button
          type="button"
          size="sm"
          onClick={() => window.print()}
          className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
        >
          <Printer className="h-4 w-4" />
          Print / Save as PDF
        </Button>
      </div>

      {/* Printable Certificate Frame */}
      <article className="bg-surface border-border rounded-[var(--radius-card)] border p-8 sm:p-12 print:break-inside-avoid print:rounded-none print:border-2 print:border-black print:bg-white print:p-10 print:text-black">
        <div className="border-border/80 flex flex-col justify-between space-y-8 rounded-xl border p-6 sm:p-10 print:rounded-none print:border print:border-black print:bg-transparent print:p-8">
          {/* Header: Brand + Status */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-current/15 pb-6 print:border-black/30">
            <div className="flex items-center gap-3">
              <div className="border-border/80 bg-surface-2 text-accent-fg flex h-11 w-11 items-center justify-center rounded-xl border print:border-black print:bg-transparent print:text-black">
                <Award className="h-6 w-6" />
              </div>
              <div>
                <p className="font-display text-text text-base font-bold tracking-wide uppercase print:text-black">
                  Kanon Light Academy
                </p>
                <p className="text-text-secondary font-mono text-xs tracking-wider uppercase print:text-black">
                  {certificate.examTier} Tier Certification
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="border-border text-text rounded-full border px-3 py-1 font-mono text-xs font-bold tracking-wider uppercase print:border-black print:bg-transparent print:text-black">
                {certificate.isValid ? "Valid" : "Expired"}
              </span>
              <span className="text-text-secondary font-mono text-xs print:text-black">
                Ref: {certificate.referenceCode}
              </span>
            </div>
          </div>

          {/* Centerpiece: Holder + Exam Title */}
          <div className="space-y-4 py-4 text-center">
            <p className="text-text-secondary text-xs font-semibold tracking-widest uppercase print:text-black">
              This certifies that
            </p>
            <h1 className="font-display text-text text-3xl font-bold tracking-tight sm:text-4xl print:text-black">
              {certificate.holderName}
            </h1>
            <p className="text-text-secondary text-sm print:text-black">
              has successfully completed the examination for
            </p>
            <p className="font-display text-accent-fg text-xl font-bold sm:text-2xl print:text-black">
              {certificate.examTitle}
            </p>
          </div>

          {/* Metadata Row */}
          <div className="grid grid-cols-2 gap-4 border-y border-current/15 py-5 sm:grid-cols-4 print:border-black/30">
            <div>
              <p className="text-muted text-[11px] font-semibold tracking-wider uppercase print:text-black">
                Score
              </p>
              <p className="font-display text-text mt-0.5 font-mono text-base font-bold print:text-black">
                {certificate.scorePercent}%
              </p>
            </div>
            <div>
              <p className="text-muted text-[11px] font-semibold tracking-wider uppercase print:text-black">
                Issued Date
              </p>
              <p className="text-text mt-0.5 text-sm font-semibold print:text-black">
                {issuedLabel}
              </p>
            </div>
            <div>
              <p className="text-muted text-[11px] font-semibold tracking-wider uppercase print:text-black">
                Valid Until
              </p>
              <p className="text-text mt-0.5 text-sm font-semibold print:text-black">
                {validUntilLabel}
              </p>
            </div>
            <div>
              <p className="text-muted text-[11px] font-semibold tracking-wider uppercase print:text-black">
                Reference
              </p>
              <p className="text-text mt-0.5 font-mono text-sm font-bold print:text-black">
                {certificate.referenceCode}
              </p>
            </div>
          </div>

          {/* Honest Disclaimer Footer */}
          <p className="text-text-secondary text-center text-xs leading-relaxed print:text-black">
            {CERTIFICATE_DISCLAIMER}
          </p>
        </div>
      </article>
    </div>
  );
}
