export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface QuestionLike {
  id: string;
}

/**
 * Counts how many questions in the served list do not have a selected answer.
 */
export function countUnanswered(
  questions: readonly QuestionLike[],
  answers: Record<string, string>
): number {
  let unanswered = 0;
  for (const q of questions) {
    if (!answers[q.id]) {
      unanswered++;
    }
  }
  return unanswered;
}

/**
 * Clamps a question index within [0, Math.max(0, total - 1)].
 */
export function clampQuestionIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  if (index < 0) return 0;
  if (index >= total) return total - 1;
  return index;
}

/**
 * Formats remaining seconds as mm:ss, never negative.
 */
export function formatRemaining(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Returns the confirmation dialog warning/status text for unanswered questions.
 */
export function getConfirmSubmitMessage(unansweredCount: number): string {
  if (unansweredCount <= 0) {
    return "All questions have been answered.";
  }
  return `Warning: ${unansweredCount} unanswered ${
    unansweredCount === 1 ? "question" : "questions"
  } will be marked as incorrect.`;
}

/**
 * Storage key for temporary in-progress answer persistence.
 */
export function getAttemptAnswersStorageKey(attemptId: string): string {
  return `kanon_academy_attempt_answers_${attemptId}`;
}

/**
 * Loads saved answers from a storage-like object.
 * Ignores corrupt JSON, non-object values, and storage errors.
 */
export function loadAttemptAnswers(
  attemptId: string,
  storage: StorageLike | null | undefined
): Record<string, string> {
  if (!storage || !attemptId) return {};
  try {
    const raw = storage.getItem(getAttemptAnswersStorageKey(attemptId));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof k === "string" && typeof v === "string") {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

/**
 * Saves in-progress answers to a storage-like object.
 * Silently ignores storage errors.
 */
export function saveAttemptAnswers(
  attemptId: string,
  answers: Record<string, string>,
  storage: StorageLike | null | undefined
): void {
  if (!storage || !attemptId) return;
  try {
    storage.setItem(
      getAttemptAnswersStorageKey(attemptId),
      JSON.stringify(answers)
    );
  } catch {
    // Convenience persistence only; ignore quota/unavailable errors
  }
}

/**
 * Clears saved answers for the given attemptId from a storage-like object.
 * Silently ignores storage errors.
 */
export function clearAttemptAnswers(
  attemptId: string,
  storage: StorageLike | null | undefined
): void {
  if (!storage || !attemptId) return;
  try {
    storage.removeItem(getAttemptAnswersStorageKey(attemptId));
  } catch {
    // Convenience persistence only; ignore unavailable errors
  }
}
