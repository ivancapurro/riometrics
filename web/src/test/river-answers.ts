import { PREFECTURA_SOURCE } from "../lib/constants";
import {
  answerNotice,
  type CurrentHeightAnswer,
  type HistoryAnswer,
} from "../lib/river-query-answers";
import { requireCity } from "./builders";

const PASO = "paso-de-la-patria";

const CITY_FIELDS = {
  ciudad: "Paso de la Patria",
  rio: "Río Paraná",
  provincia: "Corrientes",
  nivel_alerta_m: 6.5,
  nivel_evacuacion_m: 7,
};

const MEASUREMENT = {
  altura_m: 8.61,
  estado: "Sobre nivel de evacuación",
  fecha: "2026-12-21",
  hora_art: "21:00",
  fuente: PREFECTURA_SOURCE,
  dato_viejo: false,
};

export function heightAnswer(overrides: Partial<CurrentHeightAnswer> = {}): CurrentHeightAnswer {
  return {
    ...CITY_FIELDS,
    ...MEASUREMENT,
    variacion_ina: "Subió 5 cm desde el 20/12",
    variacion_prefectura: "Crece 0,02 m en 3 h",
    aviso_dato_viejo: null,
    ...answerNotice(requireCity(PASO)),
    ...overrides,
  };
}

/** The last days of a period that ends at the height of `heightAnswer`. */
export function historyAnswerFactory(overrides: Partial<HistoryAnswer> = {}): HistoryAnswer {
  return {
    ...CITY_FIELDS,
    dias: 30,
    desde: "2026-11-21",
    hasta: "2026-12-21",
    maximo: { fecha: "2026-12-21", altura_m: 8.61 },
    minimo: { fecha: "2026-12-19", altura_m: 8.5 },
    faltan_dias: false,
    lectura_actual: MEASUREMENT,
    fuente: `INA; última lectura: ${PREFECTURA_SOURCE}`,
    lecturas: [
      { fecha: "2026-12-19", altura_m: 8.5 },
      { fecha: "2026-12-20", altura_m: 8.56 },
      { fecha: "2026-12-21", altura_m: 8.61 },
    ],
    ...answerNotice(requireCity(PASO)),
    ...overrides,
  };
}
