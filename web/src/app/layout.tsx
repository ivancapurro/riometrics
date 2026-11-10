import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import "./globals.css";

const displayFont = localFont({
  src: [
    { path: "../fonts/barlow-condensed-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/barlow-condensed-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/barlow-condensed-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-barlow-condensed",
});

export const metadata: Metadata = {
  description:
    "Altura de los ríos del Litoral, estado frente a los niveles del INA (Inst. Nacional del Agua) y antigüedad de la lectura.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

type RootLayoutProps = {
  children: ReactNode;
};

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="es">
      <body className={displayFont.variable}>
        <main className="river-page">{children}</main>
      </body>
    </html>
  );
}
