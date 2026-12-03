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
  themeColor: "#0f172a",
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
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
