import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { NotificationsProvider } from "@/features/notifications/notifications-context";
import { RequireAuthProvider } from "@/components/auth/require-auth-context";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { Footer } from "@/components/layout/footer";
import { GlobalSearch } from "@/components/layout/global-search";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { isSuspensionPathAllowlisted } from "@/lib/auth/active-user";
import { getCachedAcademyConfigSetting } from "@/features/admin/settings-query";
import { SessionUser } from "@/lib/types";
import { getSiteUrl } from "@/features/seo/rules";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const sora = Sora({
  variable: "--font-heading",
  subsets: ["latin"],
  display: "swap",
  weight: ["600", "700", "800"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8F8F7" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B0D" },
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
  const academyConfig = await getCachedAcademyConfigSetting();
  const academyEnabled = academyConfig.success
    ? academyConfig.value.enabled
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
      <html lang="en" suppressHydrationWarning>
        <body
          className={`${inter.variable} ${sora.variable} bg-background text-text flex min-h-screen font-sans antialiased`}
        >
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
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${sora.variable} bg-background text-text flex min-h-screen font-sans antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <ToastProvider>
            <RequireAuthProvider isAuthenticated={!!currentUser}>
              <NotificationsProvider currentUser={currentUser}>
                <GlobalSearch>
                  <div className="flex min-h-screen w-full">
                    {/* Left Sidebar (Desktop full + Tablet icon-only, hidden on mobile) */}
                    <Sidebar
                      currentUser={currentUser}
                      academyEnabled={academyEnabled}
                    />

                    {/* Main Column & Content Shell */}
                    <div className="flex min-w-0 flex-1 flex-col">
                      <Header currentUser={currentUser} />
                      <main className="flex-1 pb-20 md:pb-6">{children}</main>
                      <Footer />
                    </div>
                  </div>
                  <MobileTabBar currentUser={currentUser} />
                </GlobalSearch>
              </NotificationsProvider>
            </RequireAuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
