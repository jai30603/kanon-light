import type { MetadataRoute } from "next";
import { getAppSetting } from "@/features/admin/settings-query";
import { isMasterIndexingAllowed, getSiteUrl } from "@/features/seo/rules";

export default async function robots(): Promise<MetadataRoute.Robots> {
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
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/browse", "/collections", "/kanongram"],
      disallow: [
        "/admin",
        "/admin/*",
        "/api",
        "/api/*",
        "/settings",
        "/settings/*",
        "/library",
        "/library/*",
        "/login",
        "/signup",
        "/forgot-password",
        "/reset-password",
        "/auth",
        "/auth/*",
        "/suspended",
        "/feed",
        "/*?*review=*",
        "/*?*comment=*",
        "/*?*comments=*",
        "/kanongram?*tab=chats*",
        "/kanongram?*tab=people*",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
