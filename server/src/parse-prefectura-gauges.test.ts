import { describe, expect, test } from "vitest";
import { parsePrefecturaStationsHtml } from "./parse-prefectura.js";
import {
  buildHtmlDocument,
  buildStationRowHtml,
  loadPrefecturaAlturasFixture,
} from "./test/builders.js";

type GaugeRow = {
  port: string;
  river: string;
  stationId: string;
  height: string;
  state: string;
  variation: string;
  dateTime: string;
};

describe("Prefectura upstream gauges", () => {
  test("reads height, trend state, variation, and time for upstream ports from the fixture", () => {
    // Arrange
    const fixtureHtml = loadPrefecturaAlturasFixture();

    // Act
    const { gauges, stations } = parsePrefecturaStationsHtml(fixtureHtml);

    // Assert
    expect(stations["paso-de-la-patria"]?.height_m).toBe(6.98);
    expect(gauges.andresito).toEqual({
      height_m: 3.3,
      estado: "CRECE",
      variation_m: 0.2,
      observed_at_art: "2026-11-11T12:00:00-03:00",
    });
    expect(gauges.iguazu).toEqual({
      height_m: 25.1,
      estado: "ESTACIONARIO",
      variation_m: 0,
      observed_at_art: "2026-11-11T18:00:00-03:00",
    });
    expect(gauges.posadas).toEqual({
      height_m: 10.14,
      estado: "ESTACIONARIO",
      variation_m: 0,
      observed_at_art: "2026-11-11T12:00:00-03:00",
    });
    expect(gauges.ituzaingo).toEqual({
      height_m: 3.42,
      estado: "BAJA",
      variation_m: -0.04,
      observed_at_art: "2026-11-11T12:00:00-03:00",
    });
    expect(gauges["ita-ibate"]).toEqual({
      height_m: 5.68,
      estado: "ESTACIONARIO",
      variation_m: 0,
      observed_at_art: "2026-11-11T12:00:00-03:00",
    });
    expect(gauges.itati).toEqual({
      height_m: 7.21,
      estado: "BAJA",
      variation_m: -0.01,
      observed_at_art: "2026-11-11T18:00:00-03:00",
    });
    expect(gauges["salto-grande"]?.height_m).toBe(34.45);
    expect(gauges.bouvier).toBeUndefined();
  });

  test("reads the Paraguay ports down to its mouth from the fixture", () => {
    // Arrange
    const fixtureHtml = loadPrefecturaAlturasFixture();

    // Act
    const { gauges } = parsePrefecturaStationsHtml(fixtureHtml);

    // Assert
    expect(gauges.formosa?.height_m).toBe(5.13);
    expect(gauges["puerto-bermejo"]).toEqual({
      height_m: 5.67,
      estado: "BAJA",
      variation_m: -0.05,
      observed_at_art: "2026-11-11T12:00:00-03:00",
    });
    expect(gauges["las-palmas"]).toEqual({
      height_m: 6.72,
      estado: "ESTACIONARIO",
      variation_m: 0,
      observed_at_art: "2026-11-11T18:00:00-03:00",
    });
    expect(gauges["isla-del-cerrito"]).toEqual({
      height_m: 7.25,
      estado: "ESTACIONARIO",
      variation_m: 0,
      observed_at_art: "2026-11-11T18:00:00-03:00",
    });
  });

  test("keeps a gauge whose height is above the city scale when trend state is present", () => {
    // Arrange
    const html = buildHtmlDocument(
      buildStationRowHtml() +
        gaugeRow({
          port: "IGUAZU",
          river: "IGUAZU",
          stationId: "20",
          height: "25.10",
          state: "CRECE",
          variation: "0.60",
          dateTime: "<b>11/DEC/26 - 1200</b>",
        }),
    );

    // Act
    const { gauges } = parsePrefecturaStationsHtml(html);

    // Assert
    expect(gauges.iguazu).toEqual({
      height_m: 25.1,
      estado: "CRECE",
      variation_m: 0.6,
      observed_at_art: "2026-12-11T12:00:00-03:00",
    });
  });

  test("omits a gauge with no-reading status or a duplicated row and nulls unparseable variation, date, or height", () => {
    // Arrange
    const andresito = gaugeRow({
      port: "ANDRESITO",
      river: "IGUAZU",
      stationId: "10",
      height: "2.00",
      state: "ESTAC.",
      variation: "-",
      dateTime: "<b>11/DEC/26 - 1200</b>",
    });
    const html = buildHtmlDocument(
      buildStationRowHtml() +
        andresito +
        andresito +
        gaugeRow({
          port: "BOUVIER",
          river: "PARAGUAY",
          stationId: "500",
          height: "S/E",
          state: "S/E.",
          variation: "-",
          dateTime: "<b>11/DEC/26 - 1200</b>",
        }) +
        gaugeRow({
          port: "ITATI",
          river: "PARANA",
          stationId: "110",
          height: "6.26",
          state: "ALERTA BAJA",
          variation: "-",
          dateTime: "not a date",
        }) +
        gaugeRow({
          port: "POSADAS",
          river: "PARANA",
          stationId: "80",
          height: "S/E",
          state: "CRECE",
          variation: "0.05",
          dateTime: "<b>11/DEC/26 - 1200</b>",
        }) +
        gaugeRow({
          port: "ITUZAINGO",
          river: "PARANA",
          stationId: "90",
          height: "99.00",
          state: "BAJA",
          variation: "-0.02",
          dateTime: "<b>11/DEC/26 - 1200</b>",
        }) +
        gaugeRow({
          port: "EMPEDRADO",
          river: "PARANA",
          stationId: "150",
          height: "-0.00",
          state: "ESTACIONARIO",
          variation: "0.00",
          dateTime: "<b>11/DEC/26 - 1200</b>",
        }) +
        gaugeRow({
          port: "BELLA VISTA",
          river: "PARANA",
          stationId: "160",
          height: "-2.00",
          state: "BAJA",
          variation: "-0.01",
          dateTime: "<b>11/DEC/26 - 1200</b>",
        }) +
        gaugeRow({
          port: "LA PAZ",
          river: "PARANA",
          stationId: "200",
          height: "-2.01",
          state: "BAJA",
          variation: "-0.01",
          dateTime: "<b>11/DEC/26 - 1200</b>",
        }) +
        gaugeRow({
          port: "HERNANDARIAS",
          river: "PARANA",
          stationId: "220",
          height: "60.00",
          state: "CRECE",
          variation: "0.10",
          dateTime: "<b>11/DEC/26 - 1200</b>",
        }) +
        gaugeRow({
          port: "DIAMANTE",
          river: "PARANA",
          stationId: "250",
          height: "60.01",
          state: "CRECE",
          variation: "0.10",
          dateTime: "<b>11/DEC/26 - 1200</b>",
        }) +
        gaugeRow({
          port: "SAN LORENZO",
          river: "PARANA",
          stationId: "270",
          height: "3.333",
          state: "CRECE",
          variation: "0.05",
          dateTime: "<b>11/DEC/26 - 1200</b>",
        }),
    );

    // Act
    const { gauges } = parsePrefecturaStationsHtml(html);

    // Assert
    expect(gauges.andresito).toBeUndefined();
    expect(gauges.bouvier).toBeUndefined();
    expect(gauges.itati).toEqual({
      height_m: 6.26,
      estado: "BAJA",
      variation_m: null,
      observed_at_art: null,
    });
    expect(gauges.posadas).toEqual({
      height_m: null,
      estado: "CRECE",
      variation_m: 0.05,
      observed_at_art: "2026-12-11T12:00:00-03:00",
    });
    expect(gauges.ituzaingo?.height_m).toBeNull();
    expect(Object.is(gauges.empedrado?.height_m, 0)).toBe(true);
    expect(gauges["bella-vista"]?.height_m).toBe(-2);
    expect(gauges["la-paz"]?.height_m).toBeNull();
    expect(gauges.hernandarias?.height_m).toBe(60);
    expect(gauges.diamante?.height_m).toBeNull();
    expect(gauges["san-lorenzo"]?.height_m).toBeNull();
  });
});

function gaugeRow(input: GaugeRow): string {
  return `
    <tr>
      <th data-label="Puerto:">${input.port}</th>
      <td data-label="Río:">${input.river}</td>
      <td data-label="Ultimo Registro:">${input.height}</td>
      <td data-label="Variacion">${input.variation}</td>
      <td data-label="Periodo">12</td>
      <td data-label="Fecha Hora:">${input.dateTime}</td>
      <td data-label="Estado:">${input.state}</td>
      <td><a href="/alturas/?page=historico&tiempo=7&id=${input.stationId}">Histórico</a></td>
    </tr>
  `;
}
