import { describe, it, expect } from "vitest";
import { buildCspHeader } from "../../next.config";

describe("Content-Security-Policy Header Builder (buildCspHeader)", () => {
  it("includes 'unsafe-eval' in development mode", () => {
    const devCsp = buildCspHeader("development");
    expect(devCsp).toContain("'unsafe-eval'");
    expect(devCsp).toContain(
      "script-src 'self' 'unsafe-inline' 'unsafe-eval';"
    );
  });

  it("strictly excludes 'unsafe-eval' in production mode", () => {
    const prodCsp = buildCspHeader("production");
    expect(prodCsp).not.toContain("'unsafe-eval'");
    expect(prodCsp).toContain("script-src 'self' 'unsafe-inline';");
  });

  it("preserves all other standard security directives across both environments", () => {
    const devCsp = buildCspHeader("development");
    const prodCsp = buildCspHeader("production");

    const expectedDirectives = [
      "default-src 'self';",
      "style-src 'self' 'unsafe-inline';",
      "img-src 'self' blob: data: https: http:;",
      "font-src 'self';",
      "object-src 'none';",
      "base-uri 'self';",
      "form-action 'self';",
      "frame-ancestors 'none';",
      "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com;",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co;",
      "upgrade-insecure-requests;",
    ];

    for (const directive of expectedDirectives) {
      expect(devCsp).toContain(directive);
      expect(prodCsp).toContain(directive);
    }
  });
});
