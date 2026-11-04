import {
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";

import { SATELLITE_SPLIT_START_PERCENT } from "../lib/constants";
import { splitAfterKey, splitAtPoint } from "../lib/satellite-split";

/** Set through CSSOM, not through a style attribute, so the CSP keeps working. */
export const SPLIT_PROPERTY = "--split";

export type SatelliteSplitControl = {
  split: number;
  frameRef: RefObject<HTMLDivElement | null>;
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerEnd: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
};

export function useSatelliteSplit(): SatelliteSplitControl {
  const [split, setSplit] = useState(SATELLITE_SPLIT_START_PERCENT);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  useEffect(() => {
    frameRef.current?.style.setProperty(SPLIT_PROPERTY, `${split}%`);
  }, [split]);

  function moveTo(clientX: number): void {
    const frame = frameRef.current;
    if (frame === null) {
      return;
    }
    const next = splitAtPoint(clientX, frame.getBoundingClientRect());
    if (next !== null) {
      setSplit(next);
    }
  }

  return {
    split,
    frameRef,
    onPointerDown: (event) => {
      dragging.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event) => {
      if (dragging.current) {
        moveTo(event.clientX);
      }
    },
    onPointerEnd: () => {
      dragging.current = false;
    },
    onKeyDown: (event) => {
      const next = splitAfterKey(event.key, split);
      if (next === null) {
        return;
      }
      event.preventDefault();
      setSplit(next);
    },
  };
}
