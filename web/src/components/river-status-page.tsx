import type { ReactNode } from "react";

import type { EmptyPageView, ReadingPageView, RiverPageView } from "../lib/types";

type RiverStatusPageProps = {
  view: RiverPageView;
};

export function RiverStatusPage({ view }: RiverStatusPageProps) {
  return <section className="river">{renderView(view)}</section>;
}

function renderView(view: RiverPageView): ReactNode {
  switch (view.kind) {
    case "empty":
      return <EmptyReading view={view} />;
    case "reading":
      return <Reading view={view} />;
    default: {
      const exhaustive: never = view;
      return exhaustive;
    }
  }
}

function EmptyReading({ view }: { view: EmptyPageView }) {
  return (
    <>
      <p className="river-empty" data-testid="empty-readings">
        {view.emptyMessage}
      </p>
      <p className="river-reference">{view.referenceLevelsLine}</p>
      <VerificationLine text={view.verificationLine} />
    </>
  );
}

function Reading({ view }: { view: ReadingPageView }) {
  return (
    <>
      <StaleWarning text={view.staleWarning} />
      <p className="river-height" data-testid="river-height">
        {view.heightLabel}
      </p>
      <p className="river-status" data-testid="river-status" data-status={view.statusLabel}>
        {view.statusLabel}
      </p>
      <p className="river-morning">{view.morningReadingLine}</p>
      <p className="river-reference">{view.referenceLevelsLine}</p>
      <VerificationLine text={view.verificationLine} />
    </>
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
