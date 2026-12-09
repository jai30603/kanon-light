import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export const PROTECTED_ROUTES = [
  "/admin",
  "/settings",
  "/library",
  "/taste",
  "/card",
  "/badges",
  "/academy",
  "/for-you",
  "/welcome",
  "/wallet",
  "/invite",
];
const AUTH_ROUTES = ["/login", "/signup", "/forgot-password"];

export async function updateSession(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);

  let supabaseResponse = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request: {
            headers: requestHeaders,
          },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Refresh session
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  // 1. Route Protection: Redirect unauthenticated users from protected routes to login
  const isProtected = PROTECTED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (isProtected && !user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set(
      "next",
      pathname.startsWith("/") && !pathname.startsWith("//") ? pathname : "/"
    );
    return NextResponse.redirect(redirectUrl);
  }

  // 2. Auth Route Protection: Redirect authenticated users away from login/signup to home
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname === route);
  if (isAuthRoute && user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/";
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  // 3. SEO Robots Header: Fail-safe noindex on non-production, missing canonical site URL,
  // or disallowed routes (admin, api, auth, protected, deep-links, private tabs).
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const isProd = process.env.NODE_ENV === "production";
  const isDisallowedRoute =
    isProtected ||
    isAuthRoute ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api") ||
    pathname === "/suspended" ||
    pathname === "/feed" ||
    request.nextUrl.searchParams.has("review") ||
    request.nextUrl.searchParams.has("comment") ||
    request.nextUrl.searchParams.has("comments") ||
    (pathname === "/kanongram" &&
      (request.nextUrl.searchParams.get("tab") === "chats" ||
        request.nextUrl.searchParams.get("tab") === "people"));

  if (!isProd || !siteUrl || isDisallowedRoute) {
    supabaseResponse.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  return supabaseResponse;
}
