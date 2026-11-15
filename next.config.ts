import type { NextConfig } from "next";

/**
 * Builds the Content-Security-Policy header value.
 * In development (NODE_ENV === "development"), 'unsafe-eval' is included for React dev tooling.
 * In production, 'unsafe-eval' is strictly excluded.
 */
export function buildCspHeader(
  env: string = process.env.NODE_ENV || "development"
): string {
  const isDev = env === "development";
  const scriptSrc = isDev
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval';"
    : "script-src 'self' 'unsafe-inline';";

  return `
  default-src 'self';
  ${scriptSrc}
  style-src 'self' 'unsafe-inline';
  img-src 'self' blob: data: https: http:;
  font-src 'self';
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
  frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com;
  connect-src 'self' https://*.supabase.co wss://*.supabase.co;
  upgrade-insecure-requests;
`
    .replace(/\s{2,}/g, " ")
    .trim();
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.myanimelist.net",
      },
      {
        protocol: "https",
        hostname: "**.myanimelist.net",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Content-Security-Policy",
            value: buildCspHeader(),
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/feed",
        destination: "/kanongram",
        permanent: true,
      },
      {
        source: "/home",
        destination: "/kanongram",
        permanent: true,
      },
      {
        source: "/community",
        destination: "/kanongram",
        permanent: true,
      },
      {
        source: "/social",
        destination: "/kanongram",
        permanent: true,
      },
      {
        source: "/timeline",
        destination: "/kanongram",
        permanent: true,
      },
      {
        source: "/trailers",
        destination: "/kanongram?tab=trailers",
        permanent: true,
      },
      {
        source: "/hub",
        destination: "/kanongram",
        permanent: true,
      },
      {
        source: "/news",
        destination: "/kanongram?tab=news",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
