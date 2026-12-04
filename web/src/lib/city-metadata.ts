import type { Metadata } from "next";

import { cityHeadline } from "./cities";
import { BRAND_NAME, SITE_ORIGIN, UNOFFICIAL_NOTICE_TEXT } from "./constants";
import type { City } from "./types";

const OPEN_GRAPH_LOCALE = "es_AR";
const OPEN_GRAPH_TYPE = "website";

export function cityCanonicalUrl(slug: string): string {
  return `${SITE_ORIGIN}/ciudad/${slug}`;
}

export function cityMetaTitle(city: City): string {
  return `${cityHeadline(city)} (${city.river}) | ${BRAND_NAME}`;
}

export function cityMetaDescription(city: City): string {
  return `Altura actual del ${city.river} en ${city.name}, ${city.province}, niveles de referencia y antigüedad de la lectura. ${UNOFFICIAL_NOTICE_TEXT}`;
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
