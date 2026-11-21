"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  validateExamJsonAction,
  saveExamDraftAction,
  publishExamVersionAction,
  type DryRunResult,
} from "@/features/academy/actions";
import type {
  AdminExamListItem,
  AdminExamVersionListItem,
} from "@/features/academy/queries";
import type {
  ValidationError,
  ValidationSummary,
} from "@/features/academy/import-schema";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  FileCode,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  Rocket,
  Loader2,
  PlusCircle,
  HelpCircle,
} from "lucide-react";

export const KANON_SAMPLE_EXAM_JSON = JSON.stringify(
  {
    schemaVersion: 1,
    exam: {
      slug: "kanon-verdict-foundations",
      tier: "bronze",
    },
    version: {
      title: "Kanon Light Verdict Foundations",
      description:
        "Master the four core verdict tiers (Skip, Decent, Recommended, Masterpiece) and honest evaluation principles of Kanon Light.",
      timeLimitSeconds: 600,
      passPercent: 70,
      questionsServed: 3,
      revealPolicy: "on_pass",
      cooldownSeconds: 3600,
      validityDays: null,
    },
    questions: [
      {
        prompt:
          "Which verdict tier on Kanon Light represents the pinnacle honor, reserved strictly for genre-defining works?",
        options: [
          { id: "opt_skip", text: "Skip" },
          { id: "opt_decent", text: "Decent" },
          { id: "opt_rec", text: "Recommended" },
          { id: "opt_masterpiece", text: "Masterpiece" },
        ],
        correctOptionId: "opt_masterpiece",
        explanation:
          "Masterpiece (Tier 4, purple) is the highest verdict tier, reserved exclusively for extraordinary titles.",
      },
      {
        prompt:
          "What are the four fixed verdict tiers used throughout Kanon Light to rate titles?",
        options: [
          { id: "opt_1", text: "Poor, Average, Good, Great" },
          { id: "opt_2", text: "Skip, Decent, Recommended, Masterpiece" },
          { id: "opt_3", text: "Bronze, Silver, Gold, Platinum" },
          { id: "opt_4", text: "Dislike, Neutral, Like, Favorite" },
        ],
        correctOptionId: "opt_2",
        explanation:
          "Kanon Light uses four immutable tiers: Skip, Decent, Recommended, and Masterpiece.",
      },
      {
        prompt:
          "Which verdict tier should you select for a title that you feel is unrewarding and not worth viewer time?",
        options: [
          { id: "opt_decent", text: "Decent" },
          { id: "opt_skip", text: "Skip" },
          { id: "opt_dropped", text: "Dropped" },
          { id: "opt_hold", text: "On Hold" },
        ],
        correctOptionId: "opt_skip",
        explanation:
          "The Skip verdict tier clearly communicates that a title is not worth recommending or watching.",
      },
    ],
  },
  null,
  2
);

export interface AcademyClientProps {
  initialExams: AdminExamListItem[];
  initialJsonInput?: string;
  initialErrors?: ValidationError[];
  initialWarnings?: ValidationError[];
  initialDryRun?: DryRunResult | null;
  initialShowConfirmCheckbox?: boolean;
}

export function AcademyClient({
  initialExams,
  initialJsonInput = "",
  initialErrors = [],
  initialWarnings = [],
  initialDryRun = null,
  initialShowConfirmCheckbox = false,
}: AcademyClientProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [jsonInput, setJsonInput] = React.useState(initialJsonInput);
  const [isValidating, setIsValidating] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [publishingId, setPublishingId] = React.useState<string | null>(null);

  const [errors, setErrors] = React.useState<ValidationError[]>(initialErrors);
  const [warnings, setWarnings] =
    React.useState<ValidationError[]>(initialWarnings);
  const [dryRun, setDryRun] = React.useState<DryRunResult | null>(
    initialDryRun
  );
  const [summary, setSummary] = React.useState<ValidationSummary | null>(null);

  const [showConfirmCheckbox, setShowConfirmCheckbox] = React.useState(
    initialShowConfirmCheckbox
  );
  const [confirmReplaceDraft, setConfirmReplaceDraft] = React.useState(false);

  // Preview Dialog State
  const [previewVersion, setPreviewVersion] =
    React.useState<AdminExamVersionListItem | null>(null);

  const handleInsertSample = () => {
    setJsonInput(KANON_SAMPLE_EXAM_JSON);
    setErrors([]);
    setWarnings([]);
    setDryRun(null);
    setSummary(null);
    setShowConfirmCheckbox(false);
    setConfirmReplaceDraft(false);
    toast({
      title: "Sample Exam Inserted",
      description:
        "Original 3-question Kanon Light Foundations exam loaded into editor.",
      type: "info",
    });
  };

  const handleValidate = async () => {
    if (!jsonInput.trim()) {
      setErrors([
        { path: "json", message: "Please provide JSON payload to validate." },
      ]);
      return;
    }

    setIsValidating(true);
    setErrors([]);
    setWarnings([]);
    setDryRun(null);
    setSummary(null);

    try {
      const res = await validateExamJsonAction(jsonInput);
      if (res.success && res.dryRun) {
        setDryRun(res.dryRun);
        setSummary(res.summary || null);
        setWarnings(res.warnings || []);
        setShowConfirmCheckbox(Boolean(res.dryRun.requiresConfirmation));
        toast({
          title: "Dry Run Succeeded",
          description: res.dryRun.message,
          type: "success",
        });
      } else {
        setErrors(
          res.errors && res.errors.length > 0
            ? res.errors
            : [{ path: "action", message: res.error || "Validation failed." }]
        );
        setWarnings(res.warnings || []);
        toast({
          title: "Validation Failed",
          description: res.error || "Please fix validation errors.",
          type: "danger",
        });
      }
    } catch {
      toast({
        title: "Validation Error",
        description: "Network or server failure during dry run.",
        type: "danger",
      });
    } finally {
      setIsValidating(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!jsonInput.trim()) {
      setErrors([
        { path: "json", message: "Please provide JSON payload to save." },
      ]);
      return;
    }

    setIsSaving(true);
    setErrors([]);
    setWarnings([]);

    try {
      const res = await saveExamDraftAction({
        rawJson: jsonInput,
        confirmReplaceDraft,
      });

      if (res.success) {
        toast({
          title: "Draft Saved Successfully",
          description: `Exam draft version ${res.versionNumber} saved to database.`,
          type: "success",
        });
        setShowConfirmCheckbox(false);
        setConfirmReplaceDraft(false);
        setDryRun(null);
        setSummary(null);
        router.refresh();
      } else {
        if (res.requiresConfirmation) {
          setShowConfirmCheckbox(true);
        }
        setErrors(
          res.errors && res.errors.length > 0
            ? res.errors
            : [
                {
                  path: "action",
                  message: res.error || "Failed to save draft.",
                },
              ]
        );
        setWarnings(res.warnings || []);
        toast({
          title: "Save Failed",
          description: res.error || "Please correct errors and retry.",
          type: "danger",
        });
      }
    } catch {
      toast({
        title: "Save Error",
        description: "Network or server failure during save.",
        type: "danger",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublish = async (versionId: string, versionNumber: number) => {
    setPublishingId(versionId);
    try {
      const res = await publishExamVersionAction({ versionId });
      if (res.success) {
        toast({
          title: "Version Published",
          description: `Version ${versionNumber} is now published and immutable.`,
          type: "success",
        });
        if (previewVersion?.id === versionId) {
          setPreviewVersion(null);
        }
        router.refresh();
      } else {
        toast({
          title: "Publish Failed",
          description: res.error || "Could not publish version.",
          type: "danger",
        });
      }
    } catch {
      toast({
        title: "Publish Error",
        description: "Network error during publish.",
        type: "danger",
      });
    } finally {
      setPublishingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* 1. JSON Import Console Card */}
      <div className="border-border bg-surface-2 space-y-4 rounded-[var(--radius-card)] p-4 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <FileCode className="text-accent-fg h-5 w-5" />
            <h2 className="font-heading text-text text-base font-bold sm:text-lg">
              JSON Import Editor
            </h2>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleInsertSample}
            className="rounded-full text-xs font-semibold"
          >
            <PlusCircle className="mr-1.5 h-3.5 w-3.5" />
            Insert sample
          </Button>
        </div>

        <p className="text-muted text-xs sm:text-sm">
          Paste schemaVersion 1 exam definitions. Plain text only, no links or
          copyrighted content.
        </p>

        {/* Textarea */}
        <div className="relative">
          <textarea
            aria-label="Exam JSON definition"
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            placeholder='{ "schemaVersion": 1, "exam": { "slug": "bronze-foundations", "tier": "bronze" }, ... }'
            rows={12}
            className="border-border bg-surface text-text focus-visible:ring-ring w-full rounded-xl border p-3 font-mono text-base transition-colors focus-visible:ring-2 focus-visible:outline-none sm:text-xs"
          />
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleValidate}
              disabled={isValidating || isSaving}
              className="rounded-full text-xs font-semibold"
            >
              {isValidating ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Validating...
                </>
              ) : (
                "Validate (dry run)"
              )}
            </Button>

            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={handleSaveDraft}
              disabled={isValidating || isSaving}
              className="rounded-full text-xs font-semibold"
            >
              {isSaving ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save draft"
              )}
            </Button>
          </div>

          {/* Confirm replace draft checkbox */}
          {showConfirmCheckbox && (
            <label className="border-border/80 bg-surface flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs">
              <input
                type="checkbox"
                checked={confirmReplaceDraft}
                onChange={(e) => setConfirmReplaceDraft(e.target.checked)}
                className="accent-primary h-4 w-4 rounded"
              />
              <span className="text-text font-medium">
                Replace existing draft version
              </span>
            </label>
          )}
        </div>

        {/* Dry Run Summary */}
        {dryRun && (
          <div className="border-border/80 bg-surface space-y-2 rounded-xl border p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <span className="text-text text-xs font-semibold tracking-wider uppercase">
                Dry Run Result: {dryRun.status.replace("_", " ")}
              </span>
            </div>
            <p className="text-text-secondary text-xs">{dryRun.message}</p>
            {summary && (
              <div className="text-muted flex flex-wrap gap-4 pt-1 text-xs">
                <span>
                  Total Questions:{" "}
                  <strong className="text-text">{summary.questions}</strong>
                </span>
                <span>
                  Options per Question:{" "}
                  <strong className="text-text">
                    {summary.optionsPerQuestion.min ===
                    summary.optionsPerQuestion.max
                      ? summary.optionsPerQuestion.min
                      : `${summary.optionsPerQuestion.min}–${summary.optionsPerQuestion.max}`}
                  </strong>
                </span>
              </div>
            )}
          </div>
        )}

        {/* Validation Errors List */}
        {errors.length > 0 && (
          <div className="border-brand-red/40 bg-brand-red/10 space-y-2 rounded-xl border p-4">
            <div className="flex items-center gap-2">
              <XCircle className="text-brand-red h-4 w-4" />
              <span className="text-brand-red text-xs font-semibold tracking-wider uppercase">
                Validation Errors ({errors.length})
              </span>
            </div>
            <ul className="space-y-1 text-xs">
              {errors.map((err, idx) => (
                <li key={idx} className="text-text flex items-start gap-1.5">
                  <span className="text-muted font-mono">[{err.path}]:</span>
                  <span>{err.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Validation Warnings List */}
        {warnings.length > 0 && (
          <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <span className="text-xs font-semibold tracking-wider text-amber-500 uppercase">
                Validation Warnings ({warnings.length})
              </span>
            </div>
            <ul className="space-y-1 text-xs">
              {warnings.map((warn, idx) => (
                <li key={idx} className="text-text flex items-start gap-1.5">
                  <span className="text-muted font-mono">[{warn.path}]:</span>
                  <span>{warn.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* 2. Exams and Versions Directory Table */}
      <div className="border-border bg-surface-2 space-y-4 rounded-[var(--radius-card)] p-4 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-text text-base font-bold sm:text-lg">
            Curated Exams & Versions
          </h2>
          <span className="text-muted text-xs">
            {initialExams.length} {initialExams.length === 1 ? "exam" : "exams"}
          </span>
        </div>

        {initialExams.length === 0 ? (
          <div className="border-border/60 bg-surface space-y-2 rounded-xl border p-8 text-center">
            <HelpCircle className="text-muted mx-auto h-8 w-8" />
            <p className="text-text text-sm font-semibold">
              No exams found in database
            </p>
            <p className="text-muted text-xs">
              Use the JSON editor above to import or create your first exam
              draft.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {initialExams.map((exam) => (
              <div
                key={exam.id}
                className="border-border/70 bg-surface space-y-3 rounded-xl border p-4"
              >
                {/* Exam header */}
                <div className="border-border/40 flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="text-text font-mono text-sm font-bold">
                      {exam.slug}
                    </span>
                    <span className="bg-surface-2 text-text-secondary border-border/60 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase">
                      {exam.tier}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                        exam.status === "published"
                          ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                          : "border border-amber-500/30 bg-amber-500/10 text-amber-500"
                      }`}
                    >
                      {exam.status}
                    </span>
                  </div>
                  <span className="text-muted text-[11px]">
                    Created: {new Date(exam.createdAt).toLocaleDateString()}
                  </span>
                </div>

                {/* Versions Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-border/40 text-muted border-b">
                        <th className="py-2 pr-3 font-semibold">Ver</th>
                        <th className="py-2 pr-3 font-semibold">Title</th>
                        <th className="py-2 pr-3 font-semibold">Status</th>
                        <th className="py-2 pr-3 font-semibold">Questions</th>
                        <th className="py-2 pr-3 font-semibold">Published</th>
                        <th className="py-2 text-right font-semibold">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-border/30 divide-y">
                      {exam.versions.map((v) => (
                        <tr key={v.id} className="hover:bg-surface-2/40">
                          <td className="py-2.5 pr-3 font-mono font-medium">
                            v{v.versionNumber}
                          </td>
                          <td className="text-text max-w-xs truncate py-2.5 pr-3 font-medium">
                            {v.title}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                v.status === "published"
                                  ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                                  : v.status === "retired"
                                    ? "bg-muted/10 text-muted border-border border"
                                    : "border border-amber-500/30 bg-amber-500/10 text-amber-500"
                              }`}
                            >
                              {v.status}
                            </span>
                          </td>
                          <td className="text-muted py-2.5 pr-3">
                            {v.questionCount} served ({v.questionsServed} req)
                          </td>
                          <td className="text-muted py-2.5 pr-3">
                            {v.publishedAt
                              ? new Date(v.publishedAt).toLocaleDateString()
                              : "—"}
                          </td>
                          <td className="space-x-1.5 py-2.5 text-right">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setPreviewVersion(v)}
                              className="h-7 rounded-full px-2.5 text-[11px]"
                            >
                              <Eye className="mr-1 h-3 w-3" />
                              Preview
                            </Button>

                            {v.status === "draft" && (
                              <Button
                                type="button"
                                variant="default"
                                size="sm"
                                onClick={() =>
                                  handlePublish(v.id, v.versionNumber)
                                }
                                disabled={publishingId === v.id}
                                className="h-7 rounded-full px-2.5 text-[11px]"
                              >
                                {publishingId === v.id ? (
                                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                                ) : (
                                  <Rocket className="mr-1 h-3 w-3" />
                                )}
                                Publish
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Read-Only Draft Preview Modal */}
      <Dialog
        open={Boolean(previewVersion)}
        onOpenChange={(open) => !open && setPreviewVersion(null)}
      >
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          {previewVersion && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <span className="bg-surface-2 text-text border-border rounded px-2 py-0.5 font-mono text-xs font-bold">
                    v{previewVersion.versionNumber}
                  </span>
                  <DialogTitle>{previewVersion.title}</DialogTitle>
                </div>
                <DialogDescription>
                  {previewVersion.description || "No description provided."}
                </DialogDescription>
                <div className="text-muted flex flex-wrap gap-3 pt-2 text-xs">
                  <span>
                    Time Limit: {previewVersion.timeLimitSeconds / 60}m
                  </span>
                  <span>Pass: {previewVersion.passPercent}%</span>
                  <span>Policy: {previewVersion.revealPolicy}</span>
                  <span>Status: {previewVersion.status}</span>
                </div>
              </DialogHeader>

              <div className="space-y-4 pt-3">
                <h4 className="font-heading text-text text-xs font-bold tracking-wider uppercase">
                  Questions ({previewVersion.questions.length})
                </h4>

                <div className="space-y-3">
                  {previewVersion.questions.map((q) => (
                    <div
                      key={q.id}
                      className="border-border bg-surface-2 space-y-2 rounded-xl border p-3.5 text-xs"
                    >
                      <div className="flex items-start gap-2">
                        <span className="text-muted font-mono font-bold">
                          #{q.position}
                        </span>
                        <p className="text-text font-medium">{q.prompt}</p>
                      </div>

                      <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                        {q.options.map((opt) => {
                          const isCorrect = opt.id === q.correctOptionId;
                          return (
                            <div
                              key={opt.id}
                              className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 ${
                                isCorrect
                                  ? "border-emerald-500/50 bg-emerald-500/10 font-semibold text-emerald-500"
                                  : "border-border/60 bg-surface text-text"
                              }`}
                            >
                              <span>{opt.text}</span>
                              {isCorrect && (
                                <span className="text-[10px] font-bold tracking-wider uppercase">
                                  ✓ Correct
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {q.explanation && (
                        <div className="bg-surface text-muted border-border/40 rounded-md border p-2 text-[11px]">
                          <strong>Explanation:</strong> {q.explanation}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
