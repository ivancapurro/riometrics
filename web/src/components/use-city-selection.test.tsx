// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";

import { DEFAULT_CITY_SLUG, LAST_CITY_STORAGE_KEY } from "../lib/constants";
import { useCitySelection } from "./use-city-selection";

const CHOSEN_SLUG = "goya";

function CityProbe() {
  const { city, choose } = useCitySelection();
  return (
    <>
      <p data-testid="city">{city.slug}</p>
      <button type="button" onClick={() => choose(CHOSEN_SLUG)}>
        elegir
      </button>
    </>
  );
}

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
});

test("the page opens on the city named in the URL", async () => {
  window.history.replaceState(null, "", "/?ciudad=rosario");

  render(<CityProbe />);

  expect((await screen.findByTestId("city")).textContent).toBe("rosario");
});

test("with no URL choice the page opens on the last city chosen on this browser", async () => {
  window.localStorage.setItem(LAST_CITY_STORAGE_KEY, "formosa");

  render(<CityProbe />);

  expect((await screen.findByTestId("city")).textContent).toBe("formosa");
});

test("with neither the page opens on Paso de la Patria", async () => {
  render(<CityProbe />);

  expect((await screen.findByTestId("city")).textContent).toBe(DEFAULT_CITY_SLUG);
});

test("an invalid slug in the URL opens on the default and does not break the page", async () => {
  window.history.replaceState(null, "", "/?ciudad=no-existe");

  render(<CityProbe />);

  expect((await screen.findByTestId("city")).textContent).toBe(DEFAULT_CITY_SLUG);
});

test("choosing a city writes it to the URL and to localStorage", async () => {
  window.history.replaceState(null, "", "/?foo=1");
  render(<CityProbe />);

  fireEvent.click(screen.getByRole("button", { name: "elegir" }));

  expect((await screen.findByTestId("city")).textContent).toBe(CHOSEN_SLUG);
  expect(window.location.search).toBe(`?foo=1&ciudad=${CHOSEN_SLUG}`);
  expect(window.localStorage.getItem(LAST_CITY_STORAGE_KEY)).toBe(CHOSEN_SLUG);
});
