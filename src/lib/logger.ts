/**
 * Structured logger for Kanon Light.
 * Supports server and client environments.
 *
 * Security & Redaction Rules:
 * - Never prints request bodies, passwords, tokens, API keys, or full user/profile objects.
 * - For Error instances, prints only message and stack (never raw request context or attached payload).
 */

const REDACTED = "[REDACTED]";

const SENSITIVE_KEY_PATTERNS = [
  /passw(or)?d/i,
  /token/i,
  /secret/i,
  /auth(orization)?/i,
  /api[-_]?key/i,
  /cookie/i,
  /session/i,
  /^body$/i,
  /request[-_]?body/i,
  /^user$/i,
  /^profile$/i,
  /^params$/i,
];

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key));
}

export function sanitize(value: unknown, seen = new WeakSet()): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    // Redact JWT-like strings or bearer tokens if directly in string
    if (
      /^Bearer\s+[A-Za-z0-9-_.]+/i.test(value) ||
      /^ey[A-Za-z0-9-_]{20,}/.test(value)
    ) {
      return REDACTED;
    }
    return value;
  }

  if (typeof value !== "object") {
    return value;
  }

  // Prevent circular references
  if (seen.has(value)) {
    return "[CIRCULAR]";
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => sanitize(item, seen));
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: stripParams(value.message),
      stack: value.stack ? stripParams(value.stack) : undefined,
    };
  }

  const output: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value)) {
    if (isSensitiveKey(key)) {
      output[key] = REDACTED;
    } else {
      output[key] = sanitize(val, seen);
    }
  }
  return output;
}

/**
 * Strips 'params:' and any following query parameter values from error strings and stack traces.
 */
export function stripParams(text: string): string {
  if (!text) return text;
  return text
    .replace(
      /(\s*--\s*)?\bparams\s*:[\s\S]*?(?=\n\s*at\b|\n\s*Caused by\b|$)/gi,
      ""
    )
    .replace(/(\s*--\s*)?\bparams\s*:[\s\S]*$/i, "")
    .trim();
}

export function formatError(err: unknown): {
  name: string;
  message: string;
  stack?: string;
} {
  if (err instanceof Error) {
    const name = err.name || "Error";
    const cleanMsg = stripParams(err.message);
    const cleanStack = err.stack ? stripParams(err.stack) : undefined;
    return {
      name,
      message: cleanMsg,
      stack: cleanStack,
    };
  }
  if (typeof err === "string") {
    return {
      name: "Error",
      message: stripParams(err),
    };
  }
  if (err && typeof err === "object") {
    const errorObj = err as Record<string, unknown>;
    const name = typeof errorObj.name === "string" ? errorObj.name : "Error";
    const msg =
      typeof errorObj.message === "string"
        ? stripParams(errorObj.message)
        : String(err);
    const stack =
      typeof errorObj.stack === "string"
        ? stripParams(errorObj.stack)
        : undefined;
    return {
      name,
      message: msg,
      stack,
    };
  }
  return {
    name: "Error",
    message: String(err),
  };
}

function formatPrefix(level: string, scope: string): string {
  return `[${scope}]`;
}

export const logger = {
  error(scopeOrErr: unknown, errOrDetails?: unknown, details?: unknown) {
    let scope: string;
    let err: unknown;
    const extra = details;

    if (errOrDetails !== undefined) {
      scope = typeof scopeOrErr === "string" ? scopeOrErr : "app";
      err = errOrDetails;
    } else {
      scope = "app";
      err = scopeOrErr;
    }

    const { name, message, stack } = formatError(err);
    const prefix = formatPrefix("error", scope);
    const header = !message
      ? name
      : message.startsWith(`${name}:`) || message === name
        ? message
        : `${name}: ${message}`;

    if (extra !== undefined) {
      const cleanDetails = sanitize(extra);
      if (stack) {
        console.error(`${prefix} ${header}`, cleanDetails, `\n${stack}`);
      } else {
        console.error(`${prefix} ${header}`, cleanDetails);
      }
    } else if (stack) {
      console.error(`${prefix} ${header}\n${stack}`);
    } else {
      console.error(`${prefix} ${header}`);
    }
  },

  warn(scopeOrMessage: unknown, messageOrDetails?: unknown, details?: unknown) {
    let scope: string;
    let msg: unknown;
    const extra = details;

    if (messageOrDetails !== undefined) {
      scope = typeof scopeOrMessage === "string" ? scopeOrMessage : "app";
      msg = messageOrDetails;
    } else {
      scope = "app";
      msg = scopeOrMessage;
    }

    const { message, stack } = formatError(msg);
    const prefix = formatPrefix("warn", scope);
    if (extra !== undefined) {
      const cleanDetails = sanitize(extra);
      console.warn(`${prefix} ${message}`, cleanDetails);
    } else if (stack) {
      console.warn(`${prefix} ${message}\n${stack}`);
    } else {
      console.warn(`${prefix} ${message}`);
    }
  },

  info(scopeOrMessage: unknown, messageOrDetails?: unknown, details?: unknown) {
    let scope: string;
    let msg: unknown;
    const extra = details;

    if (messageOrDetails !== undefined) {
      scope = typeof scopeOrMessage === "string" ? scopeOrMessage : "app";
      msg = messageOrDetails;
    } else {
      scope = "app";
      msg = scopeOrMessage;
    }

    const prefix = formatPrefix("info", scope);
    if (extra !== undefined) {
      const cleanDetails = sanitize(extra);
      console.info(`${prefix} ${String(msg)}`, cleanDetails);
    } else {
      console.info(`${prefix} ${String(msg)}`);
    }
  },
};
