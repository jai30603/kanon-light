"use client";

import * as React from "react";
import type { Title } from "@/lib/types";
import type { VerdictDistribution } from "@/components/ui/verdict-meter";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { BrandLogo } from "@/components/ui/brand-logo";
import { BrandMark } from "@/components/ui/brand-mark";
import { getSiteUrl } from "@/features/seo/rules";
import {
  SCORE_LABEL,
  communityScore,
  VERDICT_CONFIG,
  listVerdictsInOrder,
  tierForScore,
  type VerdictLevel,
  type VerdictTier,
} from "@/lib/verdict-config";
import { cleanFormat } from "@/app/title/[slug]/hero-facts";
import { cn } from "@/lib/utils";

export interface VerdictExportData {
  title: Title;
  distribution: VerdictDistribution;
  /** The viewer's own verdict (1..6). Shown as "My verdict" when set. */
  myVerdict?: number | null;
}

const TYPE_LABEL: Record<Title["type"], string> = {
  anime: "Anime",
  manga: "Manga",
  manhwa: "Manhwa",
  novel: "Novel",
};

export interface ShareCardModel {
  score: number | null;
  total: number;
  leans: VerdictTier | null;
  /** Best first, with whole-number percentages. */
  rows: { tier: VerdictTier; count: number; percent: number }[];
  mine: VerdictTier | null;
  meta: string[];
  host: string | null;
}

/** Everything a share card shows, worked out once (and unit tested). */
export function buildShareCardModel({
  title,
  distribution,
  myVerdict,
}: VerdictExportData): ShareCardModel {
  const tiers = listVerdictsInOrder("best");
  const total = tiers.reduce((n, t) => n + (distribution[t.level] || 0), 0);
  const score = communityScore(distribution);
  const rows = tiers.map((tier) => {
    const count = distribution[tier.level] || 0;
    return {
      tier,
      count,
      percent: total > 0 ? Math.round((count / total) * 100) : 0,
    };
  });
  const meta = [TYPE_LABEL[title.type]];
  if (title.year) meta.push(String(title.year));
  const format = cleanFormat(title.format);
  if (format && format !== TYPE_LABEL[title.type]) meta.push(format);
  if (title.studiosOrAuthors?.[0]) meta.push(title.studiosOrAuthors[0]);
  return {
    score,
    total,
    leans: score === null ? null : tierForScore(score),
    rows,
    mine: myVerdict
      ? (VERDICT_CONFIG[myVerdict as VerdictLevel] ?? null)
      : null,
    meta,
    host: shareHost(getSiteUrl()),
  };
}

/** Host for the footer: only a real site, never localhost or a dev URL. */
export function shareHost(siteUrl: string | null): string | null {
  if (!siteUrl) return null;
  try {
    const host = new URL(siteUrl).host;
    if (/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(host)) return null;
    return host.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div
        className="absolute -top-[20%] -left-[25%] h-[70%] w-[90%] rounded-full opacity-40 blur-[120px]"
        style={{ background: "var(--primary)" }}
      />
      <div
        className="absolute -right-[30%] -bottom-[15%] h-[60%] w-[90%] rounded-full opacity-35 blur-[140px]"
        style={{ background: "var(--violet)" }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, transparent 0%, var(--background) 92%)",
        }}
      />
    </div>
  );
}

function Cover({ title, className }: { title: Title; className: string }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[32px] border-2",
        className
      )}
      style={{
        borderColor: "var(--border-strong)",
        boxShadow: "0 40px 90px -20px rgba(0, 0, 0, 0.75)",
      }}
    >
      <GeneratedCover
        id={title.id}
        title={title.title}
        type={title.type}
        year={title.year}
        format={title.format}
        size="lg"
        aspectRatio="poster"
        showTypeBadge={false}
        showDetails={false}
        className="h-full w-full"
      />
    </div>
  );
}

function ScoreBlock({ model, big }: { model: ShareCardModel; big: boolean }) {
  if (model.score === null) {
    return (
      <div className="flex items-center gap-6">
        <BrandMark size={big ? 96 : 72} variant="dark" title="" />
        <div>
          <p
            className={cn(
              "font-heading text-text font-black",
              big ? "text-7xl" : "text-5xl"
            )}
          >
            Not scored yet
          </p>
          <p
            className={cn(
              "text-text-secondary mt-2",
              big ? "text-3xl" : "text-2xl"
            )}
          >
            {SCORE_LABEL} after 3 verdicts
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-7">
      <BrandMark size={big ? 120 : 88} variant="dark" title="" />
      <div>
        <p className="flex items-baseline gap-3 leading-none">
          <span
            className={cn(
              "font-heading text-text font-black tabular-nums",
              big ? "text-[168px]" : "text-[120px]"
            )}
          >
            {model.score.toFixed(1)}
          </span>
          <span
            className={cn(
              "text-text-secondary font-bold",
              big ? "text-5xl" : "text-4xl"
            )}
          >
            /10
          </span>
        </p>
        <p
          className={cn(
            "text-text-secondary mt-3 flex items-center gap-4",
            big ? "text-3xl" : "text-2xl"
          )}
        >
          <span>
            {SCORE_LABEL} · {model.total.toLocaleString()}{" "}
            {model.total === 1 ? "verdict" : "verdicts"}
          </span>
        </p>
        {model.leans && (
          <span
            className={cn(
              "mt-5 inline-flex items-center rounded-full border-2 font-bold",
              model.leans.chipClass,
              big ? "px-6 py-2 text-3xl" : "px-5 py-1.5 text-2xl"
            )}
          >
            Members say: {model.leans.label}
          </span>
        )}
      </div>
    </div>
  );
}

function Distribution({ model, big }: { model: ShareCardModel; big: boolean }) {
  return (
    <div className="space-y-6">
      <div
        className={cn(
          "flex w-full overflow-hidden rounded-full",
          big ? "h-7" : "h-6"
        )}
        style={{ background: "var(--surface-2)" }}
      >
        {model.total > 0 &&
          model.rows
            .filter((r) => r.count > 0)
            .map((r) => (
              <div
                key={r.tier.level}
                style={{
                  width: `${(r.count / model.total) * 100}%`,
                  background: r.tier.colorVar,
                }}
              />
            ))}
      </div>
      <div className="grid grid-cols-3 gap-x-8 gap-y-4">
        {model.rows.map((r) => (
          <div
            key={r.tier.level}
            className={cn(
              "flex items-center justify-between",
              big ? "text-3xl" : "text-2xl"
            )}
          >
            <span className="text-text-soft flex items-center gap-3 font-semibold">
              <span
                className={cn("rounded-full", big ? "h-5 w-5" : "h-4 w-4")}
                style={{ background: r.tier.colorVar }}
              />
              {r.tier.label}
            </span>
            <span className="text-text font-bold tabular-nums">
              {r.percent}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MyVerdict({ tier, big }: { tier: VerdictTier; big: boolean }) {
  const Icon = tier.icon;
  return (
    <div
      className={cn(
        "flex items-center gap-6 rounded-[28px] border-2",
        big ? "px-9 py-7" : "px-7 py-5"
      )}
      style={{
        borderColor: tier.colorVar,
        background: "var(--surface)",
      }}
    >
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-2xl",
          big ? "h-20 w-20" : "h-16 w-16"
        )}
        style={{ background: tier.colorVar }}
      >
        <Icon
          aria-hidden="true"
          className={big ? "h-11 w-11" : "h-9 w-9"}
          style={{ color: "var(--background)" }}
        />
      </span>
      <div>
        <p
          className={cn(
            "text-text-secondary font-semibold tracking-[0.2em] uppercase",
            big ? "text-2xl" : "text-xl"
          )}
        >
          My verdict
        </p>
        <p
          className={cn(
            "font-heading font-black",
            tier.textClass,
            big ? "text-7xl" : "text-5xl"
          )}
        >
          {tier.label}
        </p>
      </div>
    </div>
  );
}

function Footer({ host, big }: { host: string | null; big: boolean }) {
  return (
    <div
      className={cn(
        "border-border text-text-secondary relative flex items-center justify-between border-t",
        big ? "pt-9 text-3xl" : "pt-7 text-2xl"
      )}
    >
      <span>Rate it on Kanon Light</span>
      <span className="text-accent-fg font-bold">
        {host ?? "Anime · Manga · Manhwa · Novels"}
      </span>
    </div>
  );
}

/** 9:16 story card (1080 x 1920). Generated cover only, never a real poster. */
export const StoryExportCard = React.forwardRef<
  HTMLDivElement,
  VerdictExportData
>((props, ref) => {
  const model = buildShareCardModel(props);
  const { title } = props;
  return (
    <div
      ref={ref}
      style={{ width: "1080px", height: "1920px" }}
      className="export-theme bg-background text-text relative flex flex-col overflow-hidden px-20 pt-20 pb-16 font-sans select-none"
    >
      <Backdrop />
      <div className="relative flex items-center justify-between">
        <BrandLogo size="lg" markVariant="dark" />
        <span className="border-border-strong text-text-soft rounded-full border-2 px-6 py-2 text-2xl font-bold tracking-[0.2em] uppercase">
          {TYPE_LABEL[title.type]}
        </span>
      </div>

      <div className="relative mt-14 flex flex-col items-center text-center">
        <Cover
          title={title}
          className={model.mine ? "h-[560px] w-[392px]" : "h-[720px] w-[504px]"}
        />
        <h1 className="font-heading text-text mt-12 line-clamp-2 max-w-[920px] text-[76px] leading-[1.05] font-black tracking-tight">
          {title.title}
        </h1>
        <p className="text-text-secondary mt-5 text-3xl">
          {model.meta.join("  ·  ")}
        </p>
      </div>

      <div className="relative mt-auto space-y-10">
        <ScoreBlock model={model} big />
        {model.total > 0 && <Distribution model={model} big />}
        {model.mine && <MyVerdict tier={model.mine} big />}
        <Footer host={model.host} big />
      </div>
    </div>
  );
});
StoryExportCard.displayName = "StoryExportCard";

/** 4:5 feed card (1080 x 1350). Generated cover only, never a real poster. */
export const PostExportCard = React.forwardRef<
  HTMLDivElement,
  VerdictExportData
>((props, ref) => {
  const model = buildShareCardModel(props);
  const { title } = props;
  return (
    <div
      ref={ref}
      style={{ width: "1080px", height: "1350px" }}
      className="export-theme bg-background text-text relative flex flex-col overflow-hidden p-16 font-sans select-none"
    >
      <Backdrop />
      <div className="relative flex items-center justify-between">
        <BrandLogo size="lg" markVariant="dark" />
        <span className="border-border-strong text-text-soft rounded-full border-2 px-5 py-1.5 text-xl font-bold tracking-[0.2em] uppercase">
          {TYPE_LABEL[title.type]}
        </span>
      </div>

      <div className="relative mt-12 flex gap-12">
        <Cover title={title} className="h-[520px] w-[364px] shrink-0" />
        <div className="flex min-w-0 flex-col justify-center gap-8">
          <div>
            <h1 className="font-heading text-text line-clamp-3 text-6xl leading-[1.05] font-black tracking-tight">
              {title.title}
            </h1>
            <p className="text-text-secondary mt-4 text-2xl">
              {model.meta.join("  ·  ")}
            </p>
          </div>
          {model.mine && <MyVerdict tier={model.mine} big={false} />}
        </div>
      </div>

      <div className="relative mt-auto space-y-8">
        <ScoreBlock model={model} big={false} />
        {model.total > 0 && <Distribution model={model} big={false} />}
        <Footer host={model.host} big={false} />
      </div>
    </div>
  );
});
PostExportCard.displayName = "PostExportCard";
