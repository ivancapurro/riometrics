import { cityCanonicalUrl, cityMetaDescription, cityMetaTitle } from "./city-metadata";
import {
  BRAND_NAME,
  CENTIMETERS_PER_METER,
  INA_ORIGIN,
  PREFECTURA_SOURCE,
  SITE_ORIGIN,
} from "./constants";
import { parseHeightCentimeters } from "./height-centimeters";
import type { CitySnapshot } from "./load-city-snapshot";
import type { City, PrimarySource, ReadingPageView } from "./types";

const SCHEMA_ORG_CONTEXT = "https://schema.org";
const COUNTRY_CODE = "AR";
const INA_FULL_NAME = "Instituto Nacional del Agua (INA)";
const METER_UNIT_CODE = "MTR";
const METER_UNIT_TEXT = "m";
const LEVEL_VARIABLE_NAME = "Altura del río";

type JsonLdPlace = {
  "@type": "Place";
  "@id": string;
  name: string;
  url: string;
  address: {
    "@type": "PostalAddress";
    addressRegion: string;
    addressCountry: string;
  };
  containedInPlace: {
    "@type": "Place";
    name: string;
  };
};

type JsonLdOrganization = {
  "@type": "Organization";
  name: string;
  url?: string;
};

type JsonLdPropertyValue = {
  "@type": "PropertyValue";
  name: string;
  value: number;
  unitCode: string;
  unitText: string;
};

type JsonLdDataset = {
  "@type": "Dataset";
  "@id": string;
  name: string;
  description: string;
  url: string;
  spatialCoverage: { "@id": string };
  publisher: JsonLdOrganization;
  dateModified?: string;
  creator?: JsonLdOrganization;
  isBasedOn?: string;
  variableMeasured?: JsonLdPropertyValue;
};

export type CityJsonLd = {
  "@context": typeof SCHEMA_ORG_CONTEXT;
  "@graph": [JsonLdPlace, JsonLdDataset];
};

export function buildCityJsonLd(snapshot: CitySnapshot): CityJsonLd {
  const canonicalUrl = cityCanonicalUrl(snapshot.city.slug);
  const place = buildPlaceNode(snapshot.city, canonicalUrl);
  const dataset = buildDatasetNode(snapshot, canonicalUrl, place["@id"]);
  return {
    "@context": SCHEMA_ORG_CONTEXT,
    "@graph": [place, dataset],
  };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function buildPlaceNode(city: City, canonicalUrl: string): JsonLdPlace {
  return {
    "@type": "Place",
    "@id": `${canonicalUrl}#place`,
    name: city.name,
    url: canonicalUrl,
    address: {
      "@type": "PostalAddress",
      addressRegion: city.province,
      addressCountry: COUNTRY_CODE,
    },
    containedInPlace: {
      "@type": "Place",
      name: city.river,
    },
  };
}

function buildDatasetNode(
  snapshot: CitySnapshot,
  canonicalUrl: string,
  placeId: string,
): JsonLdDataset {
  const base: JsonLdDataset = {
    "@type": "Dataset",
    "@id": `${canonicalUrl}#dataset`,
    name: cityMetaTitle(snapshot.city),
    description: cityMetaDescription(snapshot.city),
    url: canonicalUrl,
    spatialCoverage: { "@id": placeId },
    publisher: { "@type": "Organization", name: BRAND_NAME, url: SITE_ORIGIN },
  };
  if (snapshot.view.kind !== "reading") {
    return base;
  }
  return { ...base, ...readingFields(snapshot.view) };
}

function readingFields(
  view: ReadingPageView,
): Pick<JsonLdDataset, "dateModified" | "creator" | "isBasedOn" | "variableMeasured"> {
  const heightMeters = parseHeightMeters(view.heightLabel);
  return {
    dateModified: view.observedAt.toISOString(),
    ...sourceAttribution(view.primarySource),
    variableMeasured: {
      "@type": "PropertyValue",
      name: LEVEL_VARIABLE_NAME,
      value: heightMeters,
      unitCode: METER_UNIT_CODE,
      unitText: METER_UNIT_TEXT,
    },
  };
}

function sourceAttribution(
  primarySource: PrimarySource,
): Pick<JsonLdDataset, "creator" | "isBasedOn"> {
  if (primarySource === "ina") {
    return {
      creator: { "@type": "Organization", name: INA_FULL_NAME, url: INA_ORIGIN },
      isBasedOn: INA_ORIGIN,
    };
  }
  return {
    creator: { "@type": "Organization", name: PREFECTURA_SOURCE },
  };
}

function parseHeightMeters(heightLabel: string): number {
  const rawMeters = heightLabel.replace(/[\u00A0 ]m$/, "").trim();
  const centimeters = parseHeightCentimeters(rawMeters);
  return Number((centimeters / CENTIMETERS_PER_METER).toFixed(2));
}
