import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { NotificationsProvider } from "@/features/notifications/notifications-context";
import { Header } from "@/components/layout/header";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { Footer } from "@/components/layout/footer";
import { GlobalSearch } from "@/components/layout/global-search";
import { getCurrentUser } from "@/lib/auth/get-user";
import { SessionUser } from "@/lib/types";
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
  maximumScale: 1,
  themeColor: "#08090D",
};

export const metadata: Metadata = {
  title: "Kanon Light — Social Media for Anime, Manga & Manhwa Fans",
  description:
    "Track your anime, manga, and manhwa library, share ratings and reviews, and connect with fellow fans.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getCurrentUser();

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
      }
    : null;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var a = localStorage.getItem('kanon-accent');
                  if (a) {
                    document.documentElement.setAttribute('data-accent', a);
                  } else {
                    document.documentElement.setAttribute('data-accent', 'orange');
                  }
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body
        className={`${inter.variable} ${sora.variable} bg-background text-text flex min-h-screen flex-col font-sans antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <ToastProvider>
            <NotificationsProvider currentUser={currentUser}>
              <GlobalSearch>
                <Header currentUser={currentUser} />
                <main className="flex flex-1 flex-col pb-20 md:pb-0">
                  {children}
                </main>
                <Footer />
                <MobileTabBar currentUser={currentUser} />
              </GlobalSearch>
            </NotificationsProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
