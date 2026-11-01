import type { MetadataRoute } from "next";
import { getAppSetting } from "@/features/admin/settings-query";
import { isMasterIndexingAllowed, getSiteUrl } from "@/features/seo/rules";
import {
  getSitemapStaticRoutes,
  getSitemapTitles,
  getSitemapCollections,
  getSitemapProfiles,
} from "@/features/seo/queries";

export const revalidate = 3600; // Hourly cache revalidation

export async function generateSitemaps() {
  const siteUrl = getSiteUrl();
  const setting = await getAppSetting<{ enabled: boolean }>(
    "seo_indexing_enabled",
    { enabled: false }
  );

  const allowed = isMasterIndexingAllowed({
    appSettingEnabled: setting.value.enabled,
    nodeEnv: process.env.NODE_ENV,
    siteUrl,
  });

  if (!allowed || !siteUrl) {
    return [];
  }

  // 4 sitemap chunks (max 5,000 URLs each)
  return [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }];
}

export default async function sitemap({
  id,
}: {
  id?: number;
}): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const setting = await getAppSetting<{ enabled: boolean }>(
    "seo_indexing_enabled",
    { enabled: false }
  );

  const allowed = isMasterIndexingAllowed({
    appSettingEnabled: setting.value.enabled,
    nodeEnv: process.env.NODE_ENV,
    siteUrl,
  });

  if (!allowed || !siteUrl) {
    return [];
  }

  // If no id passed (single sitemap request), return top pages
  if (id === undefined) {
    const staticPages = getSitemapStaticRoutes(siteUrl);
    const titles = await getSitemapTitles(siteUrl, 2000);
    const collections = await getSitemapCollections(siteUrl, 1500);
    const profiles = await getSitemapProfiles(siteUrl, 1500);
    return [...staticPages, ...titles, ...collections, ...profiles].slice(
      0,
      5000
    );
  }

  switch (id) {
    case 0:
      return getSitemapStaticRoutes(siteUrl);
    case 1:
      return await getSitemapTitles(siteUrl);
    case 2:
      return await getSitemapCollections(siteUrl);
    case 3:
      return await getSitemapProfiles(siteUrl);
    default:
      return [];
  }
}
