"use client";

import * as React from "react";
import Link from "next/link";
import {
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Send,
  Loader2,
  Award,
  Eye,
  GraduationCap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  submitAcademyAttemptAction,
  type SubmitAcademyAttemptResult,
} from "@/features/academy/actions";
import type {
  AttemptDetailResult,
  TakingScreenData,
  ResultScreenData,
  ExpiredScreenData,
} from "@/features/academy/queries";
import {
  countUnanswered,
  clampQuestionIndex,
  formatRemaining,
  getConfirmSubmitMessage,
  loadAttemptAnswers,
  saveAttemptAnswers,
  clearAttemptAnswers,
  type StorageLike,
} from "@/features/academy/attempt-ui";

interface AttemptClientProps {
  initialData: AttemptDetailResult;
}

function getSafeSessionStorage(): StorageLike | null {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Ignore storage access errors (e.g. restricted contexts)
  }
  return null;
}

export function AttemptClient({ initialData }: AttemptClientProps) {
  const { toast } = useToast();

  const [data, setData] = React.useState<AttemptDetailResult>(initialData);
  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, string>>(
    initialData.status === "in_progress" ? initialData.initialAnswers : {}
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = React.useState(false);

  // Time remaining state (display only)
  const [secondsRemaining, setSecondsRemaining] = React.useState<number>(() => {
    if (initialData.status !== "in_progress") return 0;
    const target = new Date(initialData.expiresAt).getTime();
    return Math.max(0, Math.floor((target - Date.now()) / 1000));
  });

  const isSubmittingRef = React.useRef(false);

  // Restore convenience answers from sessionStorage on mount
  React.useEffect(() => {
    if (initialData.status !== "in_progress") return;
    const restored = loadAttemptAnswers(
      initialData.id,
      getSafeSessionStorage()
    );
    if (Object.keys(restored).length > 0) {
      queueMicrotask(() => {
        setAnswers((prev) => ({ ...prev, ...restored }));
      });
    }
  }, [initialData.id, initialData.status]);

  // Auto-submit handler when timer reaches 0
  const executeSubmit = React.useCallback(
    async (isAutoSubmit = false) => {
      if (isSubmittingRef.current || data.status !== "in_progress") return;
      isSubmittingRef.current = true;
      setIsSubmitting(true);
      setShowConfirmDialog(false);

      try {
        const res: SubmitAcademyAttemptResult =
          await submitAcademyAttemptAction({
            attemptId: data.id,
            answers,
          });

        if (!res.success) {
          if (res.expired) {
            clearAttemptAnswers(data.id, getSafeSessionStorage());
            setData({
              status: "expired",
              id: data.id,
              examSlug: data.examSlug,
              examTier: data.examTier,
              versionTitle: data.versionTitle,
              expiresAt: data.expiresAt,
            });
            toast({
              title: "Time is up! Attempt marked expired.",
              type: "danger",
            });
            return;
          }
          toast({
            title: res.error || "Submission failed.",
            type: "danger",
          });
          setIsSubmitting(false);
          isSubmittingRef.current = false;
          return;
        }

        // Successfully submitted, transition to result screen
        const resultScreen: ResultScreenData = {
          status: "submitted",
          id: data.id,
          examSlug: data.examSlug,
          examTier: data.examTier,
          versionTitle: data.versionTitle,
          passPercent: 0, // will be updated from review or state
          scoreCorrect: res.scoreCorrect ?? 0,
          scoreTotal: res.scoreTotal ?? 0,
          scorePercent: res.scorePercent ?? 0,
          passed: res.passed ?? false,
          submittedAt: new Date(),
          expiresAt: data.expiresAt,
          certification: res.certificationId
            ? {
                id: res.certificationId,
                issuedAt: new Date(),
                validUntil: null,
              }
            : null,
          review: res.review
            ? res.review.map((r, i) => {
                const question = (data as TakingScreenData).questions.find(
                  (q) => q.id === r.questionId
                );
                return {
                  id: r.questionId,
                  position: i + 1,
                  prompt: question?.prompt || "",
                  options: question?.options || [],
                  selectedOptionId: r.selectedOptionId,
                  correctOptionId: r.correctOptionId,
                  isCorrect: r.isCorrect,
                  explanation: r.explanation,
                };
              })
            : null,
        };

        clearAttemptAnswers(data.id, getSafeSessionStorage());
        setData(resultScreen);
        if (isAutoSubmit) {
          toast({
            title: "Time reached zero. Exam submitted automatically.",
            type: "info",
          });
        } else {
          toast({
            title: res.passed
              ? "Exam passed! Congratulations!"
              : "Exam completed.",
            type: res.passed ? "success" : "info",
          });
        }
      } catch {
        toast({
          title: "Unexpected error submitting attempt.",
          type: "danger",
        });
        setIsSubmitting(false);
        isSubmittingRef.current = false;
      }
    },
    [data, answers, toast]
  );

  // Countdown timer effect
  React.useEffect(() => {
    if (data.status !== "in_progress") return;

    const timer = setInterval(() => {
      const target = new Date(data.expiresAt).getTime();
      const remaining = Math.max(0, Math.floor((target - Date.now()) / 1000));
      setSecondsRemaining(remaining);

      if (remaining <= 0) {
        clearInterval(timer);
        executeSubmit(true);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [data, executeSubmit]);

  // Option selection
  const handleSelectOption = (questionId: string, optionId: string) => {
    if (data.status !== "in_progress") return;
    setAnswers((prev) => {
      const next = {
        ...prev,
        [questionId]: optionId,
      };
      saveAttemptAnswers(data.id, next, getSafeSessionStorage());
      return next;
    });
  };

  // Render Expired Screen
  if (data.status === "expired") {
    return <ExpiredView data={data} />;
  }

  // Render Result Screen
  if (data.status === "submitted") {
    return <ResultView data={data} />;
  }

  // Render Taking Screen (in_progress)
  const { questions } = data;
  const totalCount = questions.length;
  const safeIdx = clampQuestionIndex(currentIdx, totalCount);
  const currentQ = questions[safeIdx];
  const unansweredCount = countUnanswered(questions, answers);
  const answeredCount = totalCount - unansweredCount;
  const isTimerCritical = secondsRemaining <= 60;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      {/* Top Bar: Progress and Countdown Display */}
      <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border p-4 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs">
        <div className="space-y-0.5">
          <span className="text-text-secondary text-xs font-semibold">
            {data.versionTitle}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-text font-display text-sm font-bold">
              Question {currentIdx + 1} of {totalCount}
            </span>
            <span className="text-muted text-xs">
              ({answeredCount} of {totalCount} answered)
            </span>
          </div>
        </div>

        {/* Display-only countdown */}
        <div
          className={`flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-sm font-bold transition-colors ${
            isTimerCritical
              ? "animate-pulse border-red-500/50 bg-red-500/10 text-red-500"
              : "border-border bg-surface-2 text-text"
          }`}
        >
          <Clock className="h-4 w-4" />
          <span>{formatRemaining(secondsRemaining)}</span>
        </div>
      </div>

      {/* Question Stepper Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {questions.map((q, idx) => {
          const isAnswered = Boolean(answers[q.id]);
          const isCurrent = idx === currentIdx;
          return (
            <button
              key={q.id}
              onClick={() => setCurrentIdx(idx)}
              className={`flex h-8 min-w-[32px] items-center justify-center rounded-lg px-2 text-xs font-bold transition-colors ${
                isCurrent
                  ? "bg-primary text-primary-foreground"
                  : isAnswered
                    ? "bg-surface-2 text-text border-border/80 border"
                    : "bg-surface-2/40 text-muted hover:text-text border-border/40 border"
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Current Question Card */}
      <div className="glass space-y-6 rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs sm:p-8">
        {/* Prompt */}
        <div className="space-y-2">
          <span className="text-muted text-xs font-semibold tracking-wider uppercase">
            Question {currentIdx + 1}
          </span>
          <p className="font-display text-text text-lg leading-relaxed font-bold sm:text-xl">
            {currentQ.prompt}
          </p>
        </div>

        {/* Options List */}
        <div className="space-y-3">
          {currentQ.options.map((option) => {
            const isSelected = answers[currentQ.id] === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => handleSelectOption(currentQ.id, option.id)}
                className={`focus-visible:ring-ring flex w-full items-center justify-between rounded-xl border p-4 text-left transition-all focus:outline-none focus-visible:ring-2 ${
                  isSelected
                    ? "border-primary bg-primary/10 text-text font-semibold shadow-xs"
                    : "border-border/80 bg-surface-2 hover:bg-surface text-text hover:border-border"
                }`}
              >
                <span className="text-sm leading-snug">{option.text}</span>
                <div
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border/80 bg-surface"
                  }`}
                >
                  {isSelected && (
                    <div className="h-2 w-2 rounded-full bg-current" />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Navigation & Submit Footer */}
        <div className="border-border/60 flex items-center justify-between border-t pt-5">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setCurrentIdx((i) => clampQuestionIndex(i - 1, totalCount))
            }
            disabled={safeIdx === 0}
            className="gap-1.5"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>

          <div className="flex items-center gap-2">
            {safeIdx < totalCount - 1 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setCurrentIdx((i) => clampQuestionIndex(i + 1, totalCount))
                }
                className="gap-1.5"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            ) : null}

            <Button
              size="sm"
              onClick={() => setShowConfirmDialog(true)}
              disabled={isSubmitting}
              className="bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Submit Exam
            </Button>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-text text-xl font-bold">
              Confirm Submission
            </DialogTitle>
            <DialogDescription className="text-text-secondary text-sm">
              You have answered <strong>{answeredCount}</strong> of{" "}
              <strong>{totalCount}</strong> questions.
              {unansweredCount > 0 ? (
                <span className="mt-2 block font-medium text-amber-500">
                  {getConfirmSubmitMessage(unansweredCount)}
                </span>
              ) : (
                <span className="mt-2 block font-medium text-emerald-500">
                  {getConfirmSubmitMessage(unansweredCount)}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 flex items-center justify-end gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowConfirmDialog(false)}
            >
              Review Answers
            </Button>
            <Button
              size="sm"
              onClick={() => executeSubmit(false)}
              disabled={isSubmitting}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Yes, Submit Now"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ResultView({ data }: { data: ResultScreenData }) {
  const isPassed = Boolean(data.passed);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      {/* Result Summary Banner */}
      <div
        className={`rounded-[var(--radius-card)] border p-6 text-center shadow-xs sm:p-8 ${
          isPassed
            ? "border-emerald-500/40 bg-emerald-500/10"
            : "border-red-500/40 bg-red-500/10"
        }`}
      >
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border">
          {isPassed ? (
            <CheckCircle2 className="h-8 w-8 text-emerald-500" />
          ) : (
            <XCircle className="h-8 w-8 text-red-500" />
          )}
        </div>

        <h1 className="font-display text-text text-2xl font-bold sm:text-3xl">
          {isPassed ? "Exam Passed!" : "Exam Not Passed"}
        </h1>

        <p className="text-text-secondary mt-1 text-sm">
          {isPassed
            ? "Congratulations! You met the passing criteria for this certification."
            : "You did not achieve the required passing score on this attempt."}
        </p>

        {/* Score metrics */}
        <div className="border-border/40 mt-6 flex flex-wrap items-center justify-center gap-6 border-t pt-6">
          <div className="text-center">
            <span className="text-text-secondary text-xs font-semibold tracking-wider uppercase">
              Your Score
            </span>
            <p className="font-display text-text text-2xl font-bold">
              {data.scorePercent}%
            </p>
          </div>
          <div className="text-center">
            <span className="text-text-secondary text-xs font-semibold tracking-wider uppercase">
              Correct Answers
            </span>
            <p className="font-display text-text text-2xl font-bold">
              {data.scoreCorrect} / {data.scoreTotal}
            </p>
          </div>
          <div className="text-center">
            <span className="text-text-secondary text-xs font-semibold tracking-wider uppercase">
              Required Score
            </span>
            <p className="font-display text-text text-2xl font-bold">
              {data.passPercent ? `${data.passPercent}%` : "Passed"}
            </p>
          </div>
        </div>

        {/* Certification badge if passed */}
        {data.certification && (
          <div className="bg-surface border-border/80 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-left">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <p className="text-text text-sm font-bold">
                  Certification Credential Issued
                </p>
                <p className="text-text-secondary text-xs">
                  {data.certification.validUntil
                    ? `Valid until ${new Date(data.certification.validUntil).toLocaleDateString()}`
                    : "Permanent credential (no expiration date)"}
                </p>
              </div>
            </div>

            <Link
              href={`/academy/certificates/${data.certification.id}`}
              className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring inline-flex h-9 shrink-0 items-center justify-center rounded-full px-4 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2"
            >
              View certificate
            </Link>
          </div>
        )}
      </div>

      {/* Review Section (if reveal policy allowed) */}
      {data.review ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Eye className="text-accent-fg h-4 w-4" />
            <h2 className="font-display text-text text-lg font-bold">
              Question Review
            </h2>
          </div>

          <div className="space-y-4">
            {data.review.map((item, idx) => (
              <div
                key={item.id}
                className={`bg-surface space-y-4 rounded-[var(--radius-card)] border p-5 shadow-xs ${
                  item.isCorrect ? "border-emerald-500/30" : "border-red-500/30"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <span className="text-muted text-xs font-semibold uppercase">
                      Question {idx + 1}
                    </span>
                    <p className="text-text text-sm leading-snug font-bold">
                      {item.prompt}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      item.isCorrect
                        ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                        : "border border-red-500/30 bg-red-500/10 text-red-500"
                    }`}
                  >
                    {item.isCorrect ? "Correct" : "Incorrect"}
                  </span>
                </div>

                <div className="space-y-2">
                  {item.options.map((opt) => {
                    const isSelected = item.selectedOptionId === opt.id;
                    const isCorrectAnswer = item.correctOptionId === opt.id;

                    let optionStyle = "border-border/60 bg-surface-2 text-text";
                    if (isCorrectAnswer) {
                      optionStyle =
                        "border-emerald-500/60 bg-emerald-500/10 text-emerald-400 font-semibold";
                    } else if (isSelected && !item.isCorrect) {
                      optionStyle =
                        "border-red-500/60 bg-red-500/10 text-red-400 font-semibold";
                    }

                    return (
                      <div
                        key={opt.id}
                        className={`flex items-center justify-between rounded-xl border p-3 text-xs ${optionStyle}`}
                      >
                        <span>{opt.text}</span>
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                          {isSelected && <span>(Your answer)</span>}
                          {isCorrectAnswer && <span>✓ Correct</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {item.explanation && (
                  <div className="bg-surface-2/60 border-border/60 text-text-secondary rounded-xl border p-3 text-xs leading-relaxed">
                    <strong className="text-text mb-0.5 block">
                      Explanation:
                    </strong>
                    {item.explanation}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Return Action */}
      <div className="flex justify-center pt-2">
        <Link
          href="/academy"
          className="border-border bg-surface hover:bg-surface-2 text-text hover:text-accent-fg inline-flex h-10 items-center justify-center gap-2 rounded-full border px-6 text-sm font-semibold transition-colors"
        >
          <GraduationCap className="h-4 w-4" />
          Back to Academy Catalog
        </Link>
      </div>
    </div>
  );
}

function ExpiredView({ data }: { data: ExpiredScreenData }) {
  return (
    <div className="mx-auto w-full max-w-md space-y-6 px-4 py-16 text-center">
      <div className="glass space-y-4 rounded-[var(--radius-card)] border p-8 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/10 text-red-500">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h1 className="font-display text-text text-xl font-bold">
            Time Has Expired
          </h1>
          <p className="text-text-secondary text-xs leading-relaxed">
            The allotted time for this {data.examTier} tier attempt on &ldquo;
            {data.versionTitle}&rdquo; has expired.
          </p>
        </div>
        <div className="pt-2">
          <Link
            href="/academy"
            className="border-border bg-surface-2 text-text hover:bg-surface hover:text-accent-fg inline-flex h-9 items-center justify-center rounded-full border px-4 text-xs font-semibold transition-colors"
          >
            Back to Academy Catalog
          </Link>
        </div>
      </div>
    </div>
  );
}
