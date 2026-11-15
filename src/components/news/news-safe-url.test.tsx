import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { NewsCard } from "./news-card";
import { AdminNewsClient } from "@/app/admin/news/news-client";
import { KanongramRightRail } from "@/components/kanongram/kanongram-right-rail";
import type { NewsItemDTO } from "@/features/news/queries";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/admin/news",
  useSearchParams: () => new URLSearchParams(),
}));

describe("Protocol-Safe URLs in News Components", () => {
  const dangerousItem: NewsItemDTO = {
    id: "123e4567-e89b-12d3-a456-426614174000",
    headline: "Malicious Breaking News",
    excerpt: "Should not execute scripts",
    sourceName: "Exploit Source",
    sourceUrl: "javascript:alert('xss')",
    sourceType: "user",
    status: "approved",
    author: null,
    publishedAt: "2026-01-01T00:00:00Z",
    createdAt: "2026-01-01T00:00:00Z",
  };

  const validItem: NewsItemDTO = {
    ...dangerousItem,
    sourceUrl: "https://trustednews.com/anime-season",
  };

  it("NewsCard never renders javascript: href and strips link when unsafe", () => {
    const htmlUnsafe = renderToString(<NewsCard item={dangerousItem} />);
    expect(htmlUnsafe).not.toContain("javascript:");
    expect(htmlUnsafe).not.toContain("href=");
    expect(htmlUnsafe).toContain("Malicious Breaking News");

    const htmlSafe = renderToString(<NewsCard item={validItem} />);
    expect(htmlSafe).toContain('href="https://trustednews.com/anime-season"');
    expect(htmlSafe).toContain('rel="noopener noreferrer nofollow ugc"');
  });

  it("AdminNewsClient never renders javascript: link for pending items", () => {
    const pendingItem = {
      id: "123e4567-e89b-12d3-a456-426614174000",
      headline: "Pending Unsafe Item",
      excerpt: "Exploit attempt",
      sourceName: "Attacker",
      sourceUrl: "javascript:eval('attack')",
      submittedBy: "user-attacker",
      createdAt: new Date("2026-01-01T00:00:00Z"),
    };

    const htmlUnsafe = renderToString(
      <AdminNewsClient initialNews={[pendingItem]} />
    );
    expect(htmlUnsafe).not.toContain("javascript:");
    expect(htmlUnsafe).not.toContain("View Source Article");

    const htmlSafe = renderToString(
      <AdminNewsClient
        initialNews={[
          {
            ...pendingItem,
            sourceUrl: "https://validnews.org/article",
          },
        ]}
      />
    );
    expect(htmlSafe).toContain('href="https://validnews.org/article"');
    expect(htmlSafe).toContain('rel="noopener noreferrer nofollow ugc"');
  });

  it("KanongramRightRail renders plain text and no href when sourceUrl is dangerous", () => {
    const htmlUnsafe = renderToString(
      <KanongramRightRail newsItems={[dangerousItem]} />
    );
    expect(htmlUnsafe).not.toContain("javascript:");
    expect(htmlUnsafe).not.toContain('href="javascript:');
    expect(htmlUnsafe).toContain("Malicious Breaking News");

    const htmlSafe = renderToString(
      <KanongramRightRail newsItems={[validItem]} />
    );
    expect(htmlSafe).toContain('href="https://trustednews.com/anime-season"');
    expect(htmlSafe).toContain('rel="noopener noreferrer nofollow ugc"');
  });
});
