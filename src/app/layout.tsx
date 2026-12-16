import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/providers";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/playfair-display/wght-italic.css";
import "@fontsource/noto-naskh-arabic/400.css";
import "./globals.css";
export const metadata: Metadata = {
  icons: { icon: "/logo-terbaru.png", shortcut: "/logo-terbaru.png", apple: "/logo-terbaru.png" },
  title: {
    default: "Ngaji Connect — Portal Ngaji Privat Online & Offline",
    template: "%s | Ngaji Connect",
  },
  description:
    "Platform ngaji privat Online & Offline untuk umum. Dilengkapi rapor otomatis per program, pendampingan Putra/Putri terpisah, pengingat WA otomatis, dan administrasi iuran Bank BSI.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Ngaji Connect",
  },
};
export const viewport: Viewport = {
  themeColor: "#064E3B",
  width: "device-width",
  initialScale: 1,
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
