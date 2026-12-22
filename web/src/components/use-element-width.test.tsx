// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { useElementHeight, useElementWidth } from "./use-element-width";

const CONTENT_WIDTH = 480;
const BORDER_BOX_WIDTH = 520;
const CONTENT_HEIGHT = 417;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("the chart width follows the content box, not the border box", () => {
  vi.stubGlobal("ResizeObserver", ContentBoxObserver);

  render(<WidthProbe />);

  expect(screen.getByTestId("width").textContent).toBe(String(CONTENT_WIDTH));
});

test("the height is 0 until the element has a box, and then follows its content box", () => {
  // Arrange
  const { rerender } = render(<HeightProbe key="no box" />);
  const withoutBox = screen.getByTestId("height").textContent;
  vi.stubGlobal("ResizeObserver", ContentBoxObserver);

  // Act
  rerender(<HeightProbe key="box" />);

  // Assert
  expect(withoutBox).toBe("0");
  expect(screen.getByTestId("height").textContent).toBe(String(CONTENT_HEIGHT));
});

function HeightProbe() {
  const measured = useElementHeight();
  return (
    <div ref={measured.ref} data-testid="height">
      {measured.height}
    </div>
  );
}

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
    Object.defineProperty(element, "clientHeight", { configurable: true, value: CONTENT_HEIGHT });
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, BORDER_BOX_WIDTH, 200),
    );
    this.onResize();
  }

  disconnect(): void {
    /* The chart hook disconnects on unmount. This stub has nothing to release. */
  }
}
