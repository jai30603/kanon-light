import { describe, it, expect } from "vitest";
import {
  countUnanswered,
  clampQuestionIndex,
  formatRemaining,
  getConfirmSubmitMessage,
  getAttemptAnswersStorageKey,
  loadAttemptAnswers,
  saveAttemptAnswers,
  clearAttemptAnswers,
  type StorageLike,
} from "./attempt-ui";

function createFakeStorage(
  initial: Record<string, string> = {}
): StorageLike & { store: Record<string, string> } {
  const store: Record<string, string> = { ...initial };
  return {
    store,
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key)
        ? store[key]
        : null;
    },
    setItem(key: string, value: string) {
      store[key] = value;
    },
    removeItem(key: string) {
      delete store[key];
    },
  };
}

function createThrowingStorage(): StorageLike {
  return {
    getItem() {
      throw new Error("Storage read error");
    },
    setItem() {
      throw new Error("QuotaExceededError");
    },
    removeItem() {
      throw new Error("Storage remove error");
    },
  };
}

describe("Academy Taking-Screen Pure Helpers", () => {
  it("countUnanswered handles zero questions, none answered, partial, and all answered", () => {
    const questions = [{ id: "q1" }, { id: "q2" }, { id: "q3" }];

    expect(countUnanswered([], {})).toBe(0);
    expect(countUnanswered(questions, {})).toBe(3);
    expect(countUnanswered(questions, { q1: "a" })).toBe(2);
    expect(countUnanswered(questions, { q1: "a", q2: "b", q3: "c" })).toBe(0);
  });

  it("clampQuestionIndex clamps negative, overflow, valid, and zero-total bounds", () => {
    expect(clampQuestionIndex(-1, 5)).toBe(0);
    expect(clampQuestionIndex(0, 5)).toBe(0);
    expect(clampQuestionIndex(3, 5)).toBe(3);
    expect(clampQuestionIndex(5, 5)).toBe(4);
    expect(clampQuestionIndex(99, 5)).toBe(4);
    expect(clampQuestionIndex(2, 0)).toBe(0);
    expect(clampQuestionIndex(-1, 0)).toBe(0);
  });

  it("formatRemaining formats mm:ss and clamps negative times to 0:00", () => {
    expect(formatRemaining(0)).toBe("0:00");
    expect(formatRemaining(-15)).toBe("0:00");
    expect(formatRemaining(5)).toBe("0:05");
    expect(formatRemaining(65)).toBe("1:05");
    expect(formatRemaining(600)).toBe("10:00");
    expect(formatRemaining(125.9)).toBe("2:05");
  });

  it("getConfirmSubmitMessage reports unanswered count or all-answered confirmation", () => {
    expect(getConfirmSubmitMessage(0)).toBe(
      "All questions have been answered."
    );
    expect(getConfirmSubmitMessage(-1)).toBe(
      "All questions have been answered."
    );
    expect(getConfirmSubmitMessage(1)).toBe(
      "Warning: 1 unanswered question will be marked as incorrect."
    );
    expect(getConfirmSubmitMessage(3)).toBe(
      "Warning: 3 unanswered questions will be marked as incorrect."
    );
  });
});

describe("Academy Attempt Answer Persistence (sessionStorage helpers)", () => {
  it("saves and restores answers for an attempt id", () => {
    const storage = createFakeStorage();
    saveAttemptAnswers("att-1", { q1: "opt_a", q2: "opt_b" }, storage);

    expect(loadAttemptAnswers("att-1", storage)).toEqual({
      q1: "opt_a",
      q2: "opt_b",
    });
  });

  it("ignores corrupt JSON and non-object JSON safely", () => {
    const storage = createFakeStorage({
      [getAttemptAnswersStorageKey("att-corrupt")]: "{not valid json",
      [getAttemptAnswersStorageKey("att-array")]: '["a","b"]',
      [getAttemptAnswersStorageKey("att-mixed")]:
        '{"q1":"opt_a","q2":123,"q3":null}',
    });

    expect(loadAttemptAnswers("att-corrupt", storage)).toEqual({});
    expect(loadAttemptAnswers("att-array", storage)).toEqual({});
    expect(loadAttemptAnswers("att-mixed", storage)).toEqual({ q1: "opt_a" });
  });

  it("leaves other attempts' keys untouched when saving or clearing", () => {
    const storage = createFakeStorage();
    saveAttemptAnswers("att-1", { q1: "opt_a" }, storage);
    saveAttemptAnswers("att-2", { q1: "opt_b" }, storage);

    clearAttemptAnswers("att-1", storage);

    expect(loadAttemptAnswers("att-1", storage)).toEqual({});
    expect(loadAttemptAnswers("att-2", storage)).toEqual({ q1: "opt_b" });
  });

  it("does not throw when storage throws or is unavailable", () => {
    const throwing = createThrowingStorage();

    expect(() =>
      saveAttemptAnswers("att-1", { q1: "opt_a" }, throwing)
    ).not.toThrow();
    expect(loadAttemptAnswers("att-1", throwing)).toEqual({});
    expect(() => clearAttemptAnswers("att-1", throwing)).not.toThrow();

    expect(() =>
      saveAttemptAnswers("att-1", { q1: "opt_a" }, null)
    ).not.toThrow();
    expect(loadAttemptAnswers("att-1", undefined)).toEqual({});
    expect(() => clearAttemptAnswers("att-1", null)).not.toThrow();
  });
});
