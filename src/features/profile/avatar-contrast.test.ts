import { describe, it, expect } from "vitest";
import {
  AVATAR_COLOR_MAP,
  getThemeSafeAvatarColor,
} from "@/components/ui/avatar";
import { AVATAR_COLOR_TOKENS } from "@/lib/validation/auth";

describe("Avatar Contrast & Theme Safety", () => {
  it("never allows raw mint to render as text on light surfaces for any avatar token", () => {
    // text-primary in light mode is Mint (#2EF2A8), which fails contrast on light surfaces.
    // It must map to text-accent-fg (which evaluates to deep mint #06684A in light mode, > 6.8:1 contrast).
    expect(getThemeSafeAvatarColor("text-primary")).toBe("text-accent-fg");
    expect(getThemeSafeAvatarColor("text-brand-orange")).toBe("text-accent-fg");
  });

  it("maps every token in AVATAR_COLOR_TOKENS to a theme-safe class", () => {
    for (const token of AVATAR_COLOR_TOKENS) {
      const mappedClass = getThemeSafeAvatarColor(token);
      expect(mappedClass).toBeDefined();

      // Ensure no token maps back to an unsafe single raw-mint text class
      expect(mappedClass).not.toBe("text-primary");
      expect(mappedClass).not.toBe("text-brand-orange");

      // Verify it exists in AVATAR_COLOR_MAP or is explicitly handled
      expect(AVATAR_COLOR_MAP[token]).toBeDefined();
    }
  });

  it("handles null or undefined avatar colors safely", () => {
    expect(getThemeSafeAvatarColor(null)).toBe("text-text");
    expect(getThemeSafeAvatarColor(undefined)).toBe("text-text");
  });
});
