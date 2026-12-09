import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getCachedAcademyConfigSetting } from "@/features/admin/settings-query";
import { getAcademyAttemptDetail } from "@/features/academy/queries";
import { AttemptClient } from "./attempt-client";
import { GraduationCap } from "lucide-react";

export const dynamic = "force-dynamic";

interface AttemptPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Exam Attempt · Academy · Kanon Light",
    description: "Take exam on Kanon Light Academy.",
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function AttemptPage({ params }: AttemptPageProps) {
  const { id } = await params;
  const session = await getCurrentUser();

  if (!session?.user) {
    redirect(`/login?next=/academy/attempt/${encodeURIComponent(id)}`);
  }

  const configRes = await getCachedAcademyConfigSetting();
  if (!configRes.success || !configRes.value.enabled) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-16 sm:px-6">
        <div className="glass mx-auto max-w-md space-y-4 rounded-[var(--radius-card)] border p-10 text-center shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs">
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

  const attemptData = await getAcademyAttemptDetail(id, session.profile.id);
  if (!attemptData) {
    notFound();
  }

  return <AttemptClient initialData={attemptData} />;
}
