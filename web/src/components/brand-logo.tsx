import { BRAND_NAME } from "../lib/constants";

const RULE_LETTER_INDEX = 1;
const BRAND_LEAD = BRAND_NAME.slice(0, RULE_LETTER_INDEX);
const BRAND_TAIL = BRAND_NAME.slice(RULE_LETTER_INDEX + 1);

/** The second letter of the name is a hydrometric rule with the alert mark on top. */
export function BrandLogo() {
  return (
    <p className="brand" role="img" aria-label={BRAND_NAME}>
      <span aria-hidden="true">{BRAND_LEAD}</span>
      <RuleGlyph />
      <span aria-hidden="true">{BRAND_TAIL}</span>
    </p>
  );
}

function RuleGlyph() {
  return (
    <svg className="brand-rule" viewBox="0 0 16 40" aria-hidden="true" focusable="false">
      <rect className="brand-alert" x="4" y="2" width="8" height="8" rx="1" />
      <rect className="brand-rule-body" x="4" y="13" width="8" height="25" />
      <path className="brand-rule-ticks" d="M4 19h5M4 25h5M4 31h5" />
    </svg>
  );
}
