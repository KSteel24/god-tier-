import type { Metadata, Viewport } from "next";
import RegisterSW from "@/components/RegisterSW.tsx";
import "./globals.css";

export const metadata: Metadata = {
  title: "Reiseplaner",
  applicationName: "Reiseplaner",
  description: "Private Reiseplanung mit Karte",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Reiseplaner", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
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
