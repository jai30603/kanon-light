"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import type { Title } from "@/lib/types";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { TitleRow } from "@/components/ui/title-row";
import { EmptyState } from "@/components/ui/empty-state";

export interface TrendingFormatTabsProps {
  all: Title[];
  anime: Title[];
  manga: Title[];
  manhwa: Title[];
  novel: Title[];
}

interface FormatTabConfig {
  value: "all" | "anime" | "manga" | "manhwa" | "novel";
  label: string;
  subtitle: string;
  browseHref: string;
  items: Title[];
}

export function TrendingFormatTabs({
  all,
  anime,
  manga,
  manhwa,
  novel,
}: TrendingFormatTabsProps) {
  const tabs: FormatTabConfig[] = [
    {
      value: "all",
      label: "All",
      subtitle: "Most popular canonical releases across all formats",
      browseHref: "/browse?sort=popularity",
      items: all,
    },
    {
      value: "anime",
      label: "Anime",
      subtitle: "Top-ranked animated series and films",
      browseHref: "/browse?type=anime&sort=popularity",
      items: anime,
    },
    {
      value: "manga",
      label: "Manga",
      subtitle: "Popular serialized Japanese manga",
      browseHref: "/browse?type=manga&sort=popularity",
      items: manga,
    },
    {
      value: "manhwa",
      label: "Manhwa",
      subtitle: "High-octane webtoons and serialized stories",
      browseHref: "/browse?type=manhwa&sort=popularity",
      items: manhwa,
    },
    {
      value: "novel",
      label: "Novel",
      subtitle: "Light novels and canonical prose releases",
      browseHref: "/browse?type=novel&sort=popularity",
      items: novel,
    },
  ];

  return (
    <section aria-labelledby="trending-by-format-heading" className="space-y-4">
      <Tabs defaultValue="all" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="text-accent-fg text-xs font-bold tracking-widest uppercase">
              Browse by Medium
            </span>
            <h2
              id="trending-by-format-heading"
              className="font-heading text-text text-2xl font-black tracking-tight"
            >
              Trending by Format
            </h2>
          </div>

          <TabsList
            aria-label="Filter trending titles by format"
            className="h-11 sm:h-10"
          >
            {tabs.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="min-h-9 px-3.5 sm:min-h-8"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {tabs.map((tab) => (
          <TabsContent key={tab.value} value={tab.value} className="mt-0">
            {tab.items.length > 0 ? (
              <TitleRow
                title={`Trending ${tab.value === "all" ? "Now" : tab.label}`}
                subtitle={tab.subtitle}
                items={tab.items}
                action={
                  <Link
                    href={tab.browseHref}
                    className="text-accent-fg inline-flex min-h-11 items-center text-xs font-semibold hover:underline sm:min-h-0"
                  >
                    View All
                  </Link>
                }
              />
            ) : (
              <EmptyState
                variant="compact"
                icon={BookOpen}
                title={`No ${tab.label.toLowerCase()} titles available`}
                description="Explore the full catalog to browse all published releases."
                action={
                  <Link
                    href={tab.browseHref}
                    className="text-accent-fg inline-flex min-h-11 items-center text-xs font-semibold hover:underline sm:min-h-0"
                  >
                    Open in Browse →
                  </Link>
                }
              />
            )}
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
}
