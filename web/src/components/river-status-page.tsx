import type { ReactNode } from "react";

import { PAST_DAY_MORNING_NOTE, PAST_DAY_RETURN_LABEL, RETRY_LABEL } from "../lib/constants";
import {
  type PastDayPresentation,
  pastDayChipText,
  pastDayHeading,
  pastDayLiveText,
} from "../lib/past-day";
import type {
  EmptyPageView,
  HeightBandView,
  ReadingPageView,
  RiverPageView,
  RiverStatus,
  UnavailablePageView,
} from "../lib/types";

export type RiverStatusPageProps = {
  view: RiverPageView;
  onRetry: () => void;
  past?: PastDayPresentation | null;
  onReturnToday?: () => void;
  children?: ReactNode;
};

export function RiverStatusPage(props: RiverStatusPageProps) {
  const past = props.past ?? null;
  return (
    <section
      id="lectura-actual"
      className="river"
      aria-current={past !== null ? "date" : undefined}
      data-past-day={past !== null ? "true" : undefined}
    >
      <PastLiveAnnouncement past={past} />
      {renderView(props)}
      {showSecondarySlot(props.view, past) ? props.children : null}
    </section>
  );
}

function showSecondarySlot(view: RiverPageView, past: PastDayPresentation | null): boolean {
  if (past !== null || view.kind === "loading") {
    return false;
  }
  return !(view.kind === "reading" && view.primarySource === "prefectura");
}

function PastLiveAnnouncement({ past }: { past: PastDayPresentation | null }) {
  return (
    <p className="river-past-live" aria-live="polite" data-testid="past-day-live">
      {past === null ? "" : pastDayLiveText(past.day)}
    </p>
  );
}

function renderView(props: RiverStatusPageProps): ReactNode {
  const past = props.past ?? null;
  if (past !== null) {
    return (
      <PastReading
        reading={readingOf(props.view)}
        past={past}
        onReturnToday={props.onReturnToday ?? noop}
      />
    );
  }
  return liveView(props);
}

function readingOf(view: RiverPageView): ReadingPageView | null {
  if (view.kind === "reading") {
    return view;
  }
  return null;
}

function liveView(props: RiverStatusPageProps): ReactNode {
  switch (props.view.kind) {
    case "loading":
      return <Loading message={props.view.message} />;
    case "empty":
      return <EmptyReading view={props.view} />;
    case "reading":
      return <Reading view={props.view} onRetry={props.onRetry} />;
    case "unavailable":
      return <Unavailable view={props.view} onRetry={props.onRetry} />;
    default: {
      const exhaustive: never = props.view;
      return exhaustive;
    }
  }
}

function Loading({ message }: { message: string }) {
  return (
    <p className="river-loading" role="status" data-testid="river-loading">
      {message}
    </p>
  );
}

function EmptyReading({ view }: { view: EmptyPageView }) {
  return (
    <>
      <p className="river-empty" data-testid="empty-readings">
        {view.emptyMessage}
      </p>
      <ReferenceLine text={view.referenceLevelsLine} />
      <VerificationLine text={view.verificationLine} />
    </>
  );
}

function noop(): void {}

function PastReading(props: {
  reading: ReadingPageView | null;
  past: PastDayPresentation;
  onReturnToday: () => void;
}) {
  return (
    <>
      <PastHeadline past={props.past} onReturnToday={props.onReturnToday} />
      <ReadingNotes reading={props.reading} />
    </>
  );
}

function ReadingNotes({ reading }: { reading: ReadingPageView | null }) {
  if (reading === null) {
    return null;
  }
  return (
    <>
      <ReferenceLine text={reading.referenceLevelsLine} />
      <VerificationLine text={reading.verificationLine} />
    </>
  );
}

function PastHeadline(props: { past: PastDayPresentation; onReturnToday: () => void }) {
  return (
    <>
      <PastHeader day={props.past.day} onReturnToday={props.onReturnToday} />
      <PastDateLine day={props.past.day} />
      <p className="river-height" data-testid="river-height">
        {props.past.headline}
      </p>
      <ComparisonLine text={props.past.comparisonLine} />
    </>
  );
}

function PastHeader(props: { day: string; onReturnToday: () => void }) {
  return (
    <div className="river-past-header">
      <p className="river-past-chip" data-testid="past-day-chip">
        {pastDayChipText(props.day)}
      </p>
      <button
        type="button"
        className="retry-button river-past-return"
        onClick={props.onReturnToday}
        data-testid="past-day-return"
      >
        {PAST_DAY_RETURN_LABEL}
      </button>
    </div>
  );
}

function PastDateLine({ day }: { day: string }) {
  return (
    <p className="river-past-date-line" data-testid="past-day-date-line">
      <span className="river-past-heading" data-testid="past-day-heading">
        {pastDayHeading(day)}
      </span>{" "}
      <span className="river-past-morning" data-testid="past-day-morning-note">
        {PAST_DAY_MORNING_NOTE}
      </span>
    </p>
  );
}

function ComparisonLine({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return (
    <p className="river-past-day-line" data-testid="past-day-comparison">
      {text}
    </p>
  );
}

function Reading({ view, onRetry }: { view: ReadingPageView; onRetry: () => void }) {
  return (
    <>
      <NoticeLine text={view.notice} />
      <StaleWarning text={view.staleWarning} />
      <p className="river-height" data-testid="river-height">
        {view.heightLabel}
      </p>
      <StatusLine status={view.status} />
      <SourceLine text={view.sourceLine} />
      <Readout view={view} />
      <ReferenceLine text={view.referenceLevelsLine} />
      <HeightBand band={view.heightBand} />
      <VerificationLine text={view.verificationLine} />
      {view.notice === null ? null : <RetryButton label={RETRY_LABEL} onRetry={onRetry} />}
    </>
  );
}

function Readout({ view }: { view: ReadingPageView }) {
  if (
    view.morningReadingLine === null &&
    view.prefecturaTrendLine === null &&
    view.trendLine === null
  ) {
    return null;
  }
  return (
    <div className="river-readout">
      <MorningLine text={view.morningReadingLine} />
      <PrefecturaTrendLine text={view.prefecturaTrendLine} />
      <TrendLine text={view.trendLine} />
    </div>
  );
}

function SourceLine({ text }: { text: string }) {
  return (
    <p className="river-source" data-testid="river-source">
      {text}
    </p>
  );
}

function MorningLine({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return <p className="river-morning">{text}</p>;
}

function PrefecturaTrendLine({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return (
    <p className="river-prefectura-trend" data-testid="prefectura-trend">
      {text}
    </p>
  );
}

function NoticeLine({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return (
    <p className="river-notice" role="alert" data-testid="ina-notice">
      {text}
    </p>
  );
}

function RetryButton({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <button type="button" className="retry-button" onClick={onRetry} data-testid="retry-reading">
      {label}
    </button>
  );
}

function StatusLine({ status }: { status: RiverStatus | null }) {
  if (status === null) {
    return null;
  }
  return (
    <p className="river-status" data-testid="river-status" data-status={status.level}>
      {status.label}
    </p>
  );
}

function ReferenceLine({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return <p className="river-reference">{text}</p>;
}

function HeightBand({ band }: { band: HeightBandView | null }) {
  if (band === null) {
    return null;
  }
  const detailTestId = band.detailLine.startsWith("Medido el")
    ? "river-band-date"
    : "river-band-note";
  return (
    <section
      className="river-band"
      aria-label={`Rango ${band.label}`}
      data-testid="river-band"
      data-band-level={band.level}
    >
      <p className="river-band-label" data-testid="river-band-label">
        {band.label}
      </p>
      <p className="river-band-detail" data-testid={detailTestId}>
        {band.detailLine}
      </p>
      {band.sourceLine === null ? null : (
        <p className="river-band-source" data-testid="river-band-source">
          {band.sourceLine}
        </p>
      )}
    </section>
  );
}

function Unavailable({ view, onRetry }: { view: UnavailablePageView; onRetry: () => void }) {
  return (
    <>
      <p className="river-unavailable" role="alert" data-testid="ina-unavailable">
        {view.message}
      </p>
      <RetryButton label={view.retryLabel} onRetry={onRetry} />
    </>
  );
}

function TrendLine({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return (
    <p className="river-trend" data-testid="river-trend">
      {text}
    </p>
  );
}

function StaleWarning({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return (
    <p className="river-stale" role="status" data-testid="stale-warning">
      {text}
    </p>
  );
}

function VerificationLine({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return <p className="river-verification">{text}</p>;
}
