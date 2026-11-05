import type { ReactNode } from "react";

import { RETRY_LABEL } from "../lib/constants";
import type {
  EmptyPageView,
  ReadingPageView,
  RiverPageView,
  RiverStatus,
  UnavailablePageView,
} from "../lib/types";

export type RiverStatusPageProps = {
  view: RiverPageView;
  onRetry: () => void;
};

export function RiverStatusPage(props: RiverStatusPageProps) {
  return <section className="river">{renderView(props)}</section>;
}

function renderView(props: RiverStatusPageProps): ReactNode {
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

function Reading({ view, onRetry }: { view: ReadingPageView; onRetry: () => void }) {
  return (
    <>
      <NoticeLine text={view.notice} />
      <StaleWarning text={view.staleWarning} />
      <div className="river-height-group">
        <p className="river-height" data-testid="river-height">
          {view.heightLabel}
        </p>
        <p className="river-height-label">{view.readingLabel}</p>
      </div>
      <StatusLine status={view.status} />
      <div className="river-readout">
        <p className="river-morning">{view.morningReadingLine}</p>
        <TrendLine text={view.trendLine} />
      </div>
      <ReferenceLine text={view.referenceLevelsLine} />
      <VerificationLine text={view.verificationLine} />
      {view.notice === null ? null : <RetryButton label={RETRY_LABEL} onRetry={onRetry} />}
    </>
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
