const NAMED_ENTITIES: ReadonlyMap<string, string> = new Map([
  ["amp", "&"],
  ["nbsp", " "],
  ["deg", "°"],
  ["ntilde", "ñ"],
  ["Ntilde", "Ñ"],
]);

const ENTITY = /&(#x[\da-f]+|#\d+|[a-z]+);/gi;
const TAG = /<[^>]*>/g;
const WHITESPACE = /\s+/g;
const HEX_PREFIX = /^#x/i;
const HEX_RADIX = 16;
const DECIMAL_RADIX = 10;
const NUMERIC_PREFIX_LENGTH = 1;
const HEX_PREFIX_LENGTH = 2;

/** The visible text of an HTML page, in one line, with its entities decoded. */
export function htmlToText(html: string): string {
  return decodeEntities(html.replace(TAG, " ")).replace(WHITESPACE, " ").trim();
}

function decodeEntities(text: string): string {
  return text.replace(ENTITY, (entity: string, body: string) => decodeEntity(body) ?? entity);
}

function decodeEntity(body: string): string | null {
  if (body.startsWith("#")) {
    return numericEntity(body);
  }
  return NAMED_ENTITIES.get(body) ?? null;
}

function numericEntity(body: string): string {
  const hex = HEX_PREFIX.test(body);
  const digits = body.slice(hex ? HEX_PREFIX_LENGTH : NUMERIC_PREFIX_LENGTH);
  return String.fromCodePoint(Number.parseInt(digits, hex ? HEX_RADIX : DECIMAL_RADIX));
}
