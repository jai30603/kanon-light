import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SettingsClient } from "./settings-client";
import type { SessionUser } from "@/lib/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

describe("SettingsClient - Taste Circle Privacy Section", () => {
  const baseUser: SessionUser = {
    id: "user-123",
    username: "shinji",
    displayName: "Shinji Ikari",
    initials: "SI",
    avatarColor: "text-primary",
    isPrivate: false,
    shareLikesWithFollowers: true,
    searchIndexingOptOut: false,
    tasteCircleOptOut: false,
  };

  it("renders Taste Circle section with switch enabled by default and copy", () => {
    const html = renderToStaticMarkup(
      <SettingsClient
        user={baseUser}
        email="shinji@example.com"
        initialTab="privacy"
      />
    );

    expect(html).toContain("Taste Circle");
    expect(html).toContain("Appear in other people&#x27;s Taste Circle");
    expect(html).toContain(
      "Turning this off hides you from other people&#x27;s matches and from your own Taste Circle. Your ratings and reviews are not changed."
    );
    expect(html).toContain('id="taste-circle"');
    // Private profile note should not be present when public
    expect(html).not.toContain(
      "Private accounts are already excluded from Taste Circle discovery regardless of this setting."
    );
  });

  it("renders private profile note when user is private", () => {
    const html = renderToStaticMarkup(
      <SettingsClient
        user={{ ...baseUser, isPrivate: true }}
        email="shinji@example.com"
        initialTab="privacy"
      />
    );

    expect(html).toContain(
      "Your profile is currently private. Private accounts are already excluded from Taste Circle discovery regardless of this setting."
    );
  });

  it("reflects tasteCircleOptOut true in the initial toggle state", () => {
    const html = renderToStaticMarkup(
      <SettingsClient
        user={{ ...baseUser, tasteCircleOptOut: true }}
        email="shinji@example.com"
        initialTab="privacy"
      />
    );

    expect(html).toContain('id="taste-circle"');
    expect(html).toContain("Appear in other people&#x27;s Taste Circle");
  });

  it("renders match notification toggle with copy when tasteMatchNotificationsEnabled is true (default)", () => {
    const html = renderToStaticMarkup(
      <SettingsClient
        user={baseUser}
        email="shinji@example.com"
        initialTab="privacy"
      />
    );

    expect(html).toContain("Notify me about new Taste Circle matches");
    expect(html).toContain(
      "You will get at most one notification a week. It never shows names or percentages."
    );
  });

  it("hides match notification toggle when tasteMatchNotificationsEnabled is false", () => {
    const html = renderToStaticMarkup(
      <SettingsClient
        user={baseUser}
        email="shinji@example.com"
        initialTab="privacy"
        tasteMatchNotificationsEnabled={false}
      />
    );

    expect(html).toContain("Taste Circle");
    expect(html).not.toContain("Notify me about new Taste Circle matches");
    expect(html).not.toContain(
      "You will get at most one notification a week. It never shows names or percentages."
    );
  });
});
