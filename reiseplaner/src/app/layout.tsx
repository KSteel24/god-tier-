import type { Metadata, Viewport } from "next";
import { BASE } from "@/lib/base.ts";
import RegisterSW from "@/components/RegisterSW.tsx";
import "./globals.css";

const IPHONE_17_PRO =
  "(device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)";

export const metadata: Metadata = {
  title: "Reiseplaner",
  applicationName: "Reiseplaner",
  description: "Private Reiseplanung mit Karte",
  robots: { index: false, follow: false },
  // Im Server-Modus liefert src/app/manifest.ts das Manifest, im statischen Build public/manifest.webmanifest.
  ...(process.env.NEXT_PUBLIC_MODE === "local" ? { manifest: `${BASE}/manifest.webmanifest` } : {}),
  appleWebApp: {
    capable: true,
    title: "Reiseplaner",
    statusBarStyle: "black-translucent",
    startupImage: [{ url: `${BASE}/icons/splash-1206x2622.png`, media: IPHONE_17_PRO }],
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: `${BASE}/icons/icon-192.png`, sizes: "192x192", type: "image/png" }],
    apple: [{ url: `${BASE}/icons/apple-touch-icon.png`, sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f1ec" },
    { media: "(prefers-color-scheme: dark)", color: "#14120f" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
