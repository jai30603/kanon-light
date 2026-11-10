import * as React from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getTasteCompareData } from "@/features/taste/compare";
import { TasteCompareView } from "@/components/taste/compare-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Compare Taste — Kanon Light",
  description: "Compare your verdicts and taste match with another fan.",
  robots: {
    index: false,
    follow: false,
  },
};

interface ComparePageProps {
  params: Promise<{
    username: string;
  }>;
  searchParams?: Promise<{
    agreeLimit?: string | string[];
    differLimit?: string | string[];
  }>;
}

export default async function TasteComparePage({
  params,
  searchParams,
}: ComparePageProps) {
  const session = await getCurrentUser();
  const { username } = await params;

  if (!session?.user) {
    const encoded = encodeURIComponent(username);
    redirect(`/login?next=/taste/compare/${encoded}`);
  }

  const resolvedSearch = (await searchParams) || {};
  const rawAgreeLimit = Array.isArray(resolvedSearch.agreeLimit)
    ? resolvedSearch.agreeLimit[0]
    : resolvedSearch.agreeLimit;
  const rawDifferLimit = Array.isArray(resolvedSearch.differLimit)
    ? resolvedSearch.differLimit[0]
    : resolvedSearch.differLimit;

  const agreeLimit = rawAgreeLimit ? parseInt(rawAgreeLimit, 10) : undefined;
  const differLimit = rawDifferLimit ? parseInt(rawDifferLimit, 10) : undefined;

  const data = await getTasteCompareData(session.user.id, username, {
    agreeLimit,
    differLimit,
    viewerIsAdmin: session.profile?.role === "admin",
  });

  if (!data) {
    notFound();
  }

  return <TasteCompareView data={data} />;
}
