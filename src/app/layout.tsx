import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { PALETTE_INIT_SCRIPT } from "@/lib/palette";
import { ToastProvider } from "@/components/ui/toast";
import { NotificationsProvider } from "@/features/notifications/notifications-context";
import { RequireAuthProvider } from "@/components/auth/require-auth-context";
import { Header } from "@/components/layout/header";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { Footer } from "@/components/layout/footer";
import { GlobalSearch } from "@/components/layout/global-search";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { isSuspensionPathAllowlisted } from "@/lib/auth/active-user";
import {
  getCachedAcademyConfigSetting,
  getCachedBadgesConfigSetting,
} from "@/features/admin/settings-query";
import { SessionUser } from "@/lib/types";
import { getSiteUrl } from "@/features/seo/rules";
import { getPlatformFeatures } from "@/features/platform/config";
import { PlatformFeaturesProvider } from "@/components/ui/covers-context";
import { PwaRegister } from "@/components/platform/pwa-register";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
  display: "swap",
  weight: ["600", "700", "800"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8F8F7" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0A12" },
  ],
};

const appUrl =
  getSiteUrl() ||
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: "Kanon Light — Social Media for Anime, Manga & Manhwa Fans",
  description:
    "Track your anime, manga, and manhwa library, share ratings and reviews, and connect with fellow fans.",
  robots: {
    index: false,
    follow: false,
  },
  icons: {
    icon: [
      { url: "/brand/favicon-mark.svg", type: "image/svg+xml" },
      { url: "/icon.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: "Kanon Light — Social Media for Anime, Manga & Manhwa Fans",
    description:
      "Track your anime, manga, and manhwa library, share ratings and reviews, and connect with fellow fans.",
    siteName: "Kanon Light",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Kanon Light",
      },
    ],
    locale: "en_US",
    type: "website",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headerList = await headers();
  const pathname = headerList.get("x-pathname") || "";

  const session = await getCurrentUser();
  const [academyConfig, badgesConfig, platformFeatures] = await Promise.all([
    getCachedAcademyConfigSetting(),
    getCachedBadgesConfigSetting(),
    getPlatformFeatures(),
  ]);
  const academyEnabled = academyConfig.success
    ? academyConfig.value.enabled
    : false;
  const badgesEnabled = badgesConfig.success
    ? badgesConfig.value.enabled
    : false;

  // Page enforcement: suspended users are redirected to /suspended (except allowlisted paths)
  if (session?.profile.isSuspended) {
    if (!isSuspensionPathAllowlisted(pathname)) {
      redirect("/suspended");
    }
  }

  // Suspended view: no app navigation
  if (session?.profile.isSuspended || pathname === "/suspended") {
    return (
      <html
        lang="en"
        suppressHydrationWarning
        className={`${inter.variable} ${sora.variable}`}
      >
        <head>
          <script dangerouslySetInnerHTML={{ __html: PALETTE_INIT_SCRIPT }} />
        </head>
        <body className="bg-background text-text flex min-h-screen font-sans antialiased">
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem
            disableTransitionOnChange
          >
            <ToastProvider>
              <main className="flex min-h-screen flex-1 flex-col items-center justify-center p-4">
                {children}
              </main>
            </ToastProvider>
          </ThemeProvider>
        </body>
      </html>
    );
  }

  const currentUser: SessionUser | null = session
    ? {
        id: session.profile.id,
        username: session.profile.username,
        displayName: session.profile.displayName || session.profile.username,
        initials: (session.profile.displayName || session.profile.username)
          .slice(0, 2)
          .toUpperCase(),
        avatarColor: session.profile.avatarColor,
        isPrivate: session.profile.isPrivate,
        role: session.profile.role,
      }
    : null;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${sora.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PALETTE_INIT_SCRIPT }} />
      </head>
      <body className="bg-background text-text flex min-h-screen font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <ToastProvider>
            <PlatformFeaturesProvider features={platformFeatures}>
              <PwaRegister />
              <RequireAuthProvider isAuthenticated={!!currentUser}>
                <NotificationsProvider currentUser={currentUser}>
                  <GlobalSearch>
                    <div
                      aria-hidden="true"
                      data-testid="app-aurora"
                      className="app-aurora animate-aurora pointer-events-none fixed inset-0 z-0 print:hidden"
                    />
                    <div className="relative z-10 flex min-h-screen w-full flex-col">
                      <Header
                        currentUser={currentUser}
                        academyEnabled={academyEnabled}
                        badgesEnabled={badgesEnabled}
                      />
                      <main className="flex-1 pb-24 md:pb-10">{children}</main>
                      <Footer />
                    </div>
                    <MobileTabBar currentUser={currentUser} />
                  </GlobalSearch>
                </NotificationsProvider>
              </RequireAuthProvider>
            </PlatformFeaturesProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
