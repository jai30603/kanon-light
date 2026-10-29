import { headers } from "next/headers";
export { sanitizeNextUrl, sanitizeNextParam } from "@/lib/utils";

/**
 * Extracts client IP safely from request headers:
 * 1. cf-connecting-ip (Cloudflare)
 * 2. First IP in x-forwarded-for
 * 3. Fallback to "unknown"
 */
export async function getClientIp(): Promise<string> {
  const headerList = await headers();

  const cfIp = headerList.get("cf-connecting-ip");
  if (cfIp) {
    return cfIp.trim();
  }

  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  return "unknown";
}
