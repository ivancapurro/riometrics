import {
  SOURCE_LINE_SEPARATOR,
  UPSTREAM_SOURCE_LINE,
  UPSTREAM_STRIP_HINT,
  UPSTREAM_STRIP_TITLE,
} from "../lib/constants";
import type { UpstreamArrow, UpstreamStationView } from "../lib/upstream-stations";

const ARROW_PATHS: Record<UpstreamArrow, string> = {
  up: "M8 13V3M3.5 7.5 8 3l4.5 4.5",
  down: "M8 3v10M3.5 8.5 8 13l4.5-4.5",
  steady: "M3 8h10",
};

const TREND_SEPARATOR = SOURCE_LINE_SEPARATOR.trim();

type UpstreamStripProps = {
  stations: readonly UpstreamStationView[];
};

export function UpstreamStrip({ stations }: UpstreamStripProps) {
  if (stations.length === 0) {
    return null;
  }
  return (
    <div className="upstream-strip" data-testid="upstream-strip">
      <div className="upstream-strip-heading">
        <h3 id="upstream-strip-title" className="upstream-strip-title">
          {UPSTREAM_STRIP_TITLE}
        </h3>
        <p className="upstream-strip-hint">{UPSTREAM_STRIP_HINT}</p>
      </div>
      {/* biome-ignore lint/a11y/noRedundantRoles: Safari removes list semantics on <ol> with list-style: none */}
      <ol className="upstream-strip-list" role="list" aria-labelledby="upstream-strip-title">
        {stations.map((station) => (
          <UpstreamChip key={station.slug} station={station} />
        ))}
      </ol>
      <p className="upstream-source">{UPSTREAM_SOURCE_LINE}</p>
    </div>
  );
}

function UpstreamChip({ station }: { station: UpstreamStationView }) {
  return (
    <li className="upstream-chip" data-testid={`upstream-${station.slug}`}>
      <div className="upstream-chip-head">
        <span className="upstream-name">{station.name}</span>
        {station.heightLabel === null ? null : (
          <span className="upstream-height">{station.heightLabel}</span>
        )}
      </div>
      <UpstreamChipTrend station={station} />
    </li>
  );
}

function UpstreamChipTrend({ station }: { station: UpstreamStationView }) {
  const hasVariation = station.variationLabel !== null;
  return (
    <div className="upstream-chip-trend">
      <span className="upstream-delta">
        <UpstreamArrowMark arrow={station.arrow} />
        <span className={hasVariation ? "upstream-clip" : "upstream-state"}>
          {hasVariation ? `${station.arrowLabel} ` : station.arrowLabel}
        </span>
        {station.variationLabel === null ? null : (
          <span className="upstream-variation">{station.variationLabel}</span>
        )}
      </span>
      {station.timeLabel === null ? null : (
        <>
          <span className="upstream-sep" aria-hidden="true">
            {TREND_SEPARATOR}
          </span>
          <time className="upstream-time" dateTime={station.observedAtIso ?? undefined}>
            {station.timeLabel}
          </time>
        </>
      )}
    </div>
  );
}

export function UpstreamArrowMark({ arrow }: { arrow: UpstreamArrow }) {
  return (
    <svg
      className={`upstream-arrow upstream-arrow-${arrow}`}
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ARROW_PATHS[arrow]} />
    </svg>
  );
}
