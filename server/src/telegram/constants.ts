/** P-9.1. A new direction is announced only after this many readings. */
export const TREND_SUSTAINED_READINGS = 2;

/** P-9.2. Quiet hours stay off: the daily run always notifies. */
export const QUIET_HOURS_ENABLED = false;

/** P-9.3. Every boundary crossing is notified, including a return to the same side. */
export const NOTIFY_EVERY_BOUNDARY_CROSSING = true;

/** P-9.4. A correction is sent when a notified crossing no longer holds. */
export const CORRECTION_MESSAGE_ENABLED = true;

/** P-9.5. Leaving alert or evacuation sends an exit message. */
export const EXIT_MESSAGES_ENABLED = true;

export const TREND_MIN_BASE_AGE_DAYS = 1;
export const TREND_MAX_BASE_AGE_DAYS = 7;

export const ALERT_CENTIMETERS = 650;
export const EVACUATION_CENTIMETERS = 700;

/** One Telegram line at about 8px per glyph on a 360px-wide screen. */
export const TELEGRAM_VIEWPORT_PX = 360;
export const TELEGRAM_GLYPH_WIDTH_PX = 8;
export const TELEGRAM_FIRST_LINE_MAX_CHARS = TELEGRAM_VIEWPORT_PX / TELEGRAM_GLYPH_WIDTH_PX;

export const STATE_LABEL_EVACUATION = "Evacuación";
export const STATE_LABEL_ALERT = "Alerta";
export const STATE_LABEL_NORMAL = "nivel normal";

export const PLACE_PREFIX = "Río Paraná en Paso de la Patria";
export const ENTRY_ALERT_PHRASE = "Entró en ALERTA (6,50 m)";
export const ENTRY_EVACUATION_PHRASE = "Entró en EVACUACIÓN (7,00 m)";
export const EXIT_TO_ALERT_PHRASE = "Salió de evacuación, sigue en alerta.";
export const EXIT_TO_NORMAL_PHRASE = "Salió de alerta, nivel normal.";
export const EXIT_EVACUATION_TO_NORMAL_PHRASE = "Salió de evacuación, nivel normal.";

export const MESSAGE_FOOTER =
  "Fuente: INA. No es una alerta oficial: seguí a Defensa Civil y al Municipio. https://riometrics.vercel.app";

export const CHANNEL_DESCRIPTION =
  "Avisos automáticos de la altura del río Paraná en Paso de la Patria con datos del INA. No es una alerta oficial.";

export const ERROR_UNAUTHORIZED = "Unauthorized.";
export const ERROR_TELEGRAM_FAILED = "Telegram send failed";
export const ERROR_ALERT_RUN_FAILED = "No se pudo completar el aviso.";

export const BLOB_STATE_PATHNAME = "telegram/alert-state.json";
export const BLOB_ACCESS_PRIVATE = "private" as const;
export const BLOB_CACHE_MAX_AGE_SECONDS = 60;

export const STATE_VERSION = 1 as const;
