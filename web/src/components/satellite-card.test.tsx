// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";

import {
  SATELLITE_ALL_ERROR_TEXT,
  SATELLITE_INFO_LABEL,
  SATELLITE_INFO_TEXT,
  SATELLITE_SUBTITLE,
} from "../lib/constants";
import { formatHeightMeters } from "../lib/height-centimeters";
import { type SatelliteImageView, type SatelliteView, satelliteViewFor } from "../lib/satellite";
import { requireCity } from "../test/builders";
import { satelliteDataFixture } from "../test/satellite-fixture";
import { SatelliteCard } from "./satellite-card";

const FORBIDDEN_WORDS = /\b(bajante|crecida|puede haber nubes)\b/i;
const SATELLITE_VIEWLESS_CITIES = [
  "goya",
  "formosa",
  "santo-tome",
  "paso-de-los-libres",
  "concordia",
  "concepcion-del-uruguay",
  "gualeguaychu",
] as const;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderCity(slug: string) {
  return render(<SatelliteCard view={pairView(slug)} />);
}

function pairView(
  slug: string,
): SatelliteView & { latest: SatelliteImageView; normal: SatelliteImageView } {
  const view = satelliteViewFor(requireCity(slug), satelliteDataFixture);
  if (view === null || view.latest === null || view.normal === null) {
    throw new Error(`Expected satellite pair for ${slug}`);
  }
  return view as SatelliteView & { latest: SatelliteImageView; normal: SatelliteImageView };
}

function frame(container: HTMLElement): HTMLElement {
  const element = container.querySelector<HTMLElement>(".satellite-frame");
  if (element === null) {
    throw new Error("the comparison frame is missing");
  }
  return element;
}

function markerPercents(container: ParentNode): Array<{ name: string; left: string; top: string }> {
  return Array.from(container.querySelectorAll<HTMLElement>(".satellite-marker")).map((marker) => ({
    name: marker.textContent ?? "",
    left: marker.style.left,
    top: marker.style.top,
  }));
}

function imageIn(container: HTMLElement, side: "latest" | "normal"): HTMLImageElement | null {
  return container.querySelector<HTMLImageElement>(`.satellite-side-${side} img`);
}

describe("the side by side comparison", () => {
  test("before and after show the date and the height in large text, with no slider", () => {
    const { container } = renderCity("paso-de-la-patria");
    const city = satelliteDataFixture.cities.find((item) => item.slug === "paso-de-la-patria");
    const normal = city?.normals.find((item) => item.month === satelliteDataFixture.referenceMonth);
    if (city?.latest == null || normal === undefined) {
      throw new Error("Missing fixture for paso-de-la-patria");
    }
    const sides = container.querySelectorAll(".satellite-side");

    expect(screen.queryByRole("slider")).toBeNull();
    expect(sides).toHaveLength(2);
    expect(sides[0]?.classList.contains("satellite-side-normal")).toBe(true);
    expect(sides[1]?.classList.contains("satellite-side-latest")).toBe(true);
    expect(sides[0]?.querySelector(".satellite-side-date")?.textContent).toBe(normal.date);
    expect(sides[0]?.querySelector(".satellite-side-height")?.textContent).toBe(
      formatHeightMeters(normal.heightCm),
    );
    expect(sides[1]?.querySelector(".satellite-side-date")?.textContent).toBe(city.latest.date);
    expect(sides[1]?.querySelector(".satellite-side-height")?.textContent).toBe(
      formatHeightMeters(city.latest.heightCm),
    );
    expect(sides[0]?.querySelector("img")).not.toBeNull();
    expect(sides[1]?.querySelector("img")).not.toBeNull();
  });
});

describe("the comparator markup", () => {
  test("the comparison names the two dates for assistive technology", () => {
    const { container } = renderCity("paso-de-la-patria");
    const view = satelliteViewFor(requireCity("paso-de-la-patria"), satelliteDataFixture);

    expect(container.querySelector(".satellite-pair")?.getAttribute("aria-label")).toBe(
      view?.compareLabel,
    );
    expect(screen.queryByRole("slider")).toBeNull();
  });

  test("each image has its size fixed, loads lazily, and carries its alt text", () => {
    const { container } = renderCity("paso-de-la-patria");
    const latest = imageIn(container, "latest");
    const normal = imageIn(container, "normal");
    const city = satelliteDataFixture.cities.find((item) => item.slug === "paso-de-la-patria");
    if (city === undefined || city.latest === null) {
      throw new Error("Missing fixture for paso-de-la-patria");
    }
    const normalImage = city.normals.find(
      (item) => item.month === satelliteDataFixture.referenceMonth,
    );
    if (normalImage === undefined) {
      throw new Error("Missing normal fixture for paso-de-la-patria");
    }

    expect(latest?.getAttribute("src")).toBe(city.latest.imagePath);
    expect(normal?.getAttribute("src")).toBe(normalImage.imagePath);
    for (const image of [latest, normal]) {
      expect(image?.getAttribute("width")).toBe("712");
      expect(image?.getAttribute("height")).toBe("488");
      expect(image?.getAttribute("loading")).toBe("lazy");
    }
    expect(latest?.alt).toContain(
      `Altura en Paso de la Patria: ${formatHeightMeters(city.latest.heightCm)}.`,
    );
  });

  test("each side names itself above its date and height", () => {
    renderCity("paso-de-la-patria");

    expect(
      document.querySelector(".satellite-side-latest .satellite-side-label")?.textContent,
    ).toBe("Última imagen");
    expect(
      document.querySelector(".satellite-side-normal .satellite-side-label")?.textContent,
    ).toBe("Nivel normal");
    expect(document.querySelector(".satellite-side a")).toBeNull();
  });

  test("the subtitle and footer use the approved copy", () => {
    renderCity("paso-de-la-patria");
    const view = pairView("paso-de-la-patria");
    const html = renderToStaticMarkup(<SatelliteCard view={pairView("paso-de-la-patria")} />);

    expect(document.querySelector(".satellite-card-lead")?.textContent).toBe(SATELLITE_SUBTITLE);
    expect(document.querySelector(".satellite-attribution")?.textContent).toBe(
      `Última imagen: la más reciente sin nubes. Nivel normal: un día con altura cerca de la mediana de ${view?.normalMonthLabel} (${view?.normalMedianText}, 1996–2025). Copernicus Sentinel-2 · alturas INA (Inst. Nacional del Agua), serie ${view?.seriesId}.`,
    );
    expect(html).not.toMatch(FORBIDDEN_WORDS);
  });

  test("the info toggletip clarifies how the latest clear image is selected", () => {
    renderCity("paso-de-la-patria");

    const trigger = screen.getByRole("button", { name: SATELLITE_INFO_LABEL });
    const tooltipId = trigger.getAttribute("popovertarget");
    const tooltip = tooltipId === null ? null : document.getElementById(tooltipId);

    expect(trigger.getAttribute("type")).toBe("button");
    expect(trigger.getAttribute("popovertargetaction")).toBe("show");
    expect(trigger.getAttribute("interestfor")).toBe(tooltipId);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(tooltip?.getAttribute("popover")).toBe("hint");
    expect(tooltip?.getAttribute("role")).toBe("tooltip");
    expect(tooltip?.textContent).toBe(SATELLITE_INFO_TEXT);
    expect(tooltip?.previousElementSibling).toBe(trigger);
  });

  test("the info toggletip syncs aria-expanded on toggle events", () => {
    renderCity("paso-de-la-patria");
    const trigger = screen.getByRole("button", { name: SATELLITE_INFO_LABEL });
    const tooltip = document.getElementById(trigger.getAttribute("popovertarget") ?? "");
    if (tooltip === null) {
      throw new Error("Expected satellite info tooltip");
    }

    fireEvent(tooltip, Object.assign(new Event("toggle"), { newState: "open" }));
    expect(trigger.getAttribute("aria-expanded")).toBe("true");

    fireEvent(tooltip, Object.assign(new Event("toggle"), { newState: "closed" }));
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("the layout of the section", () => {
  test("the labels sit under the image, outside its frame", () => {
    const { container } = renderCity("paso-de-la-patria");

    expect(frame(container).contains(container.querySelector(".satellite-side-caption"))).toBe(
      false,
    );
    expect(container.querySelector(".satellite-side-caption")).not.toBeNull();
  });

  test("the place marks are hidden from assistive technology and sit inside the image", () => {
    const { container } = renderCity("paso-de-la-patria");
    const marks = container.querySelectorAll(".satellite-marker");

    expect(marks).toHaveLength(6);
    for (const mark of marks) {
      expect(mark.getAttribute("aria-hidden")).toBe("true");
    }
    for (const { left, top } of markerPercents(container)) {
      expect(inPercentRange(left)).toBe(true);
      expect(inPercentRange(top)).toBe(true);
    }
  });

  test("the marks name Paso de la Patria, Corrientes, and the river", () => {
    const { container } = renderCity("corrientes");

    const side = container.querySelector(".satellite-side-normal");
    if (side === null) {
      throw new Error("the normal side is missing");
    }
    expect(markerPercents(side).map((mark) => mark.name)).toEqual([
      "Paso de la Patria",
      "Corrientes",
      "río Paraná",
    ]);
  });

  test("the markup has no style attribute, because the CSP blocks inline styles", () => {
    const html = renderToStaticMarkup(<SatelliteCard view={pairView("paso-de-la-patria")} />);

    expect(html).not.toContain(" style=");
  });
});

function inPercentRange(value: string): boolean {
  const percent = Number.parseFloat(value);
  return value.endsWith("%") && percent >= 0 && percent <= 100;
}

describe("when an image fails", () => {
  test("a failed latest image shows its own message with its date, and the other image stays", () => {
    const { container } = renderCity("paso-de-la-patria");
    pairView("paso-de-la-patria");

    fireEvent.error(imageIn(container, "latest") as HTMLImageElement);

    expect(screen.getByTestId("satellite-error-latest").textContent).toBe(SATELLITE_ALL_ERROR_TEXT);
    expect(imageIn(container, "latest")).toBeNull();
    expect(imageIn(container, "normal")).not.toBeNull();
    expect(screen.queryByRole("slider")).toBeNull();
  });

  test("a failed normal image shows its message with the normal date", () => {
    const { container } = renderCity("paso-de-la-patria");
    pairView("paso-de-la-patria");

    fireEvent.error(imageIn(container, "normal") as HTMLImageElement);

    expect(screen.getByTestId("satellite-error-normal").textContent).toBe(SATELLITE_ALL_ERROR_TEXT);
  });

  test("when both images fail the card shows the all-error message", () => {
    const { container } = renderCity("paso-de-la-patria");

    fireEvent.error(imageIn(container, "latest") as HTMLImageElement);
    fireEvent.error(imageIn(container, "normal") as HTMLImageElement);

    expect(screen.queryByTestId("satellite-error-all")).toBeNull();
    expect(screen.getAllByText(SATELLITE_ALL_ERROR_TEXT)).toHaveLength(1);
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.querySelectorAll(".satellite-pin")).toHaveLength(0);
    expect(container.querySelectorAll(".satellite-side-caption")).toHaveLength(0);
  });

  test("when the manifest is empty the layout still renders the no-image card", () => {
    const emptyManifest = { referenceMonth: 0, cities: [] };
    const view = satelliteViewFor(requireCity("paso-de-la-patria"), emptyManifest);

    const { container } = render(<SatelliteCard view={view} />);

    expect(screen.getByTestId("satellite-card")).not.toBeNull();
    expect(screen.getAllByText(SATELLITE_ALL_ERROR_TEXT)).toHaveLength(1);
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.querySelectorAll(".satellite-pin")).toHaveLength(0);
    expect(container.querySelectorAll(".satellite-side-caption")).toHaveLength(0);
    expect(container.querySelectorAll(".satellite-attribution")).toHaveLength(0);
  });
});

describe("the cities without a pair", () => {
  test.each(SATELLITE_VIEWLESS_CITIES)("%s exports as an empty string", (_slug) => {
    const html = renderToStaticMarkup(<SatelliteCard view={null} />);

    expect(html).toBe("");
  });
});
