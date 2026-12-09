"use client";

import * as React from "react";
import Link from "next/link";
import {
  GraduationCap,
  Clock,
  HelpCircle,
  Award,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Play,
} from "lucide-react";
import type {
  AcademyCatalogResult,
  PublishedExamListItem,
} from "@/features/academy/queries";
import { getExamStatusPresentation } from "@/features/academy/status";

interface AcademyCatalogClientProps {
  catalog: AcademyCatalogResult;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSecs = seconds % 60;
  return remainingSecs > 0 ? `${minutes}m ${remainingSecs}s` : `${minutes}m`;
}

export function AcademyCatalogClient({ catalog }: AcademyCatalogClientProps) {
  const { exams } = catalog;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="em-hero-mesh editorial-grid border-border/80 flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-6 sm:p-8">
        <div className="flex items-center gap-3.5">
          <div className="bg-accent-soft border-accent-fg/30 text-accent-fg flex h-12 w-12 items-center justify-center rounded-2xl border">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <span className="text-accent-fg text-xs font-bold tracking-widest uppercase">
              Kanon Light Academy
            </span>
            <h1 className="font-heading text-text text-3xl font-black tracking-tight">
              Certifications &amp; Exams
            </h1>
            <p className="text-text-secondary text-sm">
              Earn verified knowledge certifications through timed, randomised
              topic exams.
            </p>
          </div>
        </div>

        <Link
          href="/academy/certificates"
          className="border-border bg-surface/80 text-text hover:bg-surface hover:text-accent-fg focus-visible:ring-ring inline-flex h-10 items-center justify-center gap-1.5 rounded-full border px-5 text-xs font-semibold backdrop-blur transition-colors focus:outline-none focus-visible:ring-2"
        >
          <Award className="h-4 w-4" />
          My certificates
        </Link>
      </div>

      {/* Catalog List */}
      {exams.length === 0 ? (
        <div className="glass rounded-[var(--radius-card)] border p-12 text-center shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs">
          <GraduationCap className="text-muted mx-auto h-10 w-10" />
          <h2 className="font-display text-text mt-3 text-lg font-bold">
            No exams currently published
          </h2>
          <p className="text-text-secondary mt-1 text-xs">
            Check back soon for new community topic certifications.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {exams.map((exam) => (
            <ExamCatalogCard key={exam.id} exam={exam} />
          ))}
        </div>
      )}
    </div>
  );
}

function ExamCatalogCard({ exam }: { exam: PublishedExamListItem }) {
  const { version, userStatus } = exam;
  const presentation = getExamStatusPresentation(userStatus);

  return (
    <div className="glass hover:border-border/80 flex flex-col justify-between rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs transition-colors">
      <div className="space-y-3">
        {/* Tier + Title */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="bg-surface-2 text-text-secondary border-border/80 rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider uppercase">
              {exam.tier} Tier
            </span>
            <h2 className="font-display text-text text-lg leading-snug font-bold">
              {version.title}
            </h2>
          </div>
        </div>

        {/* Description */}
        <p className="text-text-secondary line-clamp-3 text-xs leading-relaxed">
          {version.description}
        </p>

        {/* Rules Meta Pill Row */}
        <div className="border-border/60 text-muted flex flex-wrap items-center gap-3 border-t pt-3 text-[11px]">
          <span className="flex items-center gap-1">
            <HelpCircle className="h-3.5 w-3.5" />
            {version.questionsServed} questions
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {formatDuration(version.timeLimitSeconds)}
          </span>
          <span className="flex items-center gap-1">
            <Award className="h-3.5 w-3.5" />
            {version.passPercent}% pass mark
          </span>
          {version.validityDays ? (
            <span>Valid {version.validityDays} days</span>
          ) : (
            <span>No expiry</span>
          )}
        </div>
      </div>

      {/* CTA / Status Area */}
      <div className="border-border/60 mt-4 flex items-center justify-between border-t pt-3">
        {userStatus.type === "in_progress" && (
          <div className="flex w-full items-center justify-between gap-3">
            <span className="font-mono text-xs font-semibold text-amber-500">
              {presentation.statusText}
            </span>
            <Link
              href={`/academy/attempt/${userStatus.attemptId}`}
              className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {presentation.catalogCtaLabel}
            </Link>
          </div>
        )}

        {userStatus.type === "cooldown" && (
          <div className="flex w-full items-center justify-between gap-3">
            <span className="text-text-secondary font-mono text-xs">
              {presentation.statusText}
            </span>
            <button
              disabled
              className="bg-surface-2 text-muted border-border cursor-not-allowed rounded-full border px-4 py-2 text-xs font-semibold opacity-60"
            >
              {presentation.catalogCtaLabel}
            </button>
          </div>
        )}

        {userStatus.type === "certified" && (
          <div className="flex w-full items-center justify-between gap-3">
            <Link
              href={
                userStatus.certificationId
                  ? `/academy/certificates/${userStatus.certificationId}`
                  : "/academy/certificates"
              }
              className="flex items-center gap-1.5 text-xs font-semibold text-emerald-500 hover:underline"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{presentation.statusText}</span>
            </Link>
            <Link
              href={`/academy/${exam.slug}`}
              className="border-border bg-surface-2 text-text hover:bg-surface hover:text-accent-fg inline-flex h-8 items-center justify-center rounded-full border px-3 text-xs font-medium transition-colors"
            >
              {presentation.catalogCtaLabel}
            </Link>
          </div>
        )}

        {userStatus.type === "expired" && (
          <div className="flex w-full items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-500">
              <AlertTriangle className="h-4 w-4" />
              <span>{presentation.statusText}</span>
            </div>
            <Link
              href={`/academy/${exam.slug}`}
              className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring inline-flex h-8 items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {presentation.catalogCtaLabel}
            </Link>
          </div>
        )}

        {userStatus.type === "available" && (
          <div className="flex w-full items-center justify-end">
            <Link
              href={`/academy/${exam.slug}`}
              className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {presentation.catalogCtaLabel}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
