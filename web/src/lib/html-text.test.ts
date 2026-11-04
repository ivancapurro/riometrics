import { describe, expect, test } from "vitest";

import { htmlToText } from "./html-text";

describe("htmlToText", () => {
  test("drops the tags and collapses the whitespace between them", () => {
    expect(htmlToText("<p>El\n  <strong>Niño</strong></p>\n<p>activo</p>")).toBe("El Niño activo");
  });

  test("decodes named and numeric entities", () => {
    expect(htmlToText("El Ni&ntilde;o al 83&#37; &amp; &deg;C")).toBe("El Niño al 83% & °C");
  });

  test("leaves an entity it does not know as it was written", () => {
    expect(htmlToText("x &zwnj; y")).toBe("x &zwnj; y");
  });
});
