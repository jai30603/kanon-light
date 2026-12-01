export type UserExamStatus =
  | { type: "available" }
  | { type: "in_progress"; attemptId: string }
  | { type: "cooldown"; remainingSeconds: number }
  | { type: "certified"; validUntil: Date | null; certificationId?: string }
  | { type: "expired" };

/**
 * Pure helper to determine if a certification is valid at the given reference timestamp.
 * Valid when validUntil is null (no expiry) or strictly in the future.
 */
export function isCertificationValid(
  validUntil: Date | null,
  now: Date
): boolean {
  if (validUntil === null) return true;
  return new Date(validUntil).getTime() > now.getTime();
}

export interface ResolveExamStatusInput {
  inProgressAttemptId?: string | null;
  certifications?: Array<{ id?: string; validUntil: Date | null }>;
  cooldownRemainingSeconds?: number;
  now?: Date;
}

/**
 * Pure decision function that resolves a user's exam status from pre-fetched state.
 * Priority: in_progress (Resume) -> active certification (Certified) ->
 * past certification (Expired) -> cooldown ("Retake available in X") -> available (Start).
 */
export function resolveUserExamStatus(
  input: ResolveExamStatusInput
): UserExamStatus {
  if (input.inProgressAttemptId) {
    return { type: "in_progress", attemptId: input.inProgressAttemptId };
  }

  const now = input.now ?? new Date();
  const certs = input.certifications ?? [];

  // 1. Check for any active certification (no expiry or validUntil strictly in the future)
  const activeCert = certs.find((c) => isCertificationValid(c.validUntil, now));
  if (activeCert) {
    return {
      type: "certified",
      validUntil: activeCert.validUntil,
      ...(activeCert.id ? { certificationId: activeCert.id } : {}),
    };
  }

  // 2. Check for an expired certification (validUntil in the past)
  const hasExpiredCert = certs.some(
    (c) => !isCertificationValid(c.validUntil, now)
  );
  if (hasExpiredCert) {
    return { type: "expired" };
  }

  // 3. Check for retake cooldown
  const remaining = input.cooldownRemainingSeconds ?? 0;
  if (remaining > 0) {
    return { type: "cooldown", remainingSeconds: remaining };
  }

  // 4. Default: available to start
  return { type: "available" };
}

export function formatCooldown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  if (safe < 60) return `${safe}s`;
  const minutes = Math.floor(safe / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMins = minutes % 60;
  return remainingMins > 0 ? `${hours}h ${remainingMins}m` : `${hours}h`;
}

export interface ExamStatusPresentation {
  statusText: string | null;
  catalogCtaLabel: string;
  detailCtaLabel: string;
}

/**
 * Pure presentation mapper for catalog and exam-detail status labels & CTAs.
 */
export function getExamStatusPresentation(
  status: UserExamStatus
): ExamStatusPresentation {
  switch (status.type) {
    case "in_progress":
      return {
        statusText: "Attempt In Progress",
        catalogCtaLabel: "Resume Exam",
        detailCtaLabel: "Resume Exam",
      };
    case "cooldown":
      return {
        statusText: `Retake available in ${formatCooldown(status.remainingSeconds)}`,
        catalogCtaLabel: "On Cooldown",
        detailCtaLabel: "On Cooldown",
      };
    case "certified":
      return {
        statusText: status.validUntil
          ? `Certified (until ${new Date(status.validUntil).toLocaleDateString()})`
          : "Certified (no expiry)",
        catalogCtaLabel: "Details",
        detailCtaLabel: "Retake Exam",
      };
    case "expired":
      return {
        statusText: "Certification Expired",
        catalogCtaLabel: "Retake",
        detailCtaLabel: "Start Exam Now",
      };
    case "available":
    default:
      return {
        statusText: null,
        catalogCtaLabel: "Take Exam",
        detailCtaLabel: "Start Exam Now",
      };
  }
}
