// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { CITIES } from "../lib/constants";
import { requireCity } from "../test/builders";
import { CitySelect } from "./city-select";

afterEach(() => {
  cleanup();
});

test("the selector is a native select labelled Ciudad with every city", () => {
  render(<CitySelect selected={requireCity("paso-de-la-patria")} onChoose={() => undefined} />);

  const select = screen.getByRole("combobox", { name: "Ciudad" });
  expect(select.tagName).toBe("SELECT");
  expect(select.querySelectorAll("option")).toHaveLength(CITIES.length);
  expect((select as HTMLSelectElement).value).toBe("paso-de-la-patria");
});

test("the cities are grouped in optgroups by river", () => {
  render(<CitySelect selected={requireCity("paso-de-la-patria")} onChoose={() => undefined} />);

  const groups = Array.from(document.querySelectorAll("optgroup"), (group) => group.label);
  expect(groups).toEqual(["Río Paraná", "Río Paraguay", "Río Uruguay"]);
});

test("choosing an option reports its slug", () => {
  const chosen: string[] = [];
  render(
    <CitySelect
      selected={requireCity("paso-de-la-patria")}
      onChoose={(slug) => {
        chosen.push(slug);
      }}
    />,
  );

  fireEvent.change(screen.getByRole("combobox", { name: "Ciudad" }), {
    target: { value: "rosario" },
  });

  expect(chosen).toEqual(["rosario"]);
});
