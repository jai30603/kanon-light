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
      message: value.message,
      stack: value.stack,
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

export function formatError(err: unknown): { message: string; stack?: string } {
  if (err instanceof Error) {
    return {
      message: err.message,
      stack: err.stack,
    };
  }
  if (typeof err === "string") {
    return { message: err };
  }
  if (err && typeof err === "object") {
    // If an object has a message property, extract it
    const msg = (err as Record<string, unknown>).message;
    if (typeof msg === "string") {
      return { message: msg };
    }
  }
  return { message: String(err) };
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

    const { message, stack } = formatError(err);
    const prefix = formatPrefix("error", scope);
    if (extra !== undefined) {
      const cleanDetails = sanitize(extra);
      if (stack) {
        console.error(`${prefix} ${message}`, cleanDetails, `\n${stack}`);
      } else {
        console.error(`${prefix} ${message}`, cleanDetails);
      }
    } else if (stack) {
      console.error(`${prefix} ${message}\n${stack}`);
    } else {
      console.error(`${prefix} ${message}`);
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
