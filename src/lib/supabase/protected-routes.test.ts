import { describe, it, expect, vi } from "vitest";

vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));

import { PROTECTED_ROUTES } from "./middleware";

describe("Middleware PROTECTED_ROUTES", () => {
  it("includes /admin so logged-out visitors are redirected before render", () => {
    expect(PROTECTED_ROUTES).toContain("/admin");
  });

  it("keeps every previously protected route", () => {
    for (const route of [
      "/settings",
      "/library",
      "/taste",
      "/card",
      "/badges",
      "/academy",
    ]) {
      expect(PROTECTED_ROUTES).toContain(route);
    }
  });
});
