import { serializeJsonLd } from "../lib/city-jsonld";

type JsonLdProps = {
  data: unknown;
};

export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: serializeJsonLd escapes "<" as "\u003c"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
