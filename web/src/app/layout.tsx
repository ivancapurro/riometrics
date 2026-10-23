import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { PAGE_TITLE } from "../lib/constants";
import "./globals.css";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: "Altura del río, estado frente a los niveles del INA y antigüedad de la lectura.",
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
      <body>
        <main className="river-page">{children}</main>
      </body>
    </html>
  );
}
