// @vitest-environment happy-dom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import {
  CLIMATE_OUTLOOK_DISCLAIMER,
  CLIMATE_OUTLOOK_ITEMS,
  CLIMATE_OUTLOOK_TITLE,
} from "../lib/constants";
import { ClimateOutlook } from "./climate-outlook";

afterEach(() => {
  cleanup();
});

test("the outlook title and the not-a-height-forecast disclaimer are visible", () => {
  render(<ClimateOutlook />);

  expect(screen.getByRole("heading", { name: CLIMATE_OUTLOOK_TITLE })).toBeTruthy();
  expect(screen.getByTestId("climate-disclaimer").textContent).toBe(CLIMATE_OUTLOOK_DISCLAIMER);
});

test("each source shows its name, its date, and a link that opens in a new tab", () => {
  render(<ClimateOutlook />);

  const items = screen.getAllByTestId("climate-item");
  expect(items).toHaveLength(CLIMATE_OUTLOOK_ITEMS.length);
  items.forEach((element, index) => {
    const item = CLIMATE_OUTLOOK_ITEMS[index];
    if (item === undefined) {
      throw new Error("missing climate outlook item");
    }
    const link = within(element).getByRole("link", { name: item.linkText });
    expect(link.getAttribute("href")).toBe(item.url);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(element.textContent).toContain(item.source);
  });
});
