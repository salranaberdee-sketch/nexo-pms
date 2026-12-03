import type { Metadata, Viewport } from "next";
import { Sarabun, IBM_Plex_Sans_Thai, Geist } from "next/font/google";
import "./globals.css";
import InstallPrompt from "@/components/InstallPrompt";
import { cn } from "@/lib/utils";

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
  preload: false,
});

const sarabun = Sarabun({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sarabun",
  display: "swap",
  preload: true,
});

// UI heading / label font — designed for data-dense interfaces
const ibmPlexSansThai = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["500", "600"],
  variable: "--font-ibm",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Nexo PMS",
  description:
    "Product Management System — จัดการสินค้า, Content, Ads และยอดขาย",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Nexo PMS",
    startupImage: [
      // iPhone SE (2020, 2022) — 375×667 CSS pixels × 2
      {
        url: "/apple-splash-iphone-se.png",
        media: "(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2)",
      },
      // iPhone 12 Pro / 13 Pro / 14 Pro — 390×844 CSS pixels × 3
      {
        url: "/apple-splash-iphone-12-pro.png",
        media: "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)",
      },
      // iPhone 14 Pro Max / 15 Pro Max — 430×932 CSS pixels × 3
      {
        url: "/apple-splash-iphone-14-pro-max.png",
        media: "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)",
      },
      // iPad Pro 11" — 834×1194 CSS pixels × 2
      {
        url: "/apple-splash-ipad-pro-11.png",
        media: "(device-width: 834px) and (device-height: 1194px) and (-webkit-device-pixel-ratio: 2)",
      },
    ],
  },
  // Android Chrome (older) equivalent of apple-mobile-web-app-capable
  other: {
    "mobile-web-app-capable": "yes",
  },
  icons: {
    icon: [
      { url: "/icon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

// viewport must be a separate export in Next.js 16+
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0f172a" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th" className={cn("font-sans", geist.variable)}>
      <head>
        {/* Preconnect to Supabase early — reduces TTFB for first DB call */}
        <link rel="preconnect" href="https://plbiokygjkohoaucdxpo.supabase.co" />
        <link rel="dns-prefetch" href="https://plbiokygjkohoaucdxpo.supabase.co" />
      </head>
      <body className={`${sarabun.variable} ${ibmPlexSansThai.variable} font-sans antialiased`}>
        {children}
        <InstallPrompt />
      </body>
    </html>
  );
}
