import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { SOURCES_TITLE } from "../lib/constants";
import { SourcesFooter } from "./sources-footer";

test("the footer titles its list Fuentes y siglas and shows one item per line", () => {
  const html = renderToStaticMarkup(
    <SourcesFooter lines={["INA (Instituto Nacional del Agua): x"]} />,
  );

  expect(html).toContain(`<h2 id="sources-title" class="sources-title">${SOURCES_TITLE}</h2>`);
  expect(html).toContain("<li>INA (Instituto Nacional del Agua): x</li>");
  expect(html.match(/<li>/g)?.length).toBe(1);
});

test("with no siglas on the page the footer is not rendered at all", () => {
  const html = renderToStaticMarkup(<SourcesFooter lines={[]} />);

  expect(html).toBe("");
});
