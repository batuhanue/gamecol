import type { Metadata, Viewport } from "next";
import "./foundation.css";
import "./globals.css";
import "./reference.css";
import "./composition.css";
import "./collection.css";
import "./micro.css";
import "./experience.css";
import "./community.css";
import { spring, springCurve, timing } from "@/lib/motion";
const snappy = springCurve(spring.snappy),
  sheet = springCurve(spring.sheet);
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
      <body
        style={
          {
            "--press": timing.press + "ms",
            "--micro": timing.micro + "ms",
            "--lift": timing.focus + "ms",
            "--sheet": timing.sheet + "ms",
            // Springs CSS can run: press release, switch thumb, sheets.
            "--ease-spring": snappy.easing,
            "--spring": snappy.duration + "ms",
            "--ease-sheet": sheet.easing,
            "--sheet-spring": sheet.duration + "ms",
            "--scene-duration": timing.atmosphere + "ms",
            "--reveal": timing.award + "ms",
          } as React.CSSProperties
        }
      >
        {children}
      </body>
    </html>
  );
}
