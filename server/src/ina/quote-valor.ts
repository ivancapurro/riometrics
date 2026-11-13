const VALOR_NUMBER = /"valor"\s*:\s*(-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

/** Keep INA's decimal text. JSON.parse would turn 4.10 into a float and accept 1e1. */
export function quoteValorNumbers(body: string): string {
  return body.replace(VALOR_NUMBER, (match: string) => quotedValor(match));
}

function quotedValor(match: string): string {
  const colon = match.indexOf(":");
  const digits = match.slice(colon + 1).trim();
  return `"valor":${JSON.stringify(digits)}`;
}
