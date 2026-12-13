import { describe, expect, test } from "vitest";
import { parsePrefecturaStationsHtml } from "./parse-prefectura.js";
import {
  buildHtmlDocument,
  buildStationRowHtml,
  loadPrefecturaAlturasFixture,
} from "./test/builders.js";

type EstadoRow = {
  port: string;
  river: string;
  stationId: string;
  height: string;
  estado: string;
  variation: string;
  dateTime: string;
};

describe("Prefectura upstream gauges", () => {
  test("reads Estado, variation, and time for Paso de la Patria's upstream ports from the fixture", () => {
    // Arrange
    const fixtureHtml = loadPrefecturaAlturasFixture();

    // Act
    const { gauges, stations } = parsePrefecturaStationsHtml(fixtureHtml);

    // Assert
    expect(stations["paso-de-la-patria"]?.height_m).toBe(6.98);
    expect(gauges.andresito).toEqual({
      estado: "CRECE",
      variation_m: 0.2,
      observed_at_art: "2026-11-11T12:00:00-03:00",
    });
    expect(gauges.iguazu).toEqual({
      estado: "ESTACIONARIO",
      variation_m: 0,
      observed_at_art: "2026-11-11T18:00:00-03:00",
    });
    expect(gauges.posadas).toEqual({
      estado: "ESTACIONARIO",
      variation_m: 0,
      observed_at_art: "2026-11-11T12:00:00-03:00",
    });
    expect(gauges.ituzaingo).toEqual({
      estado: "BAJA",
      variation_m: -0.04,
      observed_at_art: "2026-11-11T12:00:00-03:00",
    });
    expect(gauges["ita-ibate"]).toEqual({
      estado: "ESTACIONARIO",
      variation_m: 0,
      observed_at_art: "2026-11-11T12:00:00-03:00",
    });
    expect(gauges.itati).toEqual({
      estado: "BAJA",
      variation_m: -0.01,
      observed_at_art: "2026-11-11T18:00:00-03:00",
    });
    expect(gauges.bouvier).toBeUndefined();
    expect(gauges.iguazu).toBeDefined();
  });

  test("keeps a gauge whose height is above the city scale when Estado is present", () => {
    // Arrange
    const html = buildHtmlDocument(
      buildStationRowHtml() +
        estadoRow({
          port: "IGUAZU",
          river: "IGUAZU",
          stationId: "20",
          height: "25.10",
          estado: "CRECE",
          variation: "0.60",
          dateTime: "<b>11/DEC/26 - 1200</b>",
        }),
    );

    // Act
    const { gauges } = parsePrefecturaStationsHtml(html);

    // Assert
    expect(gauges.iguazu).toEqual({
      estado: "CRECE",
      variation_m: 0.6,
      observed_at_art: "2026-12-11T12:00:00-03:00",
    });
  });

  test("omits a gauge with S/E, a duplicated row, or a variation that is not a number", () => {
    // Arrange
    const andresito = estadoRow({
      port: "ANDRESITO",
      river: "IGUAZU",
      stationId: "10",
      height: "2.00",
      estado: "ESTAC.",
      variation: "-",
      dateTime: "<b>11/DEC/26 - 1200</b>",
    });
    const html = buildHtmlDocument(
      buildStationRowHtml() +
        andresito +
        andresito +
        estadoRow({
          port: "BOUVIER",
          river: "PARAGUAY",
          stationId: "500",
          height: "S/E",
          estado: "S/E.",
          variation: "-",
          dateTime: "<b>11/DEC/26 - 1200</b>",
        }) +
        estadoRow({
          port: "ITATI",
          river: "PARANA",
          stationId: "110",
          height: "6.26",
          estado: "ALERTA BAJA",
          variation: "-",
          dateTime: "no es una fecha",
        }),
    );

    // Act
    const { gauges } = parsePrefecturaStationsHtml(html);

    // Assert
    expect(gauges.andresito).toBeUndefined();
    expect(gauges.bouvier).toBeUndefined();
    expect(gauges.itati).toEqual({
      estado: "BAJA",
      variation_m: null,
      observed_at_art: null,
    });
  });
});

function estadoRow(input: EstadoRow): string {
  return `
    <tr>
      <th data-label="Puerto:">${input.port}</th>
      <td data-label="Río:">${input.river}</td>
      <td data-label="Ultimo Registro:">${input.height}</td>
      <td data-label="Variacion">${input.variation}</td>
      <td data-label="Periodo">12</td>
      <td data-label="Fecha Hora:">${input.dateTime}</td>
      <td data-label="Estado:">${input.estado}</td>
      <td><a href="/alturas/?page=historico&tiempo=7&id=${input.stationId}">Histórico</a></td>
    </tr>
  `;
}
