import { ENSO_SOURCE_LINK_TEXT, NOAA_ENSO_DISCUSSION_URL } from "../lib/constants";
import type { EnsoCardView } from "../lib/enso-copy";

export type EnsoCardProps = {
  card: EnsoCardView | null;
};

export function EnsoCard({ card }: EnsoCardProps) {
  if (card === null) {
    return null;
  }
  return (
    <section className="enso-card" aria-labelledby="enso-card-title" data-testid="enso-card">
      <h2 id="enso-card-title" className="enso-card-title">
        {card.title}
      </h2>
      {card.paragraphs.map((text) => (
        <p key={text} className="enso-card-text">
          {text}
        </p>
      ))}
      <p className="enso-card-source">
        {`${card.sourceLine} `}
        <a href={NOAA_ENSO_DISCUSSION_URL} target="_blank" rel="noopener noreferrer">
          {ENSO_SOURCE_LINK_TEXT}
        </a>
      </p>
    </section>
  );
}
