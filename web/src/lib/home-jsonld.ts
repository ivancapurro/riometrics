import { BRAND_NAME, SITE_ORIGIN } from "./constants";
import { HOME_CANONICAL_URL, HOME_META_DESCRIPTION } from "./home-metadata";

const SCHEMA_ORG_CONTEXT = "https://schema.org";
const SITE_LANGUAGE = "es-AR";
const ORGANIZATION_ID = `${HOME_CANONICAL_URL}#organization`;
const WEBSITE_ID = `${HOME_CANONICAL_URL}#website`;
const LOGO_URL = `${SITE_ORIGIN}/icon.png`;

/** Names the site and who publishes it. Official profiles (`sameAs`) go here once Ivan confirms them. */
export function buildHomeJsonLd() {
  return {
    "@context": SCHEMA_ORG_CONTEXT,
    "@graph": [
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        name: BRAND_NAME,
        url: HOME_CANONICAL_URL,
        description: HOME_META_DESCRIPTION,
        inLanguage: SITE_LANGUAGE,
        publisher: { "@id": ORGANIZATION_ID },
      },
      {
        "@type": "Organization",
        "@id": ORGANIZATION_ID,
        name: BRAND_NAME,
        url: HOME_CANONICAL_URL,
        logo: LOGO_URL,
      },
    ],
  };
}
