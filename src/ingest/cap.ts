/** Keep whole code points while the UTF-16 length stays within `limit`. */
export function capCodePoints(text: string, limit: number): string {
  if (text.length <= limit) {
    return text;
  }
  let capped = "";
  for (const character of text) {
    if (capped.length + character.length > limit) {
      return capped;
    }
    capped += character;
  }
  return capped;
}
