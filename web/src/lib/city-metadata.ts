import type { Metadata } from "next";

import { BRAND_NAME, SITE_ORIGIN, UNOFFICIAL_NOTICE_TEXT } from "./constants";
import type { City } from "./types";

export const OPEN_GRAPH_LOCALE = "es_AR";
export const OPEN_GRAPH_TYPE = "website";

export function cityPath(slug: string): string {
  return `/ciudad/${slug}`;
}

export function cityCanonicalUrl(slug: string): string {
  return `${SITE_ORIGIN}${cityPath(slug)}`;
}

export function cityMetaTitle(city: City): string {
  return `Altura del ${city.river} hoy en ${city.name} | ${BRAND_NAME}`;
}

export function cityMetaDescription(city: City): string {
  return `Altura del ${city.river} hoy en ${city.name}, ${city.province}: última lectura, tendencia y niveles de alerta y evacuación. ${UNOFFICIAL_NOTICE_TEXT}`;
}

export function buildCityMetadata(city: City): Metadata {
  const title = cityMetaTitle(city);
  const description = cityMetaDescription(city);
  const url = cityCanonicalUrl(city.slug);

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: BRAND_NAME,
      locale: OPEN_GRAPH_LOCALE,
      type: OPEN_GRAPH_TYPE,
    },
  };
}
