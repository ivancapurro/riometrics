import {
  PAGE_TITLE,
  REFERENCE_SOURCE,
  SHARE_NO_READING_TEXT,
  SHARE_STALE_MARK,
  SITE_URL,
} from "./constants";
import { NUMBER_UNIT_SEPARATOR } from "./number-unit";
import type { ReadingPageView, RiverContentView } from "./types";

const WHATSAPP_SHARE_URL = "https://wa.me/?text=";

export function shareMessage(view: RiverContentView): string {
  if (view.kind === "reading") {
    return readingShareMessage(view);
  }
  return SHARE_NO_READING_TEXT;
}

export function whatsAppShareUrl(view: RiverContentView): string {
  return `${WHATSAPP_SHARE_URL}${encodeURIComponent(shareMessage(view))}`;
}

function readingShareMessage(view: ReadingPageView): string {
  const height = view.heightLabel.replace(NUMBER_UNIT_SEPARATOR, " ");
  const staleMark = view.staleWarning === null ? "" : ` ${SHARE_STALE_MARK}`;
  return `${PAGE_TITLE}: ${height} (${view.statusLabel}), lectura del ${view.readingDayMonth}${staleMark}. Fuente: ${REFERENCE_SOURCE}. ${SITE_URL}`;
}
