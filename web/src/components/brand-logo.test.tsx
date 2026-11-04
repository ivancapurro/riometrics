// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { BRAND_NAME } from "../lib/constants";
import { BrandLogo } from "./brand-logo";

afterEach(() => {
  cleanup();
});

test("the logo has the accessible name Riometrics", () => {
  render(<BrandLogo />);

  expect(screen.getByRole("img", { name: BRAND_NAME })).toBeTruthy();
});

test("the letters and the rule are hidden from assistive tech, so the name is read once", () => {
  render(<BrandLogo />);

  const logo = screen.getByRole("img", { name: BRAND_NAME });
  const hidden = logo.querySelectorAll('[aria-hidden="true"]');

  expect(hidden.length).toBe(3);
  expect(logo.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
});

test("the visible letters spell Riometrics with the rule in place of the i", () => {
  render(<BrandLogo />);

  const logo = screen.getByRole("img", { name: BRAND_NAME });
  const [lead, tail] = [...logo.querySelectorAll("span")].map((span) => span.textContent);

  expect(`${lead}i${tail}`).toBe(BRAND_NAME);
});
