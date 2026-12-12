"use client";

import * as React from "react";
import type { Title } from "@/lib/types";
import { BrandLogo } from "@/components/ui/brand-logo";
import { BrandMark } from "@/components/ui/brand-mark";
import { SCORE_LABEL, type VerdictTier } from "@/lib/verdict-config";
import { cn } from "@/lib/utils";
import {
  buildShareCardModel,
  type ShareCardInput,
  type ShareCardModel,
} from "./share-card-model";
import { QrCode } from "./qr-code";

export type VerdictExportData = ShareCardInput;

/** Tint of a colour for glows and fills (works with CSS variables). */
function tint(color: string, percent: number): string {
  return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
}

/** Lettering size: the longest word must fit, then the whole title. */
function titleSize(name: string, big: boolean, tight: boolean): number {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length), 1);
  const [width, max, min] = big
    ? [820, tight ? 136 : 190, tight ? 64 : 72]
    : [340, 96, 36];
  const byWord = width / (longest * 0.82);
  const byLength = max * Math.min(1, Math.sqrt(16 / name.length));
  return Math.round(Math.max(min, Math.min(max, byWord, byLength)));
}

function Backdrop({ accent }: { accent: string }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div
        className="absolute -top-[18%] -left-[20%] h-[65%] w-[95%] rounded-full blur-[130px]"
        style={{ background: tint(accent, 55) }}
      />
      <div
        className="absolute -right-[30%] -bottom-[20%] h-[55%] w-[90%] rounded-full blur-[150px]"
        style={{ background: tint("var(--violet)", 35) }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, transparent 0%, var(--background) 85%)",
        }}
      />
    </div>
  );
}

/**
 * The card's own poster: big title lettering on a gradient in the card's
 * colour. Built from type, never from a real cover image.
 */
export function SharePoster({
  title,
  model,
  big,
  className,
}: {
  title: Title;
  model: ShareCardModel;
  big: boolean;
  className?: string;
}) {
  const accent = model.accent;
  return (
    <div
      className={cn(
        "relative flex flex-col justify-between overflow-hidden rounded-[36px]",
        big ? "p-12" : "p-9",
        className
      )}
      style={{
        background: `linear-gradient(155deg, ${accent} 0%, ${tint(accent, 45)} 45%, var(--surface) 100%)`,
        backgroundColor: "var(--surface)",
        boxShadow: `0 40px 100px -24px ${tint(accent, 55)}, 0 0 0 2px ${tint(accent, 60)}`,
      }}
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 200 300"
        preserveAspectRatio="xMidYMid slice"
      >
        {[40, 70, 100, 130, 160].map((r) => (
          <circle
            key={r}
            cx="170"
            cy="40"
            r={r}
            fill="none"
            style={{ stroke: "var(--background)" }}
            strokeOpacity={0.12}
            strokeWidth={1.2}
          />
        ))}
      </svg>
      <div
        className={cn(
          "relative flex items-center justify-between font-bold tracking-[0.25em] uppercase",
          big ? "text-2xl" : "text-xl"
        )}
        style={{ color: "var(--background)" }}
      >
        <span>{model.typeLabel}</span>
        {title.year ? <span>{title.year}</span> : null}
      </div>
      <p
        className="font-heading text-text relative line-clamp-6 leading-[0.98] font-black tracking-tight break-words uppercase"
        style={{ fontSize: titleSize(title.title, big, Boolean(model.quote)) }}
      >
        {title.title}
      </p>
    </div>
  );
}

function VerdictHero({
  model,
  mine,
  big,
}: {
  model: ShareCardModel;
  mine: VerdictTier;
  big: boolean;
}) {
  const Icon = mine.icon;
  return (
    <div>
      <p
        className={cn(
          "text-text-soft font-semibold",
          big ? "text-3xl" : "text-2xl"
        )}
      >
        {model.username ? `@${model.username}'s verdict` : "My verdict"}
      </p>
      <p
        className={cn(
          "font-heading mt-2 flex items-center gap-5 leading-none font-black",
          big ? "text-[132px]" : "text-[96px]"
        )}
        style={{ color: mine.colorVar }}
      >
        <Icon
          aria-hidden="true"
          className={big ? "h-24 w-24" : "h-[72px] w-[72px]"}
          strokeWidth={2.5}
        />
        {mine.label}
      </p>
    </div>
  );
}

function HotTakeLine({ model, big }: { model: ShareCardModel; big: boolean }) {
  if (!model.hotTake) return null;
  const { mine, members } = model.hotTake;
  return (
    <div
      className={cn(
        "inline-flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[28px] border-2 font-bold",
        big ? "px-7 py-3 text-3xl" : "px-6 py-2.5 text-2xl"
      )}
      style={{
        borderColor: tint("var(--danger)", 70),
        background: tint("var(--danger)", 14),
      }}
    >
      <span className="text-text">Hot take</span>
      <span className="text-text-secondary font-semibold">
        I say <span style={{ color: mine.colorVar }}>{mine.label}</span>,
        members say{" "}
        <span style={{ color: members.colorVar }}>{members.label}</span>
      </span>
    </div>
  );
}

function Quote({ text, big }: { text: string; big: boolean }) {
  return (
    <blockquote
      className={cn(
        "text-text border-l-[6px] pl-7 leading-snug font-medium italic",
        big ? "text-4xl" : "text-[28px]"
      )}
      style={{ borderColor: "var(--border-strong)" }}
    >
      “{text}”
    </blockquote>
  );
}

function Community({ model, big }: { model: ShareCardModel; big: boolean }) {
  return (
    <div
      className={cn(
        "border-border space-y-5 rounded-[32px] border-2",
        big ? "p-9" : "p-7"
      )}
      style={{ background: tint("var(--surface)", 85) }}
    >
      <div className="flex items-center gap-6">
        <BrandMark size={big ? 84 : 68} variant="dark" title="" />
        {model.score === null ? (
          <div>
            <p
              className={cn(
                "font-heading text-text font-black",
                big ? "text-5xl" : "text-4xl"
              )}
            >
              Not scored yet
            </p>
            <p
              className={cn(
                "text-text-secondary",
                big ? "text-2xl" : "text-xl"
              )}
            >
              {SCORE_LABEL} after 3 verdicts
            </p>
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-between gap-6">
            <div>
              <p className="flex items-baseline gap-2 leading-none">
                <span
                  className={cn(
                    "font-heading text-text font-black tabular-nums",
                    big ? "text-[88px]" : "text-[72px]"
                  )}
                >
                  {model.score.toFixed(1)}
                </span>
                <span
                  className={cn(
                    "text-text-secondary font-bold",
                    big ? "text-3xl" : "text-2xl"
                  )}
                >
                  /10
                </span>
              </p>
              <p
                className={cn(
                  "text-text-secondary mt-2",
                  big ? "text-2xl" : "text-xl"
                )}
              >
                {SCORE_LABEL} · {model.total.toLocaleString()}{" "}
                {model.total === 1 ? "verdict" : "verdicts"}
              </p>
            </div>
            {model.leans && (
              <span
                className={cn(
                  "rounded-full border-2 font-bold whitespace-nowrap",
                  model.leans.chipClass,
                  big ? "px-6 py-2 text-2xl" : "px-5 py-1.5 text-xl"
                )}
              >
                Members say: {model.leans.label}
              </span>
            )}
          </div>
        )}
      </div>
      {model.total > 0 && (
        <>
          <div
            className={cn(
              "flex w-full overflow-hidden rounded-full",
              big ? "h-6" : "h-5"
            )}
            style={{ background: "var(--surface-2)" }}
          >
            {model.rows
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
          <div className="grid grid-cols-3 gap-x-8 gap-y-3">
            {model.rows.map((r) => (
              <div
                key={r.tier.level}
                className={cn(
                  "flex items-center justify-between",
                  big ? "text-2xl" : "text-xl"
                )}
              >
                <span className="text-text-soft flex items-center gap-3 font-semibold">
                  <span
                    className={cn(
                      "rounded-full",
                      big ? "h-4 w-4" : "h-3.5 w-3.5"
                    )}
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
        </>
      )}
    </div>
  );
}

function Footer({
  model,
  big,
  withQr,
}: {
  model: ShareCardModel;
  big: boolean;
  withQr: boolean;
}) {
  const qrUrl = withQr ? model.shareUrl : null;
  return (
    <div className="flex items-center justify-between gap-8">
      <div className="space-y-2">
        <BrandLogo size="lg" markVariant="dark" />
        <p className={cn("text-text-secondary", big ? "text-3xl" : "text-2xl")}>
          {qrUrl ? "Scan to give your verdict" : "Give your verdict"}
        </p>
        <p
          className={cn(
            "text-accent-fg font-bold",
            big ? "text-3xl" : "text-2xl"
          )}
        >
          {model.host ?? "Anime · Manga · Manhwa · Novels"}
        </p>
      </div>
      {qrUrl && <QrCode text={qrUrl} pixels={big ? 200 : 160} />}
    </div>
  );
}

/** 9:16 story card (1080 x 1920). Generated poster only, never a real cover. */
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
      className="export-theme bg-background text-text relative flex flex-col gap-10 overflow-hidden p-20 font-sans select-none"
    >
      <Backdrop accent={model.accent} />

      <SharePoster title={title} model={model} big className="min-h-0 flex-1" />

      <div className="relative space-y-8">
        {model.mine ? (
          <VerdictHero model={model} mine={model.mine} big />
        ) : (
          <p className="font-heading text-text text-[84px] leading-none font-black">
            What&apos;s your verdict?
          </p>
        )}
        <HotTakeLine model={model} big />
        {model.quote && <Quote text={model.quote} big />}
        <Community model={model} big />
      </div>

      <div className="relative">
        <Footer model={model} big withQr />
      </div>
    </div>
  );
});
StoryExportCard.displayName = "StoryExportCard";

/** 4:5 feed card (1080 x 1350). Generated poster only, never a real cover. */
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
      className="export-theme bg-background text-text relative flex flex-col gap-8 overflow-hidden p-16 font-sans select-none"
    >
      <Backdrop accent={model.accent} />

      <div className="relative flex gap-10">
        <SharePoster
          title={title}
          model={model}
          big={false}
          className="h-[640px] w-[427px] shrink-0"
        />
        <div className="flex min-w-0 flex-col justify-center gap-6">
          {model.mine ? (
            <VerdictHero model={model} mine={model.mine} big={false} />
          ) : (
            <p className="font-heading text-text text-[76px] leading-none font-black">
              What&apos;s your verdict?
            </p>
          )}
          <p className="text-text-secondary text-2xl">
            {model.meta.join(" · ")}
          </p>
          <HotTakeLine model={model} big={false} />
          {model.quote && <Quote text={model.quote} big={false} />}
        </div>
      </div>

      <div className="relative mt-auto space-y-8">
        <Community model={model} big={false} />
        <Footer model={model} big={false} withQr={false} />
      </div>
    </div>
  );
});
PostExportCard.displayName = "PostExportCard";
