import { ImageResponse } from "next/og";
import { getPublicTasteCard } from "@/features/taste-card/public";
import { getTasteTitle } from "@/features/taste-card/taste-title";
import { TASTE_CARD_THEMES } from "@/features/taste-card/themes";

export const runtime = "nodejs";
export const revalidate = 3600;

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

// Fixed Midnight theme colors from themes.ts (no CSS variables, no runtime theme switching)
const theme = TASTE_CARD_THEMES.midnight;

/**
 * OpenGraph dynamic preview image for /u/[username]/card.
 *
 * NOTE ON FONTS: Satori / next/og renders using default system sans-serif fonts
 * to strictly adhere to the project constraint: NO network font fetches during OG generation.
 */
export default async function Image({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const cleanUsername = decodeURIComponent(username).toLowerCase().trim();

  // Load public card data (null if ineligible, missing, private, or suspended)
  const publicCard = await getPublicTasteCard(cleanUsername);

  // If not eligible, return a generic Kanon Light image (prevents existence oracle and failed unfurls)
  if (!publicCard) {
    return new ImageResponse(
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          backgroundColor: theme.background,
          color: theme.textPrimary,
          padding: "48px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.cardSurface,
            border: `2px solid ${theme.border}`,
            borderRadius: "24px",
            padding: "64px",
            width: "1000px",
            height: "480px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              marginBottom: "24px",
            }}
          >
            <span
              style={{
                fontSize: "32px",
                fontWeight: 900,
                letterSpacing: "4px",
                color: theme.accent,
              }}
            >
              KANON LIGHT
            </span>
          </div>

          <span
            style={{
              fontSize: "56px",
              fontWeight: 800,
              color: theme.textPrimary,
              marginBottom: "16px",
            }}
          >
            Taste Cards
          </span>

          <span
            style={{
              fontSize: "24px",
              color: theme.textSecondary,
              marginBottom: "32px",
            }}
          >
            Discover • Rate • Track
          </span>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px 24px",
              borderRadius: "9999px",
              backgroundColor: theme.accentBg,
              color: theme.accent,
              fontSize: "18px",
              fontWeight: 600,
            }}
          >
            kanonlight.com
          </div>
        </div>
      </div>,
      { ...size }
    );
  }

  const { data } = publicCard;
  const tasteTitle = getTasteTitle({
    totalRatings: data.totalRatings,
    verdictCounts: data.verdictCounts,
    topGenres: data.genreStats.topGenres,
    distinctGenreCount: data.genreStats.distinctGenreCount,
  });

  const p = data.verdictPercentages;

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        backgroundColor: theme.background,
        padding: "40px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "1120px",
          height: "550px",
          backgroundColor: theme.cardSurface,
          border: `2px solid ${theme.border}`,
          borderRadius: "24px",
          padding: "40px 48px",
          justifyContent: "space-between",
        }}
      >
        {/* Header Row: Wordmark on left, @username on right */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span
              style={{
                fontSize: "24px",
                fontWeight: 900,
                letterSpacing: "3px",
                color: theme.accent,
              }}
            >
              KANON LIGHT
            </span>
            <span
              style={{
                fontSize: "14px",
                fontWeight: 600,
                padding: "4px 10px",
                borderRadius: "9999px",
                backgroundColor: theme.accentBg,
                color: theme.accent,
              }}
            >
              TASTE CARD
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                display: "flex",
                width: "44px",
                height: "44px",
                borderRadius: "9999px",
                backgroundColor: theme.border,
                alignItems: "center",
                justifyContent: "center",
                fontSize: "20px",
                fontWeight: 700,
                color: theme.textPrimary,
              }}
            >
              {data.profile.displayName[0]?.toUpperCase() || "K"}
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: "20px",
                  fontWeight: 700,
                  color: theme.textPrimary,
                }}
              >
                {data.profile.displayName}
              </span>
              <span
                style={{
                  fontSize: "15px",
                  color: theme.textSecondary,
                }}
              >
                @{data.profile.username}
              </span>
            </div>
          </div>
        </div>

        {/* Middle Body: Taste Title Archetype + Top Genres */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            width: "100%",
            margin: "20px 0",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              maxWidth: "650px",
            }}
          >
            <span
              style={{
                fontSize: "14px",
                fontWeight: 700,
                letterSpacing: "2px",
                color: theme.accent,
                textTransform: "uppercase",
                marginBottom: "8px",
              }}
            >
              Taste Archetype
            </span>
            <span
              style={{
                fontSize: "44px",
                fontWeight: 800,
                color: theme.textPrimary,
                lineHeight: 1.1,
                marginBottom: "8px",
              }}
            >
              {tasteTitle.title}
            </span>
            <span
              style={{
                fontSize: "20px",
                color: theme.textSecondary,
              }}
            >
              {tasteTitle.sentence}
            </span>
          </div>

          {/* Top 3 Genres */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
            }}
          >
            <span
              style={{
                fontSize: "13px",
                fontWeight: 700,
                letterSpacing: "1.5px",
                color: theme.textMuted,
                textTransform: "uppercase",
                marginBottom: "10px",
              }}
            >
              Top Genres
            </span>
            <div style={{ display: "flex", gap: "8px" }}>
              {data.genreStats.topGenres.slice(0, 3).map((g) => (
                <div
                  key={g.slug}
                  style={{
                    display: "flex",
                    padding: "8px 16px",
                    borderRadius: "10px",
                    backgroundColor: theme.border,
                    color: theme.textPrimary,
                    fontSize: "16px",
                    fontWeight: 600,
                  }}
                >
                  {g.name}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Area: Verdict Distribution Bar & Stats */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            width: "100%",
          }}
        >
          {/* Verdict Progress Bar */}
          <div
            style={{
              display: "flex",
              width: "100%",
              height: "18px",
              borderRadius: "9999px",
              overflow: "hidden",
              backgroundColor: theme.border,
            }}
          >
            {p.skip > 0 && (
              <div
                style={{
                  display: "flex",
                  width: `${p.skip}%`,
                  backgroundColor: theme.verdicts.skip,
                }}
              />
            )}
            {p.decent > 0 && (
              <div
                style={{
                  display: "flex",
                  width: `${p.decent}%`,
                  backgroundColor: theme.verdicts.decent,
                }}
              />
            )}
            {p.recommended > 0 && (
              <div
                style={{
                  display: "flex",
                  width: `${p.recommended}%`,
                  backgroundColor: theme.verdicts.recommended,
                }}
              />
            )}
            {p.masterpiece > 0 && (
              <div
                style={{
                  display: "flex",
                  width: `${p.masterpiece}%`,
                  backgroundColor: theme.verdicts.masterpiece,
                }}
              />
            )}
          </div>

          {/* Bottom Row: Verdict Legend on Left, Total Ratings on Right */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              width: "100%",
            }}
          >
            <div
              style={{
                display: "flex",
                gap: "24px",
                fontSize: "14px",
                color: theme.textSecondary,
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                <div
                  style={{
                    width: "10px",
                    height: "10px",
                    borderRadius: "9999px",
                    backgroundColor: theme.verdicts.skip,
                  }}
                />
                <span>Skip {p.skip}%</span>
              </div>
              <div
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                <div
                  style={{
                    width: "10px",
                    height: "10px",
                    borderRadius: "9999px",
                    backgroundColor: theme.verdicts.decent,
                  }}
                />
                <span>Decent {p.decent}%</span>
              </div>
              <div
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                <div
                  style={{
                    width: "10px",
                    height: "10px",
                    borderRadius: "9999px",
                    backgroundColor: theme.verdicts.recommended,
                  }}
                />
                <span>Recommended {p.recommended}%</span>
              </div>
              <div
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                <div
                  style={{
                    width: "10px",
                    height: "10px",
                    borderRadius: "9999px",
                    backgroundColor: theme.verdicts.masterpiece,
                  }}
                />
                <span>Masterpiece {p.masterpiece}%</span>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "15px",
                fontWeight: 600,
                color: theme.textSecondary,
              }}
            >
              <span>Rated</span>
              <span style={{ color: theme.textPrimary, fontWeight: 700 }}>
                {data.totalRatings}
              </span>
              <span>titles</span>
            </div>
          </div>
        </div>
      </div>
    </div>,
    { ...size }
  );
}
