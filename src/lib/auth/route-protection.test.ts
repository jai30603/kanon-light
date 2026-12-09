import { describe, it, expect } from "vitest";

const PROTECTED_ROUTES = [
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

export function getRouteRedirect({
  pathname,
  isAuthenticated,
}: {
  pathname: string;
  isAuthenticated: boolean;
}): { redirectUrl: string } | null {
  const isProtected = PROTECTED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (isProtected && !isAuthenticated) {
    return { redirectUrl: `/login?next=${encodeURIComponent(pathname)}` };
  }

  const isAuthRoute = AUTH_ROUTES.some((route) => pathname === route);
  if (isAuthRoute && isAuthenticated) {
    return { redirectUrl: "/" };
  }

  return null;
}

describe("Route Protection Logic", () => {
  describe("Protected routes (/settings, /library)", () => {
    it("should redirect unauthenticated user from /settings to /login with next param", () => {
      const result = getRouteRedirect({
        pathname: "/settings",
        isAuthenticated: false,
      });
      expect(result).toEqual({ redirectUrl: "/login?next=%2Fsettings" });
    });

    it("should redirect unauthenticated user from /library to /login with next param", () => {
      const result = getRouteRedirect({
        pathname: "/library",
        isAuthenticated: false,
      });
      expect(result).toEqual({ redirectUrl: "/login?next=%2Flibrary" });
    });

    it("should redirect unauthenticated user from /taste to /login with next param", () => {
      const result = getRouteRedirect({
        pathname: "/taste",
        isAuthenticated: false,
      });
      expect(result).toEqual({ redirectUrl: "/login?next=%2Ftaste" });
    });

    it("should redirect unauthenticated user from /taste/compare/someone to /login with next param", () => {
      const result = getRouteRedirect({
        pathname: "/taste/compare/someone",
        isAuthenticated: false,
      });
      expect(result).toEqual({
        redirectUrl: "/login?next=%2Ftaste%2Fcompare%2Fsomeone",
      });
    });

    it("should redirect unauthenticated user from /taste/group to /login with next param", () => {
      const result = getRouteRedirect({
        pathname: "/taste/group",
        isAuthenticated: false,
      });
      expect(result).toEqual({
        redirectUrl: "/login?next=%2Ftaste%2Fgroup",
      });
    });

    it("should redirect unauthenticated user from /card to /login with next param", () => {
      const result = getRouteRedirect({
        pathname: "/card",
        isAuthenticated: false,
      });
      expect(result).toEqual({
        redirectUrl: "/login?next=%2Fcard",
      });
    });

    it("should redirect unauthenticated user from /badges to /login with next param", () => {
      const result = getRouteRedirect({
        pathname: "/badges",
        isAuthenticated: false,
      });
      expect(result).toEqual({
        redirectUrl: "/login?next=%2Fbadges",
      });
    });

    it("should redirect unauthenticated user from /academy to /login with next param", () => {
      const result = getRouteRedirect({
        pathname: "/academy",
        isAuthenticated: false,
      });
      expect(result).toEqual({
        redirectUrl: "/login?next=%2Facademy",
      });
    });

    it("should redirect unauthenticated user from /academy/shonen-trivia to /login with next param", () => {
      const result = getRouteRedirect({
        pathname: "/academy/shonen-trivia",
        isAuthenticated: false,
      });
      expect(result).toEqual({
        redirectUrl: "/login?next=%2Facademy%2Fshonen-trivia",
      });
    });

    it("should redirect unauthenticated user from /academy/attempt/123 to /login with next param", () => {
      const result = getRouteRedirect({
        pathname: "/academy/attempt/123",
        isAuthenticated: false,
      });
      expect(result).toEqual({
        redirectUrl: "/login?next=%2Facademy%2Fattempt%2F123",
      });
    });

    it("should allow authenticated user on /academy", () => {
      const result = getRouteRedirect({
        pathname: "/academy",
        isAuthenticated: true,
      });
      expect(result).toBeNull();
    });

    it("should allow authenticated user on /badges", () => {
      const result = getRouteRedirect({
        pathname: "/badges",
        isAuthenticated: true,
      });
      expect(result).toBeNull();
    });

    it("should allow authenticated user on /settings", () => {
      const result = getRouteRedirect({
        pathname: "/settings",
        isAuthenticated: true,
      });
      expect(result).toBeNull();
    });

    it("should allow authenticated user on /library", () => {
      const result = getRouteRedirect({
        pathname: "/library",
        isAuthenticated: true,
      });
      expect(result).toBeNull();
    });

    it("should allow authenticated user on /taste", () => {
      const result = getRouteRedirect({
        pathname: "/taste",
        isAuthenticated: true,
      });
      expect(result).toBeNull();
    });

    it("should allow authenticated user on /taste/compare/someone", () => {
      const result = getRouteRedirect({
        pathname: "/taste/compare/someone",
        isAuthenticated: true,
      });
      expect(result).toBeNull();
    });
  });

  describe("Auth routes (/login, /signup, /forgot-password)", () => {
    it("should allow unauthenticated users on auth pages", () => {
      expect(
        getRouteRedirect({ pathname: "/login", isAuthenticated: false })
      ).toBeNull();
      expect(
        getRouteRedirect({ pathname: "/signup", isAuthenticated: false })
      ).toBeNull();
      expect(
        getRouteRedirect({
          pathname: "/forgot-password",
          isAuthenticated: false,
        })
      ).toBeNull();
    });

    it("should redirect authenticated users away from auth pages to home", () => {
      expect(
        getRouteRedirect({ pathname: "/login", isAuthenticated: true })
      ).toEqual({
        redirectUrl: "/",
      });
      expect(
        getRouteRedirect({ pathname: "/signup", isAuthenticated: true })
      ).toEqual({
        redirectUrl: "/",
      });
      expect(
        getRouteRedirect({
          pathname: "/forgot-password",
          isAuthenticated: true,
        })
      ).toEqual({
        redirectUrl: "/",
      });
    });
  });

  describe("Public routes", () => {
    it("should allow everyone on public pages", () => {
      expect(
        getRouteRedirect({ pathname: "/", isAuthenticated: false })
      ).toBeNull();
      expect(
        getRouteRedirect({ pathname: "/", isAuthenticated: true })
      ).toBeNull();
      expect(
        getRouteRedirect({ pathname: "/browse", isAuthenticated: false })
      ).toBeNull();
      expect(
        getRouteRedirect({ pathname: "/u/kanon_fan", isAuthenticated: false })
      ).toBeNull();
    });
  });
});
