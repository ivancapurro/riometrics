import type { MetadataRoute } from "next";

import { cityCanonicalUrl } from "../lib/city-metadata";
import { CITIES, SITE_ORIGIN } from "../lib/constants";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_ORIGIN}/` },
    ...CITIES.map((city) => ({ url: cityCanonicalUrl(city.slug) })),
  ];
}
