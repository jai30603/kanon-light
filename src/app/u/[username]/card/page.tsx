import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getSiteUrl } from "@/features/seo/rules";
import { getPublicTasteCard } from "@/features/taste-card/public";
import { TasteCard } from "@/features/taste-card/taste-card";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { username } = await params;
  const cleanUsername = decodeURIComponent(username).toLowerCase().trim();

  const publicCard = await getPublicTasteCard(cleanUsername);
  const siteUrl = getSiteUrl();
  const metadataBase = siteUrl ? new URL(siteUrl) : undefined;

  if (publicCard) {
    const title = `@${publicCard.data.profile.username}'s Taste Card on Kanon Light`;
    const description = `View @${publicCard.data.profile.username}'s personalized anime and manga taste summary on Kanon Light.`;
    const ogImageUrl = `/u/${publicCard.data.profile.username}/card/opengraph-image`;

    return {
      title,
      description,
      metadataBase,
      robots: {
        index: false,
        follow: false,
      },
      openGraph: {
        title,
        description,
        images: [
          {
            url: ogImageUrl,
            width: 1200,
            height: 630,
            alt: `@${publicCard.data.profile.username}'s Taste Card`,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [ogImageUrl],
      },
    };
  }

  // Generic fallback title & image when not eligible (no existence oracle)
  const genericTitle = "Taste Card — Kanon Light";
  const genericDesc =
    "Personalized anime and manga taste summary on Kanon Light.";
  const genericOgImageUrl = `/u/${cleanUsername}/card/opengraph-image`;

  return {
    title: genericTitle,
    description: genericDesc,
    metadataBase,
    robots: {
      index: false,
      follow: false,
    },
    openGraph: {
      title: genericTitle,
      description: genericDesc,
      images: [
        {
          url: genericOgImageUrl,
          width: 1200,
          height: 630,
          alt: genericTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: genericTitle,
      description: genericDesc,
      images: [genericOgImageUrl],
    },
  };
}

export default async function PublicTasteCardPage({
  params,
  searchParams,
}: PageProps) {
  const { username } = await params;
  const cleanUsername = decodeURIComponent(username).toLowerCase().trim();
  const resolvedSearchParams = await searchParams;

  const publicCard = await getPublicTasteCard(
    cleanUsername,
    resolvedSearchParams
  );

  // Return identical notFound() for every ineligible case (no existence oracle)
  if (!publicCard) {
    notFound();
  }

  const session = await getCurrentUser();
  const isLoggedIn = Boolean(session?.user);
  const siteUrl = getSiteUrl();

  const ctaHref = isLoggedIn ? "/card" : "/signup";

  return (
    <main className="bg-background flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center px-4 py-8 sm:py-12">
      <div className="flex w-full max-w-lg flex-col items-center">
        {/* Viewer-agnostic public Taste Card */}
        <div className="flex w-full justify-center">
          <TasteCard
            data={publicCard.data}
            theme={publicCard.options.theme}
            size="portrait"
            switches={publicCard.options.switches}
            selectedPickIds={publicCard.options.selectedPickIds}
            siteUrl={siteUrl}
          />
        </div>

        {/* Small CTA below the card */}
        <div className="mt-8 flex flex-col items-center gap-3 text-center">
          <Link
            href={ctaHref}
            className="bg-primary text-primary-foreground hover:bg-primary-hover inline-flex items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold shadow-sm transition-colors"
          >
            Create your own Taste Card
          </Link>
          <p className="text-text-secondary text-xs">
            Join Kanon Light to rate titles, track your library, and share your
            taste.
          </p>
        </div>
      </div>
    </main>
  );
}
