import { describe, expect, test } from "vitest";
import { requireCity } from "../test/builders";
import { findCity } from "./cities";
import { searchWithCity, startingCity } from "./city-selection";

const DEFAULT_SLUG = "paso-de-la-patria";

describe("startingCity", () => {
  test("the URL wins over the last city chosen on this browser", () => {
    const city = startingCity({ search: "?ciudad=goya", stored: "rosario" });

    expect(city.slug).toBe("goya");
  });

  test("without a URL choice the last city chosen on this browser is used", () => {
    const city = startingCity({ search: "", stored: "rosario" });

    expect(city.slug).toBe("rosario");
  });

  test("with neither the URL nor storage the default is Paso de la Patria", () => {
    expect(startingCity({ search: "", stored: null }).slug).toBe(DEFAULT_SLUG);
  });

  test("an unknown slug in the URL is ignored, as if it were not there", () => {
    expect(startingCity({ search: "?ciudad=nope", stored: "rosario" }).slug).toBe("rosario");
    expect(startingCity({ search: "?ciudad=nope", stored: null }).slug).toBe(DEFAULT_SLUG);
  });

  test("an empty slug in the URL is ignored", () => {
    expect(startingCity({ search: "?ciudad=", stored: "goya" }).slug).toBe("goya");
  });

  test("an unknown slug in storage falls back to the default", () => {
    expect(startingCity({ search: "", stored: "ciudad-que-no-existe" }).slug).toBe(DEFAULT_SLUG);
  });

  test("an unknown slug never becomes the city, whatever the text says", () => {
    const hostile = "<img src=x onerror=alert(1)>";
    const city = startingCity({ search: `?ciudad=${encodeURIComponent(hostile)}`, stored: null });

    expect(city).toBe(requireCity(DEFAULT_SLUG));
    expect(findCity(hostile)).toBeNull();
  });

  test("the other query parameters do not change the choice", () => {
    expect(startingCity({ search: "?foo=1&ciudad=santa-fe", stored: null }).slug).toBe("santa-fe");
  });
});

describe("searchWithCity", () => {
  test("writes the slug as ?ciudad= when the URL has no query", () => {
    expect(searchWithCity("", requireCity("goya"))).toBe("?ciudad=goya");
  });

  test("replaces an earlier choice and keeps the other parameters", () => {
    expect(searchWithCity("?foo=1&ciudad=goya", requireCity("rosario"))).toBe(
      "?foo=1&ciudad=rosario",
    );
  });
});
