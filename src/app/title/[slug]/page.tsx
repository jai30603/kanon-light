import { notFound } from "next/navigation";
import {
  getTitleBySlug,
  getReviewsByTitleSlug,
  MOCK_TITLES,
} from "@/lib/mock/data";
import { TitleClientView } from "./title-client";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return MOCK_TITLES.map((title) => ({
    slug: title.slug,
  }));
}

export default async function TitlePage({ params }: PageProps) {
  const { slug } = await params;
  const title = getTitleBySlug(slug);

  if (!title) {
    notFound();
  }

  const reviews = getReviewsByTitleSlug(slug);
  const related = MOCK_TITLES.filter(
    (t) => t.id !== title.id && t.type === title.type
  ).slice(0, 5);

  return (
    <TitleClientView
      title={title}
      initialReviews={reviews}
      relatedTitles={related}
    />
  );
}
