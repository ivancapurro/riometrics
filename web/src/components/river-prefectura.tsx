"use client";

import type { PrefecturaPanel } from "./use-prefectura-load";

export type RiverPrefecturaProps = {
  panel: PrefecturaPanel;
};

export function RiverPrefectura({ panel }: RiverPrefecturaProps) {
  if (panel.kind !== "ready" && panel.kind !== "unavailable") {
    return null;
  }

  return (
    <p className="river-prefectura" data-testid="prefectura-line">
      {panel.line}
    </p>
  );
}
