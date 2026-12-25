import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { CITIES } from "../lib/constants";
import { requireCity } from "../test/builders";
import { CityLinks } from "./city-links";

test("every city page has a plain link that a search engine can follow", () => {
  const html = renderToStaticMarkup(<CityLinks />);

  expect(html.match(/<a /g)).toHaveLength(CITIES.length);
  for (const city of CITIES) {
    expect(html).toContain(`<a href="/ciudad/${city.slug}">${city.name}</a>`);
  }
  expect(html).not.toContain("aria-current");
});

test("a city page marks its own link as the current page", () => {
  const html = renderToStaticMarkup(<CityLinks current={requireCity("goya")} />);

  expect(html).toContain('<a href="/ciudad/goya" aria-current="page">Goya</a>');
  expect(html.match(/aria-current/g)).toHaveLength(1);
});
