import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  CommentComposer,
  ReplyComposer,
} from "@/components/comments/comment-composer";
import { GlobalSearch } from "@/components/layout/global-search";
import { BrowseClient } from "@/app/browse/browse-client";

vi.mock("@radix-ui/react-dialog", () => ({
  Root: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Trigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Portal: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Overlay: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Content: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => <div className={className}>{children}</div>,
  Close: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Title: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Description: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/browse",
}));

describe("Mobile 16px Font Size on Inputs (text-base md:text-sm)", () => {
  it("renders Input primitive with text-base and md:text-sm classes", () => {
    const html = renderToString(<Input placeholder="Test input" />);
    expect(html).toContain("text-base");
    expect(html).toContain("md:text-sm");
  });

  it("renders Textarea primitive with text-base and md:text-sm classes", () => {
    const html = renderToString(<Textarea placeholder="Test textarea" />);
    expect(html).toContain("text-base");
    expect(html).toContain("md:text-sm");
  });

  it("renders CommentComposer textarea with text-base and md:text-sm classes", () => {
    const html = renderToString(
      <CommentComposer
        targetId="target-1"
        bodyText=""
        setBodyText={vi.fn()}
        containsSpoilers={false}
        setContainsSpoilers={vi.fn()}
        isSubmitting={false}
        submitError={null}
        onSubmit={vi.fn()}
      />
    );
    expect(html).toContain("text-base");
    expect(html).toContain("md:text-sm");
  });

  it("renders ReplyComposer textarea with text-base and md:text-sm classes", () => {
    const html = renderToString(
      <ReplyComposer
        parentId="parent-1"
        replyToUsername="otaku"
        replyText=""
        setReplyText={vi.fn()}
        replySpoilers={false}
        setReplySpoilers={vi.fn()}
        isSubmittingReply={false}
        replyError={null}
        onCancel={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(html).toContain("text-base");
    expect(html).toContain("md:text-sm");
  });

  it("renders search box with text-base and md:text-sm classes in GlobalSearch modal when open", () => {
    // Force open=true for the modal in GlobalSearch
    const realUseState = React.useState;
    const useStateSpy = vi.spyOn(React, "useState");
    useStateSpy.mockImplementation(((initial?: unknown) => {
      if (initial === false) {
        // First boolean state in GlobalSearch is `open`
        useStateSpy.mockRestore();
        return [true, vi.fn()];
      }
      return realUseState(initial as never);
    }) as never);

    const html = renderToString(
      <GlobalSearch>
        <div>Page Content</div>
      </GlobalSearch>
    );
    useStateSpy.mockRestore();

    expect(html).toContain("text-base");
    expect(html).toContain("md:text-sm");
    expect(html).toContain("Search anime, manga, manhwa, alternative names...");
  });

  it("renders catalog search input in BrowseClient with text-base and md:text-sm classes", () => {
    const html = renderToString(
      <BrowseClient
        initialItems={[]}
        initialNextCursor={null}
        totalCount={0}
        genres={[]}
        currentQuery=""
        currentType="all"
        currentGenre="all"
        currentSort="popular"
      />
    );
    expect(html).toContain("text-base");
    expect(html).toContain("md:text-sm");
    expect(html).toContain("Search titles within catalog...");
  });

  it("renders the themed sort dropdown in BrowseClient with text-base and md:text-sm classes", () => {
    const html = renderToString(
      <BrowseClient
        initialItems={[]}
        initialNextCursor={null}
        totalCount={0}
        genres={[]}
        currentQuery=""
        currentType="all"
        currentGenre="all"
        currentSort="latest"
      />
    );
    expect(html).toContain("text-base");
    expect(html).toContain("md:text-sm");
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-label="Sort titles"');
    expect(html).toContain("Recently Added");
  });
});
