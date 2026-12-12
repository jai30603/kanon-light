import { ImageResponse } from "next/og";
import { getTitleBySlug } from "@/features/catalog/queries";
import { getTitleVerdictSummary } from "@/features/ratings/queries";
import { isPlatformFeatureOn } from "@/features/platform/config";
import { getSiteUrl } from "@/features/seo/rules";
import { TASTE_CARD_THEMES } from "@/features/taste-card/themes";
import {
  buildShareCardModel,
  type ShareCardModel,
} from "@/components/share/share-card-model";
import { SCORE_LABEL } from "@/lib/verdict-config";
import { logger } from "@/lib/logger";
import { summaryToCounts } from "../title-community-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SIZE = { width: 1200, height: 630 };
const theme = TASTE_CARD_THEMES.midnight;

const notFound = () => new Response(null, { status: 404 });

/**
 * The picture a pasted title link unfolds into: title, Kanon Score and the
 * verdict mix. Type only, never a cover image and never a member's name.
 * 404 while the `sharePreviews` switch is off and for hidden titles.
 * Lives under /title (not /api) because robots.txt blocks /api for the
 * link-preview bots.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    if (!(await isPlatformFeatureOn("sharePreviews"))) return notFound();
    const { slug } = await params;
    const result = await getTitleBySlug(slug);
    if (!result) return notFound();
    const model = buildShareCardModel({
      title: result.title,
      distribution: summaryToCounts(
        await getTitleVerdictSummary(result.title.id)
      ),
      siteUrl: getSiteUrl(),
    });
    return new ImageResponse(
      <PreviewCard name={result.title.title} model={model} />,
      {
        ...SIZE,
        headers: {
          "Cache-Control":
            "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (err) {
    logger.warn("title share image failed", err);
    return notFound();
  }
}

function PreviewCard({ name, model }: { name: string; model: ShareCardModel }) {
  const accent = model.leans?.hex ?? theme.accent;
  const shown = name.length > 70 ? `${name.slice(0, 69).trimEnd()}…` : name;
  const fontSize = shown.length <= 18 ? 104 : shown.length <= 36 ? 80 : 60;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: "56px 64px",
        backgroundColor: theme.background,
        backgroundImage: `linear-gradient(135deg, ${accent}55 0%, ${theme.background} 60%)`,
        color: theme.textPrimary,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 28,
          color: theme.textSecondary,
        }}
      >
        <div style={{ display: "flex" }}>{model.meta.join(" · ")}</div>
        <div
          style={{ display: "flex", color: theme.accentText, fontWeight: 700 }}
        >
          KANON LIGHT
        </div>
      </div>

      <div
        style={{
          display: "flex",
          fontSize,
          fontWeight: 800,
          lineHeight: 1.05,
        }}
      >
        {shown}
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          {model.score === null ? (
            <div style={{ display: "flex", fontSize: 44, fontWeight: 700 }}>
              Be one of the first to judge it
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "baseline" }}>
              <div style={{ display: "flex", fontSize: 92, fontWeight: 800 }}>
                {model.score.toFixed(1)}
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: 30,
                  marginLeft: 16,
                  color: theme.textSecondary,
                }}
              >
                {`/10 ${SCORE_LABEL} · ${model.total} verdicts`}
              </div>
            </div>
          )}
          {model.leans && (
            <div
              style={{
                display: "flex",
                fontSize: 34,
                fontWeight: 700,
                color: accent,
                border: `3px solid ${accent}`,
                borderRadius: 999,
                padding: "10px 30px",
              }}
            >
              {`Members say: ${model.leans.label}`}
            </div>
          )}
        </div>
        <div
          style={{
            display: "flex",
            width: "100%",
            height: 18,
            marginTop: 26,
            borderRadius: 999,
            overflow: "hidden",
            backgroundColor: theme.border,
          }}
        >
          {model.rows
            .filter((r) => r.count > 0)
            .map((r) => (
              <div
                key={r.tier.level}
                style={{
                  display: "flex",
                  width: `${(r.count / model.total) * 100}%`,
                  backgroundColor: r.tier.hex,
                }}
              />
            ))}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 22,
            fontSize: 26,
            color: theme.textSecondary,
          }}
        >
          {`GOAT, Peak or Skip? Give your verdict${model.host ? ` on ${model.host}` : ""}`}
        </div>
      </div>
    </div>
  );
}
