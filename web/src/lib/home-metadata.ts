import type { Metadata } from "next";

import { OPEN_GRAPH_LOCALE, OPEN_GRAPH_TYPE } from "./city-metadata";
import { BRAND_NAME, CITIES, SITE_ORIGIN, UNOFFICIAL_NOTICE_TEXT } from "./constants";

export const HOME_CANONICAL_URL = `${SITE_ORIGIN}/`;
export const HOME_META_TITLE = `Altura de los ríos hoy: Paraná, Paraguay y Uruguay | ${BRAND_NAME}`;
export const HOME_META_DESCRIPTION = `Altura de los ríos Paraná, Paraguay y Uruguay en ${CITIES.length} ciudades del Litoral: última lectura, tendencia y niveles de alerta y evacuación. ${UNOFFICIAL_NOTICE_TEXT}`;

/** The title is not here: `CityPage` renders it, because on `/` it follows the chosen city. */
export function buildHomeMetadata(): Metadata {
  return {
    description: HOME_META_DESCRIPTION,
    alternates: { canonical: HOME_CANONICAL_URL },
    openGraph: {
      title: HOME_META_TITLE,
      description: HOME_META_DESCRIPTION,
      url: HOME_CANONICAL_URL,
      siteName: BRAND_NAME,
      locale: OPEN_GRAPH_LOCALE,
      type: OPEN_GRAPH_TYPE,
    },
  };
}
