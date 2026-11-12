// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { useElementWidth } from "./use-element-width";

const CONTENT_WIDTH = 480;
const BORDER_BOX_WIDTH = 520;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("the chart width follows the content box, not the border box", () => {
  vi.stubGlobal("ResizeObserver", ContentBoxObserver);

  render(<WidthProbe />);

  expect(screen.getByTestId("width").textContent).toBe(String(CONTENT_WIDTH));
});

function WidthProbe() {
  const measured = useElementWidth();
  return (
    <div ref={measured.ref} data-testid="width">
      {measured.width}
    </div>
  );
}

class ContentBoxObserver {
  private readonly onResize: () => void;

  constructor(onResize: () => void) {
    this.onResize = onResize;
  }

  observe(element: Element): void {
    Object.defineProperty(element, "clientWidth", { configurable: true, value: CONTENT_WIDTH });
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, BORDER_BOX_WIDTH, 200),
    );
    this.onResize();
  }

  disconnect(): void {
    /* The chart hook disconnects on unmount. This stub has nothing to release. */
  }
}
