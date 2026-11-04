import { SOURCES_TITLE } from "../lib/constants";

export type SourcesFooterProps = {
  lines: readonly string[];
};

export function SourcesFooter({ lines }: SourcesFooterProps) {
  if (lines.length === 0) {
    return null;
  }
  return (
    <section className="sources" aria-labelledby="sources-title" data-testid="sources">
      <h2 id="sources-title" className="sources-title">
        {SOURCES_TITLE}
      </h2>
      <ul className="sources-list">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}
