import { climateIssuedLine, climateUpdatedLine } from "../lib/climate-outlook";
import {
  CLIMATE_OUTLOOK_DISCLAIMER,
  CLIMATE_OUTLOOK_ITEMS,
  CLIMATE_OUTLOOK_TITLE,
  type ClimateOutlookItem,
} from "../lib/constants";

export function ClimateOutlook() {
  return (
    <section
      className="climate-outlook"
      aria-labelledby="climate-outlook-title"
      data-testid="climate-outlook"
    >
      <h2 id="climate-outlook-title" className="climate-outlook-title">
        {CLIMATE_OUTLOOK_TITLE}
      </h2>
      <p className="climate-outlook-disclaimer" data-testid="climate-disclaimer">
        {CLIMATE_OUTLOOK_DISCLAIMER}
      </p>
      {CLIMATE_OUTLOOK_ITEMS.map((item) => (
        <ClimateItem key={item.source} item={item} />
      ))}
      <p className="climate-outlook-updated">{climateUpdatedLine()}</p>
    </section>
  );
}

function ClimateItem({ item }: { item: ClimateOutlookItem }) {
  return (
    <article className="climate-item" data-testid="climate-item">
      <h3 className="climate-item-source">{item.source}</h3>
      <p className="climate-item-date">{climateIssuedLine(item)}</p>
      <p className="climate-item-summary">{item.summary}</p>
      <a className="climate-item-link" href={item.url} target="_blank" rel="noopener noreferrer">
        {item.linkText}
      </a>
    </article>
  );
}
