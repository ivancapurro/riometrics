import { type RefObject, useLayoutEffect, useRef, useState } from "react";

import { DEFAULT_PLOT_WIDTH } from "../lib/series-chart-geometry";

export type ElementWidth = {
  ref: RefObject<HTMLDivElement | null>;
  width: number;
};

export type ElementHeight = {
  ref: RefObject<HTMLDivElement | null>;
  height: number;
};

export function useElementWidth(): ElementWidth {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(DEFAULT_PLOT_WIDTH);
  useLayoutEffect(
    () =>
      observeSize(ref.current, (element) => {
        if (element.clientWidth > 0) {
          setWidth(element.clientWidth);
        }
      }),
    [],
  );
  return { ref, width };
}

/** 0 while the element has no box of its own, for example under `display: contents`. */
export function useElementHeight(): ElementHeight {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => observeSize(ref.current, (element) => setHeight(element.clientHeight)), []);
  return { ref, height };
}

function observeSize(
  element: HTMLElement | null,
  onSize: (element: HTMLElement) => void,
): (() => void) | undefined {
  if (element === null) {
    return undefined;
  }
  onSize(element);
  if (typeof ResizeObserver === "undefined") {
    return undefined;
  }
  const observer = new ResizeObserver(() => onSize(element));
  observer.observe(element);
  return () => observer.disconnect();
}
