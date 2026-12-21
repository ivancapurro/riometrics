import { type RefObject, useEffect, useId, useRef, useState } from "react";

import { SATELLITE_INFO_LABEL, SATELLITE_INFO_TEXT, SATELLITE_TITLE } from "../lib/constants";
import { type SatelliteView, satelliteFooterText } from "../lib/satellite";
import { SatelliteCompare, type SatelliteFailures, type SatelliteSide } from "./satellite-compare";

const NO_FAILURES: SatelliteFailures = { latest: false, normal: false };

export type SatelliteCardProps = {
  view: SatelliteView | null;
};

export function SatelliteCard({ view }: SatelliteCardProps) {
  const [failures, markFailed] = useImageFailures();
  if (view === null) {
    return null;
  }
  return (
    <section
      className="satellite-card"
      aria-labelledby="satellite-card-title"
      data-testid="satellite-card"
    >
      <header className="satellite-card-header">
        <h2 id="satellite-card-title" className="satellite-card-title">
          {SATELLITE_TITLE}
        </h2>
        <SatelliteInfoToggletip />
      </header>
      <SatelliteBody view={view} failures={failures} onImageError={markFailed} />
    </section>
  );
}

function SatelliteInfoToggletip() {
  const tooltipId = useId();
  const tooltipRef = useRef<HTMLDivElement>(null);
  const expanded = useToggletipState(tooltipRef);
  const triggerProps: Record<string, string> = { interestfor: tooltipId };
  const tooltipProps: Record<string, string> = { popover: "hint" };

  return (
    <>
      <button
        type="button"
        className="satellite-info-button"
        aria-label={SATELLITE_INFO_LABEL}
        aria-expanded={expanded}
        popoverTarget={tooltipId}
        popoverTargetAction="show"
        {...triggerProps}
      >
        i
      </button>
      <div
        ref={tooltipRef}
        id={tooltipId}
        role="tooltip"
        className="satellite-tooltip"
        {...tooltipProps}
      >
        {SATELLITE_INFO_TEXT}
      </div>
    </>
  );
}

function useToggletipState(tooltipRef: RefObject<HTMLDivElement | null>): boolean {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const tooltip = tooltipRef.current;
    if (tooltip === null) {
      return;
    }
    const hintSupported = supportsHintPopover();
    const onToggle = (event: Event) => {
      setExpanded(toggleEventState(event) === "open");
    };
    const onBeforeToggle = (event: Event) => {
      if (!hintSupported && toggleEventState(event) === "open") {
        tooltip.setAttribute("popover", "auto");
      }
    };
    tooltip.addEventListener("toggle", onToggle);
    tooltip.addEventListener("beforetoggle", onBeforeToggle);
    return () => {
      tooltip.removeEventListener("toggle", onToggle);
      tooltip.removeEventListener("beforetoggle", onBeforeToggle);
    };
  }, [tooltipRef]);

  return expanded;
}

function toggleEventState(event: Event): string | undefined {
  return (event as Event & { newState?: string }).newState;
}

function supportsHintPopover(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  const probe = document.createElement("div") as HTMLDivElement & { popover?: string };
  probe.popover = "hint";
  return probe.popover === "hint";
}

function useImageFailures(): [SatelliteFailures, (side: SatelliteSide) => void] {
  const [failures, setFailures] = useState<SatelliteFailures>(NO_FAILURES);
  const markFailed = (side: SatelliteSide) => {
    setFailures((current) => ({ ...current, [side]: true }));
  };
  return [failures, markFailed];
}

type SatelliteBodyProps = {
  view: SatelliteView;
  failures: SatelliteFailures;
  onImageError: (side: SatelliteSide) => void;
};

function SatelliteBody({ view, failures, onImageError }: SatelliteBodyProps) {
  const visibleImage = hasVisibleImage(view, failures);
  return (
    <>
      <p className="satellite-card-lead">{view.lead}</p>
      <SatelliteCompare view={view} failures={failures} onImageError={onImageError} />
      {visibleImage ? <SatelliteFooter view={view} /> : null}
    </>
  );
}

function hasVisibleImage(view: SatelliteView, failures: SatelliteFailures): boolean {
  return (view.latest !== null && !failures.latest) || (view.normal !== null && !failures.normal);
}

function SatelliteFooter({ view }: { view: SatelliteView }) {
  if (view.normalMonthLabel === null || view.normalMedianText === null) {
    return null;
  }
  return (
    <p className="satellite-attribution">
      {satelliteFooterText(view.normalMonthLabel, view.normalMedianText, view.seriesId)}
    </p>
  );
}
