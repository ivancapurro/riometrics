// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";

import { CITIES } from "../lib/constants";
import { satelliteViewFor } from "../lib/satellite";
import { requireCity } from "../test/builders";
import { SatelliteCard } from "./satellite-card";

const NBSP = "\u00A0";
const SPLIT_PROPERTY = "--split";
const FORBIDDEN_WORDS = /\b(hoy|ahora|actual|en vivo|récord|máximo histórico|la mayor crecida)\b/i;
const NASA_ENDORSEMENT = /según la NASA|respald|avala|logo/i;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderCity(slug: string) {
  return render(<SatelliteCard city={requireCity(slug)} />);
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

function labelText(side: "dry" | "flood"): string | null | undefined {
  return document.querySelector(`.satellite-label-${side} .satellite-label-height`)?.textContent;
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

function imageIn(container: HTMLElement, side: "dry" | "flood"): HTMLImageElement | null {
  return container.querySelector<HTMLImageElement>(`.satellite-layer-${side} img`);
}

describe("the comparator markup", () => {
  test("the slider has the accessible label, the range and the percentage", () => {
    renderCity("paso-de-la-patria");

    expect(slider().getAttribute("aria-label")).toBe(
      "Comparar bajante del 22/01/2022 y crecida del 22/01/2016",
    );
    expect(slider().getAttribute("aria-valuemin")).toBe("0");
    expect(slider().getAttribute("aria-valuemax")).toBe("100");
    expect(slider().getAttribute("aria-valuenow")).toBe("50");
    expect(slider().getAttribute("aria-valuetext")).toBe(`50${NBSP}%`);
    expect(slider().tabIndex).toBe(0);
  });

  test("each image has its size fixed, loads lazily, and carries its alt text", () => {
    const { container } = renderCity("paso-de-la-patria");
    const dry = imageIn(container, "dry");
    const flood = imageIn(container, "flood");

    expect(dry?.getAttribute("src")).toBe("/satelite/wv_paso_2022-01-22.jpg");
    expect(flood?.getAttribute("src")).toBe("/satelite/wv_paso_2016-01-22.jpg");
    for (const image of [dry, flood]) {
      expect(image?.getAttribute("width")).toBe("712");
      expect(image?.getAttribute("height")).toBe("488");
      expect(image?.getAttribute("loading")).toBe("lazy");
    }
    expect(dry?.alt).toContain(`Altura en Paso de la Patria: 0,42${NBSP}m.`);
  });

  test("the labels show the city's own height with its arrow, and the date under it", () => {
    renderCity("corrientes");

    expect(labelText("dry")).toBe(`◀ Bajante · 0,07${NBSP}m`);
    expect(labelText("flood")).toBe(`Crecida · 7,37${NBSP}m ▶`);
    expect(document.querySelector(".satellite-label-dry .satellite-label-date")?.textContent).toBe(
      "22/01/2022",
    );
    expect(
      document.querySelector(".satellite-label-flood .satellite-label-date")?.textContent,
    ).toBe("22/01/2016");
  });

  test("the lead names the city and both years, and the footer is one line with the Worldview links", () => {
    renderCity("paso-de-la-patria");
    const attribution = document.querySelector(".satellite-attribution");
    const links = within(attribution as HTMLElement).getAllByRole("link");

    expect(document.querySelector(".satellite-card-lead")?.textContent).toBe(
      "Paso de la Patria con el río bajo (2022) y crecido (2016). Mové la barra.",
    );
    expect(attribution?.textContent).toBe(
      "NASA Worldview (2022 · 2016) · alturas INA, serie 18 · puede haber nubes",
    );
    expect(links.map((link) => link.textContent)).toEqual(["2022", "2016"]);
    for (const link of links) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
    expect(links[0]?.getAttribute("href")).toBe(
      "https://worldview.earthdata.nasa.gov/?v=-59.1,-27.65,-58.3,-27.1&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2022-01-22-T15:00:00Z",
    );
    expect(links[1]?.getAttribute("href")).toBe(
      "https://worldview.earthdata.nasa.gov/?v=-59.1,-27.65,-58.3,-27.1&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2016-01-22-T15:00:00Z",
    );
  });

  test("a negative height keeps its minus sign and the card has no note under the footer", () => {
    const { container } = renderCity("santa-fe");

    expect(labelText("dry")).toBe(`◀ Bajante · -0,22${NBSP}m`);
    expect(container.querySelector(".satellite-card-note")).toBeNull();
    expect(container.querySelector(".satellite-card-caption")).toBeNull();
  });
});

describe("the layout of the section", () => {
  test("the Bajante and Crecida labels sit under the image, outside its frame", () => {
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

  test("the marks name Paso de la Patria and Corrientes, and the river", () => {
    const { container } = renderCity("corrientes");

    expect(markerPercents(container).map((mark) => mark.name)).toEqual([
      "Paso de la Patria",
      "Corrientes",
      "río Paraná",
    ]);
  });

  test("the markup has no style attribute, because the CSP blocks inline styles", () => {
    const html = renderToStaticMarkup(<SatelliteCard city={requireCity("paso-de-la-patria")} />);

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
  test("a failed dry image shows its own message with its date, and the other image stays", () => {
    const { container } = renderCity("paso-de-la-patria");

    fireEvent.error(imageIn(container, "dry") as HTMLImageElement);

    expect(screen.getByTestId("satellite-error-dry").textContent).toBe(
      "No se pudo cargar la imagen del 22/01/2022.",
    );
    expect(imageIn(container, "dry")).toBeNull();
    expect(imageIn(container, "flood")).not.toBeNull();
    expect(slider()).toBeTruthy();
  });

  test("a failed flood image shows its message with the 2016 date", () => {
    const { container } = renderCity("paso-de-la-patria");

    fireEvent.error(imageIn(container, "flood") as HTMLImageElement);

    expect(screen.getByTestId("satellite-error-flood").textContent).toBe(
      "No se pudo cargar la imagen del 22/01/2016.",
    );
  });

  test("when both images fail, one message replaces the comparator and no empty frame stays", () => {
    const { container } = renderCity("paso-de-la-patria");

    fireEvent.error(imageIn(container, "dry") as HTMLImageElement);
    fireEvent.error(imageIn(container, "flood") as HTMLImageElement);

    expect(screen.getByTestId("satellite-error-all").textContent).toBe(
      "No se pudieron cargar las imágenes de satélite.",
    );
    expect(screen.queryByRole("slider")).toBeNull();
    expect(container.querySelector(".satellite-frame")).toBeNull();
    expect(screen.getByRole("heading", { name: "El río desde el satélite" })).toBeTruthy();
  });
});

describe("the wording of the section", () => {
  test.each(CITIES.filter((city) => satelliteViewFor(city) !== null).map((city) => [city.slug]))(
    "%s never says hoy, ahora, actual, en vivo, récord or the biggest flood",
    (slug) => {
      const html = renderToStaticMarkup(<SatelliteCard city={requireCity(slug)} />);

      expect(html).not.toMatch(FORBIDDEN_WORDS);
    },
  );

  test("the section never says the NASA endorses the page or its conclusions", () => {
    const html = renderToStaticMarkup(<SatelliteCard city={requireCity("rosario")} />);

    expect(html).not.toMatch(NASA_ENDORSEMENT);
  });

  test("a city without a pair renders nothing", () => {
    expect(renderToStaticMarkup(<SatelliteCard city={requireCity("goya")} />)).toBe("");
  });
});
