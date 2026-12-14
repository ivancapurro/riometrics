import { UPSTREAM_SOURCE_LINE, UPSTREAM_STRIP_HINT, UPSTREAM_STRIP_TITLE } from "../lib/constants";
import {
  type UpstreamArrow,
  type UpstreamStationView,
  upstreamMeta,
} from "../lib/upstream-stations";

const ARROW_PATHS: Record<UpstreamArrow, string> = {
  up: "M8 13V3M3.5 7.5 8 3l4.5 4.5",
  down: "M8 3v10M3.5 8.5 8 13l4.5-4.5",
  steady: "M3 8h10",
};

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
      <ol className="upstream-strip-list" aria-labelledby="upstream-strip-title">
        {stations.map((station) => (
          <UpstreamChip key={station.slug} station={station} />
        ))}
      </ol>
      <p className="upstream-source">{UPSTREAM_SOURCE_LINE}</p>
    </div>
  );
}

function UpstreamChip({ station }: { station: UpstreamStationView }) {
  const meta = upstreamMeta(station);
  return (
    <li className="upstream-chip" data-testid={`upstream-${station.slug}`}>
      <UpstreamArrowMark arrow={station.arrow} />
      <span className="upstream-name">{station.name}</span>
      <span className="upstream-clip">{station.arrowLabel}</span>
      {meta === null ? null : <span className="upstream-meta">{meta}</span>}
    </li>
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
