import { z } from "zod";

export interface ValidationError {
  path: string;
  message: string;
}

export interface ValidationSummary {
  questions: number;
  optionsPerQuestion: {
    min: number;
    max: number;
  };
}

export interface QuestionOptionImport {
  id: string;
  text: string;
}

export interface QuestionImport {
  prompt: string;
  options: QuestionOptionImport[];
  correctOptionId: string;
  explanation?: string | null;
}

export interface ExamImportPayload {
  schemaVersion: 1;
  exam: {
    slug: string;
    tier: "bronze" | "silver" | "gold";
  };
  version: {
    title: string;
    description: string;
    timeLimitSeconds: number;
    passPercent: number;
    questionsServed: number;
    revealPolicy: "always" | "on_pass" | "never";
    cooldownSeconds: number;
    validityDays: number | null;
  };
  questions: QuestionImport[];
}

export interface ValidationResult {
  ok: boolean;
  errors: ValidationError[];
  warnings: ValidationError[];
  summary?: ValidationSummary;
  data?: ExamImportPayload;
}

const CONTROL_CHAR_REGEX = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;
const URL_REGEX = /https?:\/\//i;
const SLUG_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const OPTION_ID_REGEX = /^[a-z0-9_-]{1,20}$/;

const MAX_PAYLOAD_BYTES = 200 * 1024; // 200 KB
const MAX_ERRORS_CAP = 50;

/**
 * Validates raw JSON string representing an Academy exam payload.
 * Pure function with no database dependencies.
 */
export function validateExamJson(rawInput: string): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationError[] = [];

  // 1. Check byte size BEFORE parsing
  const byteLength =
    typeof Buffer !== "undefined"
      ? Buffer.byteLength(rawInput, "utf8")
      : new TextEncoder().encode(rawInput).length;

  if (byteLength > MAX_PAYLOAD_BYTES) {
    return {
      ok: false,
      errors: [
        {
          path: "payload",
          message: `Payload size (${Math.round(byteLength / 1024)} KB) exceeds 200 KB limit.`,
        },
      ],
      warnings: [],
    };
  }

  // 2. Strip leading BOM if present
  let cleanInput = rawInput;
  if (cleanInput.charCodeAt(0) === 0xfeff) {
    cleanInput = cleanInput.slice(1);
  }

  // 3. JSON parse
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanInput);
  } catch (err) {
    return {
      ok: false,
      errors: [
        {
          path: "json",
          message: `Invalid JSON format: ${err instanceof Error ? err.message : "Malformed syntax"}`,
        },
      ],
      warnings: [],
    };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      ok: false,
      errors: [
        {
          path: "root",
          message: "Root value must be an object.",
        },
      ],
      warnings: [],
    };
  }

  const root = parsed as Record<string, unknown>;

  // 4. schemaVersion
  if (root.schemaVersion !== 1) {
    errors.push({
      path: "schemaVersion",
      message: "schemaVersion must be 1.",
    });
  }

  // Helper to check control characters and URLs in strings
  function inspectString(val: string, path: string) {
    if (CONTROL_CHAR_REGEX.test(val)) {
      errors.push({
        path,
        message: "String contains forbidden control characters.",
      });
    }
    if (URL_REGEX.test(val)) {
      warnings.push({
        path,
        message:
          "Contains web URL; exam content should be original text without external links.",
      });
    }
  }

  // 5. Exam block
  if (!root.exam || typeof root.exam !== "object" || Array.isArray(root.exam)) {
    errors.push({
      path: "exam",
      message: "exam property is required and must be an object.",
    });
  } else {
    const exam = root.exam as Record<string, unknown>;
    if (typeof exam.slug !== "string") {
      errors.push({ path: "exam.slug", message: "slug is required." });
    } else {
      inspectString(exam.slug, "exam.slug");
      if (!SLUG_REGEX.test(exam.slug)) {
        errors.push({
          path: "exam.slug",
          message:
            "slug must be lowercase alphanumeric with optional single hyphens (e.g. 'intro-to-anime').",
        });
      }
    }

    if (
      exam.tier !== "bronze" &&
      exam.tier !== "silver" &&
      exam.tier !== "gold"
    ) {
      errors.push({
        path: "exam.tier",
        message: "tier must be 'bronze', 'silver', or 'gold'.",
      });
    }
  }

  // 6. Version block
  if (
    !root.version ||
    typeof root.version !== "object" ||
    Array.isArray(root.version)
  ) {
    errors.push({
      path: "version",
      message: "version property is required and must be an object.",
    });
  } else {
    const version = root.version as Record<string, unknown>;

    // title
    if (typeof version.title !== "string") {
      errors.push({ path: "version.title", message: "title is required." });
    } else {
      inspectString(version.title, "version.title");
      if (version.title.length < 1 || version.title.length > 120) {
        errors.push({
          path: "version.title",
          message: "title length must be between 1 and 120 characters.",
        });
      }
    }

    // description
    if (version.description !== undefined && version.description !== null) {
      if (typeof version.description !== "string") {
        errors.push({
          path: "version.description",
          message: "description must be a string.",
        });
      } else {
        inspectString(version.description, "version.description");
        if (version.description.length > 2000) {
          errors.push({
            path: "version.description",
            message: "description must not exceed 2000 characters.",
          });
        }
      }
    }

    // timeLimitSeconds
    if (
      typeof version.timeLimitSeconds !== "number" ||
      !Number.isInteger(version.timeLimitSeconds) ||
      version.timeLimitSeconds < 60 ||
      version.timeLimitSeconds > 14400
    ) {
      errors.push({
        path: "version.timeLimitSeconds",
        message: "timeLimitSeconds must be an integer between 60 and 14400.",
      });
    }

    // passPercent
    if (
      typeof version.passPercent !== "number" ||
      !Number.isInteger(version.passPercent) ||
      version.passPercent < 1 ||
      version.passPercent > 100
    ) {
      errors.push({
        path: "version.passPercent",
        message: "passPercent must be an integer between 1 and 100.",
      });
    }

    // cooldownSeconds
    if (
      version.cooldownSeconds !== undefined &&
      (typeof version.cooldownSeconds !== "number" ||
        !Number.isInteger(version.cooldownSeconds) ||
        version.cooldownSeconds < 0 ||
        version.cooldownSeconds > 2592000)
    ) {
      errors.push({
        path: "version.cooldownSeconds",
        message: "cooldownSeconds must be an integer between 0 and 2592000.",
      });
    }

    // validityDays
    if (
      version.validityDays !== null &&
      version.validityDays !== undefined &&
      (typeof version.validityDays !== "number" ||
        !Number.isInteger(version.validityDays) ||
        version.validityDays < 1 ||
        version.validityDays > 3650)
    ) {
      errors.push({
        path: "version.validityDays",
        message: "validityDays must be null or an integer between 1 and 3650.",
      });
    }

    // revealPolicy
    if (
      version.revealPolicy !== "always" &&
      version.revealPolicy !== "on_pass" &&
      version.revealPolicy !== "never"
    ) {
      errors.push({
        path: "version.revealPolicy",
        message: "revealPolicy must be 'always', 'on_pass', or 'never'.",
      });
    }
  }

  // 7. Questions block
  if (!Array.isArray(root.questions)) {
    errors.push({
      path: "questions",
      message: "questions must be an array of questions.",
    });
  } else {
    const questions = root.questions;
    if (questions.length < 1 || questions.length > 100) {
      errors.push({
        path: "questions",
        message: "questions array length must be between 1 and 100.",
      });
    }

    // Cross-check: questionsServed vs questions.length
    const versionObj = root.version as Record<string, unknown> | undefined;
    if (
      versionObj &&
      typeof versionObj.questionsServed === "number" &&
      Number.isInteger(versionObj.questionsServed)
    ) {
      if (
        versionObj.questionsServed < 1 ||
        versionObj.questionsServed > questions.length
      ) {
        errors.push({
          path: "version.questionsServed",
          message: `questionsServed (${versionObj.questionsServed}) must be >= 1 and <= total questions (${questions.length}).`,
        });
      }
    } else if (versionObj) {
      errors.push({
        path: "version.questionsServed",
        message: "questionsServed is required and must be an integer.",
      });
    }

    const seenPrompts = new Set<string>();

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const qPath = `questions[${i}]`;

      if (!q || typeof q !== "object" || Array.isArray(q)) {
        errors.push({
          path: qPath,
          message: `Question at index ${i} must be an object.`,
        });
        continue;
      }

      const qObj = q as Record<string, unknown>;

      // Prompt
      if (typeof qObj.prompt !== "string") {
        errors.push({
          path: `${qPath}.prompt`,
          message: "prompt is required and must be a string.",
        });
      } else {
        inspectString(qObj.prompt, `${qPath}.prompt`);
        if (qObj.prompt.length < 1 || qObj.prompt.length > 1000) {
          errors.push({
            path: `${qPath}.prompt`,
            message: "prompt length must be between 1 and 1000 characters.",
          });
        }

        const normalizedPrompt = qObj.prompt.trim().toLowerCase();
        if (seenPrompts.has(normalizedPrompt)) {
          errors.push({
            path: `${qPath}.prompt`,
            message: "Duplicate prompt text within exam.",
          });
        } else {
          seenPrompts.add(normalizedPrompt);
        }
      }

      // Options
      if (!Array.isArray(qObj.options)) {
        errors.push({
          path: `${qPath}.options`,
          message: "options must be an array.",
        });
      } else {
        const options = qObj.options;
        if (options.length < 2 || options.length > 6) {
          errors.push({
            path: `${qPath}.options`,
            message: "options array length must be between 2 and 6.",
          });
        }

        const seenOptionIds = new Set<string>();
        const seenOptionTexts = new Set<string>();

        for (let j = 0; j < options.length; j++) {
          const opt = options[j];
          const optPath = `${qPath}.options[${j}]`;

          if (!opt || typeof opt !== "object" || Array.isArray(opt)) {
            errors.push({
              path: optPath,
              message: `Option at index ${j} must be an object.`,
            });
            continue;
          }

          const optObj = opt as Record<string, unknown>;

          // Option ID
          if (typeof optObj.id !== "string") {
            errors.push({
              path: `${optPath}.id`,
              message: "Option id must be a string.",
            });
          } else {
            inspectString(optObj.id, `${optPath}.id`);
            if (!OPTION_ID_REGEX.test(optObj.id)) {
              errors.push({
                path: `${optPath}.id`,
                message:
                  "Option id must match ^[a-z0-9_-]{1,20}$ (1-20 characters, lowercase alphanumeric, underscore, hyphen).",
              });
            }

            if (seenOptionIds.has(optObj.id)) {
              errors.push({
                path: `${optPath}.id`,
                message: `Duplicate option id '${optObj.id}' within question.`,
              });
            } else {
              seenOptionIds.add(optObj.id);
            }
          }

          // Option Text
          if (typeof optObj.text !== "string") {
            errors.push({
              path: `${optPath}.text`,
              message: "Option text must be a string.",
            });
          } else {
            inspectString(optObj.text, `${optPath}.text`);
            if (optObj.text.length < 1 || optObj.text.length > 300) {
              errors.push({
                path: `${optPath}.text`,
                message:
                  "Option text length must be between 1 and 300 characters.",
              });
            }

            const normalizedOptText = optObj.text.trim().toLowerCase();
            if (seenOptionTexts.has(normalizedOptText)) {
              errors.push({
                path: `${optPath}.text`,
                message: `Duplicate option text '${optObj.text}' within question.`,
              });
            } else {
              seenOptionTexts.add(normalizedOptText);
            }
          }
        }

        // correctOptionId check
        if (typeof qObj.correctOptionId !== "string") {
          errors.push({
            path: `${qPath}.correctOptionId`,
            message: "correctOptionId is required and must be a string.",
          });
        } else {
          inspectString(qObj.correctOptionId, `${qPath}.correctOptionId`);
          if (!seenOptionIds.has(qObj.correctOptionId)) {
            errors.push({
              path: `${qPath}.correctOptionId`,
              message: `correctOptionId '${qObj.correctOptionId}' must match one of the question's option ids.`,
            });
          }
        }
      }

      // Explanation (optional)
      if (qObj.explanation !== undefined && qObj.explanation !== null) {
        if (typeof qObj.explanation !== "string") {
          errors.push({
            path: `${qPath}.explanation`,
            message: "explanation must be a string if provided.",
          });
        } else {
          inspectString(qObj.explanation, `${qPath}.explanation`);
          if (qObj.explanation.length > 1000) {
            errors.push({
              path: `${qPath}.explanation`,
              message: "explanation length must not exceed 1000 characters.",
            });
          }
        }
      }
    }
  }

  // 8. Error cap at 50
  const finalErrors = errors.slice(0, MAX_ERRORS_CAP);

  if (finalErrors.length > 0) {
    return {
      ok: false,
      errors: finalErrors,
      warnings,
    };
  }

  // When ok, generate summary and return typed payload
  const questionsList = (root.questions as Record<string, unknown>[]).map(
    (q) => {
      const opts = (q.options as Record<string, unknown>[]).map((opt) => ({
        id: String(opt.id),
        text: String(opt.text),
      }));
      return {
        prompt: String(q.prompt),
        options: opts,
        correctOptionId: String(q.correctOptionId),
        explanation:
          q.explanation !== undefined && q.explanation !== null
            ? String(q.explanation)
            : null,
      };
    }
  );

  const optCounts = questionsList.map((q) => q.options.length);
  const minOpts = optCounts.length > 0 ? Math.min(...optCounts) : 0;
  const maxOpts = optCounts.length > 0 ? Math.max(...optCounts) : 0;

  const versionObj = root.version as Record<string, unknown>;
  const examObj = root.exam as Record<string, unknown>;

  const data: ExamImportPayload = {
    schemaVersion: 1,
    exam: {
      slug: String(examObj.slug),
      tier: examObj.tier as "bronze" | "silver" | "gold",
    },
    version: {
      title: String(versionObj.title),
      description: versionObj.description ? String(versionObj.description) : "",
      timeLimitSeconds: Number(versionObj.timeLimitSeconds),
      passPercent: Number(versionObj.passPercent),
      questionsServed: Number(versionObj.questionsServed),
      revealPolicy: versionObj.revealPolicy as
        | "always"
        | "on_pass"
        | "never",
      cooldownSeconds:
        versionObj.cooldownSeconds !== undefined
          ? Number(versionObj.cooldownSeconds)
          : 0,
      validityDays:
        versionObj.validityDays !== null &&
        versionObj.validityDays !== undefined
          ? Number(versionObj.validityDays)
          : null,
    },
    questions: questionsList,
  };

  return {
    ok: true,
    errors: [],
    warnings,
    summary: {
      questions: questionsList.length,
      optionsPerQuestion: {
        min: minOpts,
        max: maxOpts,
      },
    },
    data,
  };
}
