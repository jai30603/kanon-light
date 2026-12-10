import { describe, it, expect, vi } from "vitest";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));
vi.mock("@/features/safety/actions", () => ({
  submitAppealAction: vi.fn(),
}));

import { AppealForm } from "./appeal-form";
import { ErrorPanel } from "@/components/platform/error-panel";
import GuidelinesPage from "@/app/guidelines/page";
import OfflinePage from "@/app/offline/page";
import manifest from "@/app/manifest";

describe("trust and safety UI", () => {
  it("shows the appeal form only until an appeal exists", () => {
    const empty = renderToStaticMarkup(<AppealForm existingStatus={null} />);
    expect(empty).toContain("Ask for a review");
    expect(empty).toContain("Send appeal");

    const pending = renderToStaticMarkup(
      <AppealForm existingStatus="pending" />
    );
    expect(pending).toContain("Appeal sent");
    expect(pending).not.toContain("Send appeal");

    expect(
      renderToStaticMarkup(<AppealForm existingStatus="upheld" />)
    ).toContain("kept the suspension");
  });

  it("error panel shows the digest but never the error message", () => {
    const err = Object.assign(new Error("db password is hunter2"), {
      digest: "abc123",
    });
    const html = renderToStaticMarkup(
      <ErrorPanel error={err} retry={() => {}} backHref="/kanongram" />
    );
    expect(html).toContain("Something went wrong");
    expect(html).toContain("abc123");
    expect(html).not.toContain("hunter2");
    expect(html).toContain('href="/kanongram"');
  });

  it("renders the guidelines and offline pages", () => {
    const g = renderToStaticMarkup(<GuidelinesPage />);
    expect(g).toContain("Community guidelines");
    expect(g).toContain("Mark spoilers");
    expect(g).toContain('href="/terms"');
    expect(renderToStaticMarkup(<OfflinePage />)).toContain("offline");
  });

  it("manifest is installable and stays on-site", () => {
    const m = manifest();
    expect(m.start_url).toBe("/");
    expect(m.display).toBe("standalone");
    expect(m.icons?.some((i) => i.sizes === "512x512")).toBe(true);
    expect(m.icons?.every((i) => i.src.startsWith("/"))).toBe(true);
  });
});
