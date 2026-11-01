"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  addTitleToCollectionAction,
  removeTitleFromCollectionAction,
} from "@/features/collections/actions";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { CreateCollectionDialog } from "./create-collection-dialog";
import {
  FolderPlus,
  Check,
  Plus,
  Loader2,
  Lock,
  Globe,
  BookmarkCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logger } from "@/lib/logger";

export interface UserCollectionItem {
  id: string;
  name: string;
  isPublic: boolean;
  hasTitle: boolean;
  itemCount: number;
}

export interface AddToCollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  titleId: string;
  titleName: string;
  collections: UserCollectionItem[];
}

export function AddToCollectionDialog({
  open,
  onOpenChange,
  titleId,
  titleName,
  collections: initialCollections,
}: AddToCollectionDialogProps) {
  const router = useRouter();
  const { requireAuth } = useRequireAuth();
  const [collections, setCollections] =
    React.useState<UserCollectionItem[]>(initialCollections);
  const [loadingId, setLoadingId] = React.useState<string | null>(null);
  const [showCreateDialog, setShowCreateDialog] = React.useState(false);

  const handleToggleTitle = (collection: UserCollectionItem) => {
    requireAuth(async () => {
      setLoadingId(collection.id);
      const willHave = !collection.hasTitle;

      // Optimistic UI
      setCollections((prev) =>
        prev.map((c) =>
          c.id === collection.id
            ? {
                ...c,
                hasTitle: willHave,
                itemCount: willHave
                  ? c.itemCount + 1
                  : Math.max(0, c.itemCount - 1),
              }
            : c
        )
      );

      try {
        if (willHave) {
          await addTitleToCollectionAction({
            collectionId: collection.id,
            titleId,
          });
        } else {
          await removeTitleFromCollectionAction({
            collectionId: collection.id,
            titleId,
          });
        }
        router.refresh();
      } catch (err) {
        logger.error("Toggle collection title error", err);
        // Rollback
        setCollections((prev) =>
          prev.map((c) =>
            c.id === collection.id
              ? {
                  ...c,
                  hasTitle: !willHave,
                  itemCount: willHave
                    ? Math.max(0, c.itemCount - 1)
                    : c.itemCount + 1,
                }
              : c
          )
        );
      } finally {
        setLoadingId(null);
      }
    });
  };

  const handleCreatedCollection = (newColId: string) => {
    requireAuth(async () => {
      // Automatically add this title to the newly created collection
      await addTitleToCollectionAction({
        collectionId: newColId,
        titleId,
      });
      router.refresh();
      onOpenChange(false);
    });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="border-border bg-surface max-w-sm p-5 sm:max-w-md">
          <DialogHeader className="border-border border-b pb-3 text-left">
            <DialogTitle className="font-heading text-text flex items-center gap-2 text-base font-bold">
              <BookmarkCheck className="text-accent-fg h-4 w-4" />
              <span>Add to Collection</span>
            </DialogTitle>
            <p className="text-muted truncate text-xs">
              Saving &ldquo;{titleName}&rdquo;
            </p>
          </DialogHeader>

          <div className="max-h-[320px] space-y-2 overflow-y-auto pt-2">
            {collections.length === 0 ? (
              <div className="text-muted space-y-3 py-6 text-center text-xs">
                <p>You haven&apos;t created any collections yet.</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowCreateDialog(true)}
                  className="bg-surface-2 border-border"
                >
                  <FolderPlus className="mr-1.5 h-3.5 w-3.5" />
                  <span>Create Your First Collection</span>
                </Button>
              </div>
            ) : (
              collections.map((col) => {
                const isLoading = loadingId === col.id;
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => handleToggleTitle(col)}
                    disabled={isLoading}
                    className={cn(
                      "hover:bg-surface-2 group border-border/60 flex w-full cursor-pointer items-center justify-between rounded-xl border p-3 text-left transition-colors",
                      col.hasTitle && "border-primary/40 bg-primary/5"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={cn(
                          "border-border flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs transition-colors",
                          col.hasTitle
                            ? "border-primary bg-primary text-primary-foreground"
                            : "bg-surface-2 text-muted group-hover:border-accent-fg/60"
                        )}
                      >
                        {isLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : col.hasTitle ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "truncate text-xs font-semibold",
                              col.hasTitle
                                ? "text-accent-fg"
                                : "text-text group-hover:text-accent-fg"
                            )}
                          >
                            {col.name}
                          </span>
                          {col.isPublic ? (
                            <Globe className="text-muted h-3 w-3 shrink-0" />
                          ) : (
                            <Lock className="text-muted h-3 w-3 shrink-0" />
                          )}
                        </div>
                        <span className="text-muted block font-mono text-[10px]">
                          {col.itemCount}{" "}
                          {col.itemCount === 1 ? "title" : "titles"}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {collections.length > 0 && (
            <div className="border-border/60 border-t pt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCreateDialog(true)}
                className="w-full justify-center text-xs"
              >
                <FolderPlus className="mr-1.5 h-3.5 w-3.5" />
                <span>Create New Collection</span>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <CreateCollectionDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        defaultTitleId={titleId}
        onSuccess={handleCreatedCollection}
      />
    </>
  );
}
