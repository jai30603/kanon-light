"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  listCatalogTitlesAction,
  adminSetPublishableAction,
  adminUpdateTitleAction,
  type AdminCatalogTitleRow,
} from "@/features/admin/catalog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Search,
  Lock,
  EyeOff,
  Edit,
  ExternalLink,
  Loader2,
  Film,
  CheckCircle,
} from "lucide-react";

export interface CatalogClientProps {
  initialTitles: AdminCatalogTitleRow[];
  initialTotal: number;
  activeSource?: string;
}

export function CatalogClient({
  initialTitles,
  initialTotal,
  activeSource = "tenrai",
}: CatalogClientProps) {
  const { toast } = useToast();
  const [titles, setTitles] =
    React.useState<AdminCatalogTitleRow[]>(initialTitles);
  const [total, setTotal] = React.useState(initialTotal);
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<string>("all");
  const [publishFilter, setPublishFilter] = React.useState<string>("all");
  const [isLoading, setIsLoading] = React.useState(false);
  // Paging: the filters of the last search, so "Load more" asks for the next
  // page of the same list even if the search box was edited since.
  const [page, setPage] = React.useState(1);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const appliedFilters = React.useRef({ q: "", type: "all", pub: "all" });

  // Edit Modal State
  const [editingTitle, setEditingTitle] =
    React.useState<AdminCatalogTitleRow | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [formFields, setFormFields] = React.useState({
    title: "",
    titleEnglish: "",
    titleNative: "",
    year: "",
    season: "",
    episodes: "",
    chapters: "",
    synopsis: "",
    trailerYoutubeId: "",
  });

  const fetchTitles = React.useCallback(
    async (q: string, type: string, pub: string) => {
      setIsLoading(true);
      appliedFilters.current = { q, type, pub };
      try {
        const res = await listCatalogTitlesAction({
          query: q.trim() || undefined,
          type: type === "all" ? undefined : type,
          publishable: pub === "all" ? undefined : pub === "true",
          limit: 50,
        });

        if (res.success && res.data) {
          setTitles(res.data.titles);
          setTotal(res.data.total);
          setPage(1);
        } else {
          toast({
            title: res.error || "Failed to load titles",
            type: "danger",
          });
        }
      } catch {
        toast({ title: "Failed to load titles", type: "danger" });
      } finally {
        setIsLoading(false);
      }
    },
    [toast]
  );

  const handleLoadMore = async () => {
    const { q, type, pub } = appliedFilters.current;
    const nextPage = page + 1;
    setIsLoadingMore(true);
    try {
      const res = await listCatalogTitlesAction({
        query: q.trim() || undefined,
        type: type === "all" ? undefined : type,
        publishable: pub === "all" ? undefined : pub === "true",
        limit: 50,
        page: nextPage,
      });
      if (res.success && res.data) {
        const more = res.data.titles;
        setTitles((prev) => {
          const seen = new Set(prev.map((t) => t.id));
          return [...prev, ...more.filter((t) => !seen.has(t.id))];
        });
        setTotal(res.data.total);
        setPage(nextPage);
      } else {
        toast({ title: res.error || "Failed to load titles", type: "danger" });
      }
    } catch {
      toast({ title: "Failed to load titles", type: "danger" });
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTitles(search, typeFilter, publishFilter);
  };

  const handleTogglePublishable = async (titleItem: AdminCatalogTitleRow) => {
    const nextState = !titleItem.isPublishable;
    // Optimistic update
    setTitles((prev) =>
      prev.map((t) =>
        t.id === titleItem.id ? { ...t, isPublishable: nextState } : t
      )
    );

    try {
      const res = await adminSetPublishableAction(titleItem.id, nextState);
      if (res.success) {
        toast({
          title: nextState
            ? `Published "${titleItem.title}"`
            : `Unpublished "${titleItem.title}"`,
          type: "success",
        });
      } else {
        // Rollback
        setTitles((prev) =>
          prev.map((t) =>
            t.id === titleItem.id ? { ...t, isPublishable: !nextState } : t
          )
        );
        toast({
          title: "Failed to update publishable state",
          description: res.error,
          type: "danger",
        });
      }
    } catch {
      setTitles((prev) =>
        prev.map((t) =>
          t.id === titleItem.id ? { ...t, isPublishable: !nextState } : t
        )
      );
      toast({ title: "Network error", type: "danger" });
    }
  };

  const openEditModal = (t: AdminCatalogTitleRow) => {
    setEditingTitle(t);
    setFormFields({
      title: t.title || "",
      titleEnglish: t.titleEnglish || "",
      titleNative: t.titleNative || "",
      year: t.year !== null ? String(t.year) : "",
      season: t.season || "",
      episodes: t.episodes !== null ? String(t.episodes) : "",
      chapters: t.chapters !== null ? String(t.chapters) : "",
      synopsis: t.synopsis || "",
      trailerYoutubeId: t.trailerYoutubeId || "",
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTitle) return;

    setIsSaving(true);
    try {
      const res = await adminUpdateTitleAction({
        titleId: editingTitle.id,
        title: formFields.title,
        titleEnglish: formFields.titleEnglish.trim() || null,
        titleNative: formFields.titleNative.trim() || null,
        year: formFields.year ? parseInt(formFields.year, 10) : null,
        season: formFields.season.trim() || null,
        episodes: formFields.episodes
          ? parseInt(formFields.episodes, 10)
          : null,
        chapters: formFields.chapters
          ? parseInt(formFields.chapters, 10)
          : null,
        synopsis: formFields.synopsis.trim() || null,
        trailerYoutubeId: formFields.trailerYoutubeId.trim() || null,
      });

      if (res.success) {
        toast({
          title: `Updated & Admin-Locked "${formFields.title}"`,
          description:
            "Importer will preserve manual admin changes on future runs.",
          type: "success",
        });

        setTitles((prev) =>
          prev.map((t) =>
            t.id === editingTitle.id
              ? {
                  ...t,
                  title: formFields.title,
                  titleEnglish: formFields.titleEnglish || null,
                  titleNative: formFields.titleNative || null,
                  year: formFields.year ? parseInt(formFields.year, 10) : null,
                  season: formFields.season || null,
                  episodes: formFields.episodes
                    ? parseInt(formFields.episodes, 10)
                    : null,
                  chapters: formFields.chapters
                    ? parseInt(formFields.chapters, 10)
                    : null,
                  synopsis: formFields.synopsis || null,
                  trailerYoutubeId: formFields.trailerYoutubeId || null,
                  isAdminLocked: true,
                }
              : t
          )
        );
        setEditingTitle(null);
      } else {
        toast({
          title: "Failed to update title",
          description: res.error,
          type: "danger",
        });
      }
    } catch {
      toast({ title: "Failed to update title", type: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form
          onSubmit={handleSearchSubmit}
          className="flex max-w-md flex-1 items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="text-muted absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2" />
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search catalog by title or slug..."
              className="border-border bg-surface text-text rounded-full pl-9 text-xs"
            />
          </div>
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            className="rounded-full text-xs"
          >
            Search
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          {/* Media Type Filter */}
          <div className="border-border bg-surface flex items-center gap-1 rounded-full border p-1">
            {["all", "anime", "manga", "manhwa", "novel"].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setTypeFilter(type);
                  fetchTitles(search, type, publishFilter);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                  typeFilter === type
                    ? "bg-primary text-primary-foreground"
                    : "text-muted hover:text-text"
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          {/* Publishable Filter */}
          <div className="border-border bg-surface flex items-center gap-1 rounded-full border p-1">
            {[
              { val: "all", label: "All Status" },
              { val: "true", label: "Live" },
              { val: "false", label: "Dev-Only" },
            ].map((p) => (
              <button
                key={p.val}
                type="button"
                onClick={() => {
                  setPublishFilter(p.val);
                  fetchTitles(search, typeFilter, p.val);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  publishFilter === p.val
                    ? "bg-primary text-primary-foreground"
                    : "text-muted hover:text-text"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="text-muted flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
        <div>
          Showing {titles.length} of {total} catalog titles
        </div>
        <div className="border-border bg-surface inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px]">
          <span className="text-muted">Active Importer Source:</span>
          <span className="text-accent-fg font-semibold uppercase">
            {activeSource || "tenrai"}
          </span>
          <span className="text-muted text-[10px]">
            ({activeSource === "jikan" ? "fallback" : "default"})
          </span>
        </div>
      </div>

      {/* Titles Table */}
      <div className="glass overflow-x-auto rounded-[var(--radius-card)] border shadow-[inset_0_1px_0_var(--glass-highlight)]">
        <table className="w-full text-left text-xs">
          <thead className="border-border bg-surface-2/60 text-muted border-b font-mono text-[11px] uppercase">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Year / Eps</th>
              <th className="px-4 py-3">Lock Status</th>
              <th className="px-4 py-3">Public Access</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-border/40 divide-y">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="text-muted py-12 text-center">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  <span className="mt-2 block">Loading catalog...</span>
                </td>
              </tr>
            ) : titles.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-muted py-8 text-center">
                  No catalog titles found matching filters.
                </td>
              </tr>
            ) : (
              titles.map((t) => (
                <tr
                  key={t.id}
                  className="hover:bg-surface-2/40 transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="max-w-sm min-w-0">
                      <div className="text-text truncate font-semibold">
                        {t.title}
                      </div>
                      <div className="text-muted truncate font-mono text-[11px]">
                        /{t.slug}
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    <span className="border-border text-muted inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase">
                      {t.type}
                    </span>
                  </td>

                  <td className="px-4 py-3">
                    <span className="border-border text-muted inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase">
                      {t.primarySource || "tenrai"}
                    </span>
                  </td>

                  <td className="text-muted px-4 py-3 font-mono text-[11px]">
                    {t.year || "—"}{" "}
                    {t.episodes
                      ? `• ${t.episodes} eps`
                      : t.chapters
                        ? `• ${t.chapters} ch`
                        : ""}
                  </td>

                  <td className="px-4 py-3">
                    {t.isAdminLocked ? (
                      <span
                        className="border-amber/40 bg-amber/10 text-amber inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold"
                        title="Manual edit preserved. Importer will not overwrite this title."
                      >
                        <Lock className="h-3 w-3" />
                        Locked
                      </span>
                    ) : (
                      <span className="text-muted inline-flex items-center gap-1 font-mono text-[10px]">
                        Auto (Syncing)
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleTogglePublishable(t)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors ${
                        t.isPublishable
                          ? "border-success/40 bg-success/10 text-success hover:bg-success/20"
                          : "border-border text-muted bg-surface-2 hover:text-text"
                      }`}
                    >
                      {t.isPublishable ? (
                        <>
                          <CheckCircle className="h-3 w-3" />
                          <span>Live</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3" />
                          <span>Dev Only</span>
                        </>
                      )}
                    </button>
                  </td>

                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link
                        href={`/title/${t.slug}`}
                        target="_blank"
                        title="View title page"
                        className="hover:bg-surface-2 text-muted hover:text-text rounded-full p-1.5 transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>

                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openEditModal(t)}
                        className="rounded-full px-3 py-1 text-xs"
                      >
                        <Edit className="mr-1 h-3.5 w-3.5" />
                        Edit
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!isLoading && titles.length < total && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={handleLoadMore}
            disabled={isLoadingMore}
          >
            {isLoadingMore ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : null}
            Load 50 more
          </Button>
        </div>
      )}

      {/* Edit Title Dialog */}
      <Dialog
        open={Boolean(editingTitle)}
        onOpenChange={(open) => !open && setEditingTitle(null)}
      >
        <DialogContent className="glass max-h-[90vh] max-w-lg overflow-y-auto rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xl">
          <DialogHeader className="space-y-1">
            <div className="flex items-center gap-2">
              <Film className="text-accent-fg h-5 w-5" />
              <DialogTitle className="font-heading text-text text-base font-bold">
                Edit Title Details
              </DialogTitle>
            </div>
            <DialogDescription className="text-muted text-xs">
              Saving changes will automatically flag this title as{" "}
              <strong>Admin Locked</strong> (
              <code className="font-mono text-[11px]">
                is_admin_locked = true
              </code>
              ), preserving your edits against future batch imports.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEdit} className="mt-4 space-y-3">
            <div className="space-y-1">
              <label className="text-text-secondary text-xs font-medium">
                Canonical Title (Required)
              </label>
              <Input
                type="text"
                value={formFields.title}
                onChange={(e) =>
                  setFormFields({ ...formFields, title: e.target.value })
                }
                required
                className="border-border bg-surface-2 text-text rounded-xl text-xs"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-text-secondary text-xs font-medium">
                  English Title
                </label>
                <Input
                  type="text"
                  value={formFields.titleEnglish}
                  onChange={(e) =>
                    setFormFields({
                      ...formFields,
                      titleEnglish: e.target.value,
                    })
                  }
                  placeholder="Optional"
                  className="border-border bg-surface-2 text-text rounded-xl text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-text-secondary text-xs font-medium">
                  Native Title
                </label>
                <Input
                  type="text"
                  value={formFields.titleNative}
                  onChange={(e) =>
                    setFormFields({
                      ...formFields,
                      titleNative: e.target.value,
                    })
                  }
                  placeholder="Optional"
                  className="border-border bg-surface-2 text-text rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <label className="text-text-secondary text-xs font-medium">
                  Year
                </label>
                <Input
                  type="number"
                  value={formFields.year}
                  onChange={(e) =>
                    setFormFields({ ...formFields, year: e.target.value })
                  }
                  placeholder="e.g. 2024"
                  className="border-border bg-surface-2 text-text rounded-xl font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-text-secondary text-xs font-medium">
                  Season
                </label>
                <Input
                  type="text"
                  value={formFields.season}
                  onChange={(e) =>
                    setFormFields({ ...formFields, season: e.target.value })
                  }
                  placeholder="winter"
                  className="border-border bg-surface-2 text-text rounded-xl text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-text-secondary text-xs font-medium">
                  Episodes
                </label>
                <Input
                  type="number"
                  value={formFields.episodes}
                  onChange={(e) =>
                    setFormFields({ ...formFields, episodes: e.target.value })
                  }
                  placeholder="e.g. 12"
                  className="border-border bg-surface-2 text-text rounded-xl font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-text-secondary text-xs font-medium">
                  Chapters
                </label>
                <Input
                  type="number"
                  value={formFields.chapters}
                  onChange={(e) =>
                    setFormFields({ ...formFields, chapters: e.target.value })
                  }
                  placeholder="e.g. 100"
                  className="border-border bg-surface-2 text-text rounded-xl font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-text-secondary text-xs font-medium">
                Official YouTube Trailer ID
              </label>
              <Input
                type="text"
                value={formFields.trailerYoutubeId}
                onChange={(e) =>
                  setFormFields({
                    ...formFields,
                    trailerYoutubeId: e.target.value,
                  })
                }
                placeholder="e.g. dQw4w9WgXcQ"
                className="border-border bg-surface-2 text-text rounded-xl font-mono text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-text-secondary text-xs font-medium">
                Synopsis
              </label>
              <Textarea
                rows={4}
                value={formFields.synopsis}
                onChange={(e) =>
                  setFormFields({ ...formFields, synopsis: e.target.value })
                }
                placeholder="Title synopsis..."
                className="border-border bg-surface-2 text-text rounded-xl text-xs"
              />
            </div>

            <DialogFooter className="mt-4 flex gap-2 sm:justify-end">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditingTitle(null)}
                disabled={isSaving}
                className="rounded-full text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSaving || !formFields.title.trim()}
                className="rounded-full text-xs"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save & Lock Title"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
