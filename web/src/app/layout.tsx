import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import {
  OG_DESCRIPTION,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_PATH,
  OG_IMAGE_WIDTH,
  OG_TITLE,
  PAGE_TITLE,
  SITE_URL,
} from "../lib/constants";
import "./globals.css";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: "Altura del río, estado frente a los niveles del INA y antigüedad de la lectura.",
  metadataBase: new URL(SITE_URL),
  openGraph: {
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    url: "/",
    type: "website",
    locale: "es_AR",
    images: [
      {
        url: OG_IMAGE_PATH,
        width: OG_IMAGE_WIDTH,
        height: OG_IMAGE_HEIGHT,
        alt: OG_TITLE,
      },
    ],
  },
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
