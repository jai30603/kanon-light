import type { MetadataRoute } from "next";
import {
  getCachedSeoIndexingSetting,
  getCachedPermalinkPagesSetting,
} from "@/features/admin/settings-query";
import { isMasterIndexingAllowed, getSiteUrl } from "@/features/seo/rules";
import {
  getSitemapStaticRoutes,
  getSitemapCountsCached,
  buildSitemapPlan,
  getCachedSitemapTitles,
  getCachedSitemapCollections,
  getCachedSitemapProfiles,
  getCachedSitemapReviews,
  getCachedSitemapPosts,
} from "@/features/seo/queries";

export const revalidate = 3600; // Hourly cache revalidation

export async function generateSitemaps(): Promise<Array<{ id: number }>> {
  const siteUrl = getSiteUrl();
  const setting = await getCachedSeoIndexingSetting();

  const allowed = isMasterIndexingAllowed({
    appSettingEnabled: setting.value.enabled,
    nodeEnv: process.env.NODE_ENV,
    siteUrl,
  });

  if (!allowed || !siteUrl) {
    return [];
  }

  const permalinksSetting = await getCachedPermalinkPagesSetting();
  const counts = await getSitemapCountsCached();
  const plan = buildSitemapPlan(counts, permalinksSetting.value.enabled);
  return plan.map((chunk) => ({ id: chunk.id }));
}

export default async function sitemap(props?: {
  id?: Promise<string> | string | number;
}): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const setting = await getCachedSeoIndexingSetting();

  const allowed = isMasterIndexingAllowed({
    appSettingEnabled: setting.value.enabled,
    nodeEnv: process.env.NODE_ENV,
    siteUrl,
  });

  if (!allowed || !siteUrl) {
    return [];
  }

  const permalinksSetting = await getCachedPermalinkPagesSetting();
  const counts = await getSitemapCountsCached();
  const plan = buildSitemapPlan(counts, permalinksSetting.value.enabled);

  const rawId = props?.id ? await Promise.resolve(props.id) : undefined;
  const chunkId = rawId != null ? Number(rawId) : 0;

  const chunk = plan.find((p) => p.id === chunkId);
  if (!chunk) {
    return [];
  }

  switch (chunk.type) {
    case "static":
      return getSitemapStaticRoutes(siteUrl);
    case "titles":
      return getCachedSitemapTitles(siteUrl, chunk.limit, chunk.offset);
    case "collections":
      return getCachedSitemapCollections(siteUrl, chunk.limit, chunk.offset);
    case "profiles":
      return getCachedSitemapProfiles(siteUrl, chunk.limit, chunk.offset);
    case "reviews":
      return getCachedSitemapReviews(siteUrl, chunk.limit, chunk.offset);
    case "posts":
      return getCachedSitemapPosts(siteUrl, chunk.limit, chunk.offset);
    default:
      return [];
  }
}
