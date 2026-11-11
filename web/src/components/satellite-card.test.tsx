// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";

import { SATELLITE_ALL_ERROR_TEXT, SATELLITE_SUBTITLE } from "../lib/constants";
import { formatHeightMeters } from "../lib/height-centimeters";
import { type SatelliteImageView, type SatelliteView, satelliteViewFor } from "../lib/satellite";
import { requireCity } from "../test/builders";
import { satelliteDataFixture } from "../test/satellite-fixture";
import { SatelliteCard } from "./satellite-card";

const NBSP = "\u00A0";
const SPLIT_PROPERTY = "--split";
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

function slider(): HTMLElement {
  return screen.getByRole("slider");
}

function frame(container: HTMLElement): HTMLElement {
  const element = container.querySelector<HTMLElement>(".satellite-frame");
  if (element === null) {
    throw new Error("the comparison frame is missing");
  }
  return element;
}

function labelTitle(side: "latest" | "normal"): string | null | undefined {
  return document.querySelector(`.satellite-label-${side} .satellite-label-title`)?.textContent;
}

function labelSummary(side: "latest" | "normal"): string | null | undefined {
  return document.querySelector(`.satellite-label-${side} .satellite-label-summary a`)?.textContent;
}

function markerPercents(
  container: HTMLElement,
): Array<{ name: string; left: string; top: string }> {
  return Array.from(container.querySelectorAll<HTMLElement>(".satellite-marker")).map((marker) => ({
    name: marker.textContent ?? "",
    left: marker.style.left,
    top: marker.style.top,
  }));
}

function imageIn(container: HTMLElement, side: "latest" | "normal"): HTMLImageElement | null {
  return container.querySelector<HTMLImageElement>(`.satellite-layer-${side} img`);
}

describe("the comparator markup", () => {
  test("the slider has the accessible label, the range and the percentage", () => {
    renderCity("paso-de-la-patria");
    const view = satelliteViewFor(requireCity("paso-de-la-patria"), satelliteDataFixture);

    expect(slider().getAttribute("aria-label")).toBe(view?.compareLabel);
    expect(slider().getAttribute("aria-valuemin")).toBe("0");
    expect(slider().getAttribute("aria-valuemax")).toBe("100");
    expect(slider().getAttribute("aria-valuenow")).toBe("50");
    expect(slider().getAttribute("aria-valuetext")).toBe(`50${NBSP}%`);
    expect(slider().tabIndex).toBe(0);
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

  test("the labels show the title above the linked date and height", () => {
    renderCity("paso-de-la-patria");
    const view = pairView("paso-de-la-patria");

    expect(labelTitle("latest")).toBe("◀ Última imagen");
    expect(labelSummary("latest")).toBe(view?.latest.summary);
    expect(labelTitle("normal")).toBe("Nivel normal ▶");
    expect(labelSummary("normal")).toBe(view?.normal.summary);
    expect(
      document
        .querySelector(".satellite-label-latest .satellite-label-summary a")
        ?.getAttribute("href"),
    ).toBe(view?.latest.worldviewUrl);
    expect(
      document
        .querySelector(".satellite-label-normal .satellite-label-summary a")
        ?.getAttribute("href"),
    ).toBe(view?.normal.worldviewUrl);
  });

  test("the subtitle and footer use the approved copy", () => {
    renderCity("paso-de-la-patria");
    const view = pairView("paso-de-la-patria");
    const html = renderToStaticMarkup(<SatelliteCard view={pairView("paso-de-la-patria")} />);

    expect(document.querySelector(".satellite-card-lead")?.textContent).toBe(SATELLITE_SUBTITLE);
    expect(document.querySelector(".satellite-attribution")?.textContent).toBe(
      `Última imagen: la más reciente sin nubes. Nivel normal: un día con altura cerca de la mediana de ${view?.normalMonthLabel} (${view?.normalMedianText}, 1996–2025). NASA Worldview · alturas INA (Inst. Nacional del Agua), serie ${view?.seriesId}.`,
    );
    expect(html).not.toMatch(FORBIDDEN_WORDS);
  });
});

describe("the layout of the section", () => {
  test("the labels sit under the image, outside its frame", () => {
    const { container } = renderCity("paso-de-la-patria");

    expect(frame(container).contains(container.querySelector(".satellite-labels"))).toBe(false);
    expect(container.querySelector(".satellite-labels")).not.toBeNull();
  });

  test("the place marks are hidden from assistive technology and sit inside the image", () => {
    const { container } = renderCity("paso-de-la-patria");
    const marks = container.querySelectorAll(".satellite-marker");

    expect(marks).toHaveLength(3);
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

    expect(markerPercents(container).map((mark) => mark.name)).toEqual([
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

describe("the comparator from the keyboard", () => {
  test("the arrow keys move the division by 5 percent and show it in the frame", () => {
    const { container } = renderCity("paso-de-la-patria");

    fireEvent.keyDown(slider(), { key: "ArrowRight" });
    expect(slider().getAttribute("aria-valuenow")).toBe("55");
    expect(frame(container).style.getPropertyValue(SPLIT_PROPERTY)).toBe("55%");

    fireEvent.keyDown(slider(), { key: "ArrowLeft" });
    fireEvent.keyDown(slider(), { key: "ArrowLeft" });
    expect(slider().getAttribute("aria-valuenow")).toBe("45");
  });

  test("Home and End take the division to the two ends", () => {
    renderCity("paso-de-la-patria");

    fireEvent.keyDown(slider(), { key: "End" });
    expect(slider().getAttribute("aria-valuenow")).toBe("100");
    expect(slider().getAttribute("aria-valuetext")).toBe(`100${NBSP}%`);

    fireEvent.keyDown(slider(), { key: "Home" });
    expect(slider().getAttribute("aria-valuenow")).toBe("0");
  });
});

describe("the comparator from the pointer", () => {
  test("dragging the bar follows the pointer across the frame", () => {
    const { container } = renderCity("paso-de-la-patria");
    vi.spyOn(frame(container), "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 200, 100),
    );

    fireEvent.pointerDown(slider(), { pointerId: 1, clientX: 100 });
    fireEvent.pointerMove(slider(), { pointerId: 1, clientX: 150 });
    expect(slider().getAttribute("aria-valuenow")).toBe("75");

    fireEvent.pointerMove(slider(), { pointerId: 1, clientX: 20 });
    expect(slider().getAttribute("aria-valuenow")).toBe("10");
  });

  test("moving without a press does not move the division", () => {
    const { container } = renderCity("paso-de-la-patria");
    vi.spyOn(frame(container), "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 200, 100),
    );

    fireEvent.pointerMove(slider(), { pointerId: 1, clientX: 150 });
    expect(slider().getAttribute("aria-valuenow")).toBe("50");
  });

  test("releasing the bar stops the drag", () => {
    const { container } = renderCity("paso-de-la-patria");
    vi.spyOn(frame(container), "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 200, 100),
    );

    fireEvent.pointerDown(slider(), { pointerId: 1, clientX: 100 });
    fireEvent.pointerUp(slider(), { pointerId: 1 });
    fireEvent.pointerMove(slider(), { pointerId: 1, clientX: 150 });
    expect(slider().getAttribute("aria-valuenow")).toBe("50");
  });
});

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
    expect(container.querySelectorAll(".satellite-label")).toHaveLength(0);
  });

  test("when the manifest is empty the layout still renders the no-image card", () => {
    const emptyManifest = { referenceMonth: 0, cities: [] };
    const view = satelliteViewFor(requireCity("paso-de-la-patria"), emptyManifest);

    const { container } = render(<SatelliteCard view={view} />);

    expect(screen.getByTestId("satellite-card")).not.toBeNull();
    expect(screen.getAllByText(SATELLITE_ALL_ERROR_TEXT)).toHaveLength(1);
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.querySelectorAll(".satellite-pin")).toHaveLength(0);
    expect(container.querySelectorAll(".satellite-label")).toHaveLength(0);
    expect(container.querySelectorAll(".satellite-attribution")).toHaveLength(0);
  });
});

describe("the cities without a pair", () => {
  test.each(SATELLITE_VIEWLESS_CITIES)("%s exports as an empty string", (_slug) => {
    const html = renderToStaticMarkup(<SatelliteCard view={null} />);

    expect(html).toBe("");
  });
});
