import { type RefObject, useEffect, useRef, useState } from "react";

import { DEFAULT_PLOT_WIDTH } from "../lib/series-chart-geometry";

export type ElementWidth = {
  ref: RefObject<HTMLDivElement | null>;
  width: number;
};

export function useElementWidth(): ElementWidth {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(DEFAULT_PLOT_WIDTH);
  useEffect(() => {
    const element = ref.current;
    if (element === null) {
      return undefined;
    }
    return observeWidth(element, setWidth);
  }, []);
  return { ref, width };
}

function observeWidth(element: HTMLElement, onWidth: (width: number) => void): () => void {
  if (typeof ResizeObserver === "undefined") {
    return () => undefined;
  }
  const observer = new ResizeObserver(() => {
    const measured = element.getBoundingClientRect().width;
    if (measured > 0) {
      onWidth(measured);
    }
  });
  observer.observe(element);
  return () => observer.disconnect();
}
