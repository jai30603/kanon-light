"use client";

import * as React from "react";
import Link from "next/link";
import {
  Lock,
  Check,
  ArrowUp,
  ArrowDown,
  X,
  Sparkles,
  ChevronLeft,
} from "lucide-react";
import { BadgeIcon } from "@/components/badges/badge-icon";
import { Button } from "@/components/ui/button";
import { setFeaturedBadgesAction } from "@/features/badges/actions";
import type { BadgeKey, BadgeDefinition } from "@/features/badges/definitions";

export interface BadgeItemView extends BadgeDefinition {
  isEarned: boolean;
  earnedAt?: Date | null;
  featuredPosition?: number | null;
}

interface BadgesClientViewProps {
  badges: BadgeItemView[];
  initialFeaturedKeys: BadgeKey[];
  username: string;
}

export function BadgesClientView({
  badges,
  initialFeaturedKeys,
  username,
}: BadgesClientViewProps) {
  const [featuredKeys, setFeaturedKeys] =
    React.useState<BadgeKey[]>(initialFeaturedKeys);
  const [isSaving, setIsSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const hasUnsavedChanges =
    featuredKeys.length !== initialFeaturedKeys.length ||
    featuredKeys.some((k, i) => k !== initialFeaturedKeys[i]);

  const earnedBadges = badges.filter((b) => b.isEarned);
  const lockedBadges = badges.filter((b) => !b.isEarned);

  // Toggle or add badge to featured list
  const handleToggleFeature = (key: BadgeKey) => {
    setFeedback(null);
    if (featuredKeys.includes(key)) {
      setFeaturedKeys(featuredKeys.filter((k) => k !== key));
    } else {
      if (featuredKeys.length >= 3) {
        setFeedback({
          type: "error",
          message: "You can feature at most 3 badges. Remove one to add this.",
        });
        return;
      }
      setFeaturedKeys([...featuredKeys, key]);
    }
  };

  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    const next = [...featuredKeys];
    const temp = next[index - 1];
    next[index - 1] = next[index];
    next[index] = temp;
    setFeaturedKeys(next);
  };

  const handleMoveDown = (index: number) => {
    if (index >= featuredKeys.length - 1) return;
    const next = [...featuredKeys];
    const temp = next[index + 1];
    next[index + 1] = next[index];
    next[index] = temp;
    setFeaturedKeys(next);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setFeedback(null);
    try {
      const res = await setFeaturedBadgesAction({ badgeKeys: featuredKeys });
      if (res.success) {
        setFeedback({
          type: "success",
          message: "Featured badges updated successfully.",
        });
      } else {
        setFeedback({
          type: "error",
          message: res.error || "Failed to update featured badges.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        message: "An unexpected error occurred while saving.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const badgeMap = React.useMemo(() => {
    const map = new Map<BadgeKey, BadgeItemView>();
    for (const b of badges) {
      map.set(b.key, b);
    }
    return map;
  }, [badges]);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-4 py-8 sm:px-6">
      {/* Top Breadcrumb & Header */}
      <div className="space-y-3">
        <Link
          href={`/u/${username}`}
          className="text-muted hover:text-accent-fg inline-flex items-center gap-1 font-mono text-xs transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Back to Profile</span>
        </Link>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-text text-2xl font-bold tracking-tight sm:text-3xl">
              Badges
            </h1>
            <p className="text-text-secondary text-sm">
              Milestone achievements earned through your activity across Kanon
              Light.
            </p>
          </div>
          {hasUnsavedChanges && (
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="bg-primary hover:bg-primary-hover text-primary-foreground rounded-full text-base font-bold shadow-xs md:text-sm"
            >
              {isSaving ? "Saving..." : "Save Featured Badges"}
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl border p-3.5 text-sm font-medium ${
            feedback.type === "success"
              ? "bg-accent-soft border-border text-accent-fg"
              : "bg-surface-2 border-border text-text"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Featured Shelf */}
      <section className="glass rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs">
        <div className="flex items-center justify-between pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="text-accent-fg h-4 w-4" />
            <h2 className="text-text font-mono text-sm font-bold tracking-wider uppercase">
              Featured on Profile ({featuredKeys.length}/3)
            </h2>
          </div>
          <span className="text-muted font-mono text-xs">
            Display order: 1 to 3
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((slotIndex) => {
            const key = featuredKeys[slotIndex];
            const badge = key ? badgeMap.get(key) : null;

            if (!badge) {
              return (
                <div
                  key={`empty-${slotIndex}`}
                  className="border-border/60 bg-surface-2/40 flex flex-col items-center justify-center rounded-xl border border-dashed p-4 text-center"
                >
                  <span className="text-muted font-mono text-xs">
                    Slot {slotIndex + 1} Empty
                  </span>
                  <span className="text-muted/80 mt-0.5 text-[11px]">
                    Select an earned badge below
                  </span>
                </div>
              );
            }

            return (
              <div
                key={badge.key}
                className="bg-surface-2 border-border relative flex flex-col justify-between rounded-xl border p-3.5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="bg-accent-soft border-border/80 text-accent-fg flex h-8 w-8 items-center justify-center rounded-lg border">
                      <BadgeIcon name={badge.icon} className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-text text-sm font-bold">
                        {badge.name}
                      </div>
                      <div className="text-accent-fg font-mono text-[10px] font-semibold uppercase">
                        Position {slotIndex + 1}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleFeature(badge.key)}
                    className="text-muted hover:text-text p-1 transition-colors"
                    title="Remove from featured"
                    aria-label={`Remove ${badge.name} from featured`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="border-border/40 mt-3 flex items-center justify-end gap-1 border-t pt-2">
                  <button
                    type="button"
                    disabled={slotIndex === 0}
                    onClick={() => handleMoveUp(slotIndex)}
                    className="text-muted hover:text-text p-1 disabled:opacity-30"
                    title="Move earlier"
                    aria-label="Move earlier"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={slotIndex === featuredKeys.length - 1}
                    onClick={() => handleMoveDown(slotIndex)}
                    className="text-muted hover:text-text p-1 disabled:opacity-30"
                    title="Move later"
                    aria-label="Move later"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Earned Badges Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-text text-lg font-bold">
            Earned Badges ({earnedBadges.length})
          </h2>
          <span className="text-muted text-xs">
            Click to feature or unfeature on your profile
          </span>
        </div>

        {earnedBadges.length === 0 ? (
          <div className="glass rounded-[var(--radius-card)] border p-8 text-center shadow-[inset_0_1px_0_var(--glass-highlight)]">
            <p className="text-text-secondary text-sm">
              You haven&apos;t earned any badges yet. Rate titles, write
              reviews, and build public collections to unlock your first
              milestones!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {earnedBadges.map((badge) => {
              const isFeatured = featuredKeys.includes(badge.key);
              const pos = isFeatured
                ? featuredKeys.indexOf(badge.key) + 1
                : null;

              return (
                <div
                  key={badge.key}
                  className={`bg-surface border-border flex flex-col justify-between rounded-xl border p-4 shadow-xs transition-all ${
                    isFeatured ? "ring-border ring-1" : ""
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="bg-accent-soft border-border text-accent-fg flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
                      <BadgeIcon name={badge.icon} className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-text text-sm font-bold">
                          {badge.name}
                        </span>
                        {isFeatured && (
                          <span className="bg-accent-soft text-accent-fg rounded px-1.5 py-0.5 font-mono text-[10px] font-bold">
                            Slot {pos}
                          </span>
                        )}
                      </div>
                      <p className="text-text-secondary text-xs leading-relaxed">
                        {badge.description}
                      </p>
                      {badge.earnedAt && (
                        <div className="text-muted pt-0.5 font-mono text-[11px]">
                          Earned{" "}
                          {new Date(badge.earnedAt).toLocaleDateString(
                            "en-US",
                            {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            }
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="border-border/40 mt-3 flex items-center justify-end border-t pt-2.5">
                    <Button
                      type="button"
                      variant={isFeatured ? "outline" : "default"}
                      size="sm"
                      onClick={() => handleToggleFeature(badge.key)}
                      className={`rounded-full text-xs font-semibold ${
                        isFeatured
                          ? "border-border text-text hover:bg-surface-2"
                          : "bg-surface-2 hover:bg-accent-soft hover:text-accent-fg text-text"
                      }`}
                    >
                      {isFeatured ? (
                        <>
                          <Check className="mr-1 h-3 w-3" />
                          <span>Featured</span>
                        </>
                      ) : (
                        <span>Feature Badge</span>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Locked Badges Section */}
      {lockedBadges.length > 0 && (
        <section className="border-border space-y-4 border-t pt-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-text text-lg font-bold">
              Locked Milestones ({lockedBadges.length})
            </h2>
            <span className="text-muted text-xs">
              Complete the requirements to earn
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {lockedBadges.map((badge) => (
              <div
                key={badge.key}
                className="bg-surface/60 border-border/60 flex items-start gap-3 rounded-xl border p-4 opacity-75"
              >
                <div className="bg-surface-2 border-border text-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
                  <Lock className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-text text-sm font-bold">
                    {badge.name}
                  </div>
                  <p className="text-muted text-xs leading-relaxed">
                    {badge.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
