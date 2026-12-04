import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { JsonLd } from "./json-ld";

test("renders a single application/ld+json script with escaped < characters", () => {
  const payload = {
    "@context": "https://schema.org",
    name: "</script><script>alert(1)</script>",
  };

  const html = renderToStaticMarkup(<JsonLd data={payload} />);

  expect(html).toMatch(/^<script type="application\/ld\+json">.*<\/script>$/);
  expect(html).not.toContain('nonce="');
  const inner = html
    .replace(/^<script type="application\/ld\+json">/, "")
    .replace(/<\/script>$/, "");
  expect(inner).not.toContain("<");
  expect(inner).toContain("\\u003c/script>");
  expect(JSON.parse(inner)).toEqual(payload);
});
