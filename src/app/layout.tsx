import type { Metadata, Viewport } from "next";
import "./foundation.css";
import "./globals.css";
import "./reference.css";
import "./composition.css";
import "./collection.css";
import "./lighting.css";
export const metadata: Metadata = {
  title: "Ludex — Oyunlarının evi",
  description:
    "Keşfet, biriktir, iz bırak. Kişisel oyun koleksiyonun ve sana ait bir Podyum.",
  applicationName: "Ludex",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#101721",
  viewportFit: "cover",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
