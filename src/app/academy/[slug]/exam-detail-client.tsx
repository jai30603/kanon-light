"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  Clock,
  HelpCircle,
  Award,
  ShieldAlert,
  Eye,
  CheckCircle2,
  Play,
  RotateCcw,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { startAcademyAttemptAction } from "@/features/academy/actions";
import type { AcademyExamDetailResult } from "@/features/academy/queries";
import {
  formatCooldown,
  getExamStatusPresentation,
} from "@/features/academy/status";

interface ExamDetailClientProps {
  detail: AcademyExamDetailResult;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} seconds`;
  const minutes = Math.floor(seconds / 60);
  const remainingSecs = seconds % 60;
  return remainingSecs > 0
    ? `${minutes} minutes ${remainingSecs}s`
    : `${minutes} minutes`;
}

export function ExamDetailClient({ detail }: ExamDetailClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [isStarting, setIsStarting] = React.useState(false);
  const { exam, version, userStatus } = detail;
  const presentation = getExamStatusPresentation(userStatus);

  const handleStart = async () => {
    setIsStarting(true);
    try {
      const res = await startAcademyAttemptAction({ examSlug: exam.slug });
      if (!res.success) {
        toast({
          title: res.error || "Failed to start exam.",
          type: "danger",
        });
        setIsStarting(false);
        return;
      }

      router.push(`/academy/attempt/${res.attemptId}`);
    } catch {
      toast({
        title: "Something went wrong. Please try again.",
        type: "danger",
      });
      setIsStarting(false);
    }
  };

  const getRevealPolicyText = (policy: string) => {
    switch (policy) {
      case "always":
        return "Answers and explanations are revealed immediately after submission.";
      case "on_pass":
        return "Answers and explanations are revealed only if you achieve a passing score.";
      case "never":
        return "Answer keys are never revealed for this exam.";
      default:
        return "Standard review policy applies.";
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8 sm:px-6">
      {/* Back link */}
      <div>
        <Link
          href="/academy"
          className="text-text-secondary hover:text-text inline-flex items-center gap-1.5 text-xs font-semibold transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Academy Catalog
        </Link>
      </div>

      {/* Main Card */}
      <div className="glass space-y-6 rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs sm:p-8">
        {/* Header */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="bg-surface-2 text-text-secondary border-border/80 rounded-md border px-2 py-0.5 font-mono text-xs font-bold tracking-wider uppercase">
              {exam.tier} Tier
            </span>
            <span className="text-muted font-mono text-xs">
              Version {version.versionNumber}
            </span>
          </div>
          <h1 className="font-display text-text text-2xl leading-tight font-bold sm:text-3xl">
            {version.title}
          </h1>
          <p className="text-text-secondary text-sm leading-relaxed">
            {version.description}
          </p>
        </div>

        {/* Rules & Parameters Grid */}
        <div className="border-border/60 grid grid-cols-1 gap-4 border-t pt-6 sm:grid-cols-3">
          <div className="bg-surface-2/60 border-border/60 space-y-1 rounded-xl border p-4">
            <div className="text-muted flex items-center gap-1.5 text-xs font-medium">
              <Clock className="h-3.5 w-3.5" />
              <span>Time Limit</span>
            </div>
            <p className="font-display text-text text-base font-bold">
              {formatDuration(version.timeLimitSeconds)}
            </p>
          </div>

          <div className="bg-surface-2/60 border-border/60 space-y-1 rounded-xl border p-4">
            <div className="text-muted flex items-center gap-1.5 text-xs font-medium">
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Question Count</span>
            </div>
            <p className="font-display text-text text-base font-bold">
              {version.questionsServed} Questions
            </p>
          </div>

          <div className="bg-surface-2/60 border-border/60 space-y-1 rounded-xl border p-4">
            <div className="text-muted flex items-center gap-1.5 text-xs font-medium">
              <Award className="h-3.5 w-3.5" />
              <span>Pass Score</span>
            </div>
            <p className="font-display text-text text-base font-bold">
              {version.passPercent}% Required
            </p>
          </div>
        </div>

        {/* Plain English Rules */}
        <div className="border-border/60 space-y-3 border-t pt-6">
          <h2 className="font-display text-text text-sm font-bold tracking-wider uppercase">
            Exam Rules & Conditions
          </h2>
          <ul className="text-text-secondary space-y-2.5 text-xs leading-relaxed">
            <li className="flex items-start gap-2">
              <ShieldAlert className="text-muted mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <strong>Uninterrupted Timer:</strong> Once started, the exam
                countdown runs continuously. Closing or navigating away does not
                pause the timer.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Eye className="text-muted mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <strong>Review Policy:</strong>{" "}
                {getRevealPolicyText(version.revealPolicy)}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Clock className="text-muted mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <strong>Retake Cooldown:</strong> If you do not pass or let the
                timer expire, a{" "}
                <strong>{formatCooldown(version.cooldownSeconds)}</strong>{" "}
                cooldown applies before you can retake this exam.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="text-muted mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <strong>Certification:</strong> Passing awards a verified topic
                certification credential on your Kanon Light profile.
              </span>
            </li>
          </ul>
        </div>

        {/* Action Button Section */}
        <div className="border-border/60 flex flex-col gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {userStatus.type === "in_progress" && (
              <span className="font-mono text-xs font-semibold text-amber-500">
                You currently have an attempt in progress.
              </span>
            )}
            {userStatus.type === "cooldown" && (
              <span className="text-text-secondary font-mono text-xs">
                Retake available in{" "}
                {formatCooldown(userStatus.remainingSeconds)}.
              </span>
            )}
            {userStatus.type === "certified" && (
              <Link
                href={
                  userStatus.certificationId
                    ? `/academy/certificates/${userStatus.certificationId}`
                    : "/academy/certificates"
                }
                className="font-mono text-xs font-semibold text-emerald-500 hover:underline"
              >
                You are currently certified in this exam.
              </Link>
            )}
            {userStatus.type === "expired" && (
              <span className="font-mono text-xs font-semibold text-amber-500">
                Your certification has expired. Retake to renew.
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {userStatus.type === "in_progress" ? (
              <Link
                href={`/academy/attempt/${userStatus.attemptId}`}
                className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring inline-flex h-10 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-all focus:outline-none focus-visible:ring-2"
              >
                <RotateCcw className="h-4 w-4" />
                {presentation.detailCtaLabel}
              </Link>
            ) : userStatus.type === "cooldown" ? (
              <Button disabled className="cursor-not-allowed opacity-60">
                {presentation.detailCtaLabel}
              </Button>
            ) : (
              <Button
                onClick={handleStart}
                disabled={isStarting}
                className="gap-2"
              >
                {isStarting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4 fill-current" />
                )}
                {presentation.detailCtaLabel}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
