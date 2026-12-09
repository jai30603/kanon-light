import "server-only";

import { unstable_cache } from "next/cache";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { logger } from "@/lib/logger";
import {
  FAIL_CLOSED_PLATFORM_FEATURES,
  normalizePlatformFeatures,
  type PlatformFeatureKey,
  type PlatformFeatures,
} from "./features";

export const PLATFORM_FEATURES_CACHE_TAG = "app-setting-platform-features";

async function readDirect(): Promise<PlatformFeatures> {
  try {
    const [row] = await db
      .select({ value: schema.appSettings.value })
      .from(schema.appSettings)
      .where(eq(schema.appSettings.key, "platform_features"))
      .limit(1);
    return normalizePlatformFeatures(row?.value);
  } catch (err) {
    logger.error("getPlatformFeatures failed; failing closed", err);
    return { ...FAIL_CLOSED_PLATFORM_FEATURES };
  }
}

const readCached = unstable_cache(readDirect, ["platform_features_setting"], {
  revalidate: 60,
  tags: [PLATFORM_FEATURES_CACHE_TAG],
});

/** Every Platform v2 switch. Fails closed (all off, covers on) on DB errors. */
export async function getPlatformFeatures(): Promise<PlatformFeatures> {
  if (process.env.NODE_ENV === "test") return readDirect();
  try {
    return await readCached();
  } catch {
    return readDirect();
  }
}

export async function isPlatformFeatureOn(
  key: PlatformFeatureKey
): Promise<boolean> {
  return (await getPlatformFeatures())[key];
}
