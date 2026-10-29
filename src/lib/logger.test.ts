import { describe, it, expect, vi } from "vitest";
import { logger, sanitize, formatError } from "./logger";

describe("Structured Logger: Redaction & Formatting Rules", () => {
  it("redacts passwords, tokens, API keys, cookies, and secrets from details", () => {
    const input = {
      username: "test_user",
      password: "super_secret_password",
      token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.fake",
      api_key: "sbp_1234567890",
      cookie: "sb-access-token=xyz",
      nested: {
        userSecret: "do-not-leak",
        publicFlag: true,
      },
    };

    const sanitized = sanitize(input) as Record<string, unknown>;

    expect(sanitized.username).toBe("test_user");
    expect(sanitized.password).toBe("[REDACTED]");
    expect(sanitized.token).toBe("[REDACTED]");
    expect(sanitized.api_key).toBe("[REDACTED]");
    expect(sanitized.cookie).toBe("[REDACTED]");
    expect((sanitized.nested as Record<string, unknown>).userSecret).toBe(
      "[REDACTED]"
    );
    expect((sanitized.nested as Record<string, unknown>).publicFlag).toBe(true);
  });

  it("redacts full user, profile, body, and request_body objects", () => {
    const input = {
      action: "updateProfile",
      user: {
        id: "user-123",
        email: "test@example.com",
      },
      profile: {
        id: "user-123",
        bio: "My secret bio",
      },
      body: {
        text: "Sensitive user post content",
      },
      request_body: {
        data: "raw request",
      },
      safeField: 42,
    };

    const sanitized = sanitize(input) as Record<string, unknown>;

    expect(sanitized.user).toBe("[REDACTED]");
    expect(sanitized.profile).toBe("[REDACTED]");
    expect(sanitized.body).toBe("[REDACTED]");
    expect(sanitized.request_body).toBe("[REDACTED]");
    expect(sanitized.safeField).toBe(42);
    expect(sanitized.action).toBe("updateProfile");
  });

  it("extracts only message and stack for Error instances without leaking extra properties", () => {
    const error = new Error("Database connection failed");
    (error as unknown as { rawQueryPayload: unknown }).rawQueryPayload = {
      secretToken: "123",
    };

    const formatted = formatError(error);

    expect(formatted.message).toBe("Database connection failed");
    expect(formatted.stack).toBeDefined();
    expect(
      (formatted as unknown as { rawQueryPayload?: unknown }).rawQueryPayload
    ).toBeUndefined();
  });

  it("formats string errors safely", () => {
    expect(formatError("Something went wrong")).toEqual({
      name: "Error",
      message: "Something went wrong",
    });
  });

  it("outputs to console.error with scope prefix", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = new Error("Test error message");

    logger.error("TestScope", err);

    expect(spy).toHaveBeenCalled();
    const firstArg = spy.mock.calls[0]?.[0];
    expect(firstArg).toContain("[TestScope]");
    expect(firstArg).toContain("Test error message");

    spy.mockRestore();
  });

  it("strips query params and cause params from Drizzle and database errors", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    const fakeDrizzleError = new Error(
      'Failed query: select * from "comments" where email = $1 and body = $2 params: ["user@example.com", "sensitive comment body"]'
    );
    fakeDrizzleError.name = "DrizzleError";
    (fakeDrizzleError as unknown as { cause: unknown }).cause = {
      params: ["user@example.com", "sensitive comment body"],
    };

    logger.error("Database", fakeDrizzleError);

    expect(spy).toHaveBeenCalled();
    const calls = spy.mock.calls.flat().join(" ");

    expect(calls).toContain("DrizzleError");
    expect(calls).toContain(
      'Failed query: select * from "comments" where email = $1 and body = $2'
    );
    expect(calls).not.toContain("user@example.com");
    expect(calls).not.toContain("sensitive comment body");
    expect(calls).not.toContain("params:");

    spy.mockRestore();
  });
});
