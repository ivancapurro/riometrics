import { BRAND_NAME } from "../lib/constants";

const RULE_LETTER_INDEX = 1;
const BRAND_LEAD = BRAND_NAME.slice(0, RULE_LETTER_INDEX);
const BRAND_TAIL = BRAND_NAME.slice(RULE_LETTER_INDEX + 1);

/**
 * The second letter of the name is a hydrometric rule shaped like the lowercase
 * "i" of the wordmark: the stem reaches the x-height and the alert dot sits above.
 */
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
    <svg className="brand-rule" viewBox="0 0 219 730" aria-hidden="true" focusable="false">
      <rect className="brand-alert" x="30" y="0" width="158" height="158" rx="20" />
      <rect className="brand-rule-body" x="40" y="216" width="141" height="514" />
      <path className="brand-rule-ticks" d="M40 339h88M40 462h88M40 585h88" />
    </svg>
  );
}
