import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { RiverStatusPage } from "../components/river-status-page";
import {
  EMPTY_READINGS_TEXT,
  INA_UNAVAILABLE_TEXT,
  LOADING_TEXT,
  MS_PER_HOUR,
  PAGE_TITLE,
  RETRY_LABEL,
  SHARE_BUTTON_LABEL,
  SHARE_NO_READING_TEXT,
  STALE_WARNING_LEAD,
  VERIFICATION_LABEL,
} from "../lib/constants";
import { formatReferenceLevelsLine } from "../lib/reference-levels";
import { buildRiverPageView, loadingPageView, unavailablePageView } from "../lib/river-page-view";
import { formatStaleWarning } from "../lib/stale-warning";
import { formatVerificationLine } from "../lib/verification-line";
import { msAfterMorning, pageInput, reading, succeededVerification } from "../test/builders";
import RootLayout, { metadata, viewport } from "./layout";
import HomePage from "./page";

const READING_DATE = "2026-10-22";

function indexOfText(html: string, text: string): number {
  const index = html.indexOf(text);
  expect(index).toBeGreaterThanOrEqual(0);
  return index;
}

function visibleText(html: string): string {
  return html.replace(/<[^>]+>/g, " ");
}

test("the viewport uses the device width at scale 1", () => {
  expect(viewport).toMatchObject({ width: "device-width", initialScale: 1 });
});

test("the layout clips horizontal overflow for a phone", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(css).toContain("overflow-x: clip");
  expect(css).toContain("overflow-wrap: anywhere");
  expect(css).not.toContain("min-width: 32");
});

test("the live page starts in Spanish without sample data or a height", () => {
  const html = renderToStaticMarkup(
    <RootLayout>
      <HomePage />
    </RootLayout>,
  );

  expect(html).toContain('lang="es"');
  expect(html).toContain(PAGE_TITLE);
  expect(html).toContain(LOADING_TEXT);
  expect(html).not.toContain("Datos de ejemplo");
  expect(html).not.toContain("7,77 m");
  expect(html).not.toContain(VERIFICATION_LABEL);
  expect(html).not.toContain(STALE_WARNING_LEAD);
  expect(html).not.toContain("dangerouslySetInnerHTML");
});

function noop(): void {}

test("the title is visible above the reading and is the document title", () => {
  const view = buildRiverPageView(
    pageInput({
      trendBase: reading({ height: "7,65", calendarDate: "2026-10-21" }),
      verification: null,
    }),
  );
  const html = renderToStaticMarkup(
    <>
      <HomePage />
      <RiverStatusPage view={view} onRetry={noop} />
    </>,
  );
  const title = indexOfText(html, PAGE_TITLE);
  const height = indexOfText(html, "7,77 m");

  expect(html).toContain(`<h1 class="river-title">${PAGE_TITLE}</h1>`);
  expect(html).not.toContain("sr-only");
  expect(title).toBeLessThan(height);
  expect(metadata.title).toBe(PAGE_TITLE);
});

test("loading shows no numbers", () => {
  const html = renderToStaticMarkup(<RiverStatusPage view={loadingPageView()} onRetry={noop} />);

  expect(html).toContain(LOADING_TEXT);
  expect(visibleText(html)).not.toMatch(/\d/);
  expect(html).not.toContain(RETRY_LABEL);
});

test("INA no responde shows no numbers and a retry button", () => {
  const html = renderToStaticMarkup(
    <RiverStatusPage view={unavailablePageView()} onRetry={noop} />,
  );

  expect(html).toContain(INA_UNAVAILABLE_TEXT);
  expect(html).toContain(RETRY_LABEL);
  expect(html).toContain('type="button"');
  expect(visibleText(html)).not.toMatch(/\d/);
  expect(html).not.toContain("0,00 m");
  expect(html).not.toContain("Normal");
  expect(html).not.toContain("Alerta");
  expect(html).not.toContain("Evacuación");
  expect(html).not.toContain('data-testid="river-height"');
});

test("sin dato has its own text and never shows 0 m", () => {
  const view = buildRiverPageView(
    pageInput({ reading: null, now: msAfterMorning(MS_PER_HOUR), verification: null }),
  );
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);

  expect(html).toContain(EMPTY_READINGS_TEXT);
  expect(html).not.toContain("0,00 m");
  expect(html).not.toContain('data-testid="river-height"');
  expect(html).not.toContain('data-testid="river-status"');
  expect(html).not.toContain(RETRY_LABEL);
  expect(html).toContain(formatReferenceLevelsLine());
});

test("a reading renders height, status, age, and trend as text in that order", () => {
  const view = buildRiverPageView(
    pageInput({
      trendBase: reading({ height: "7,65", calendarDate: "2026-10-21" }),
      verification: null,
    }),
  );
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);
  const positions = [
    indexOfText(html, "7,77 m"),
    indexOfText(html, "Evacuación"),
    indexOfText(html, "Lectura matinal del 22/10 · hace ~16 h"),
    indexOfText(html, "sube 12 cm desde el 21/10"),
    indexOfText(html, formatReferenceLevelsLine()),
  ];

  expect([...positions].sort((left, right) => left - right)).toEqual(positions);
  expect(html).not.toContain("dangerouslySetInnerHTML");
  expect(html).not.toContain(VERIFICATION_LABEL);
  expect(html).not.toContain(STALE_WARNING_LEAD);
});

test("a succeeded verification comes after the reference levels", () => {
  const verification = succeededVerification();
  const view = buildRiverPageView(pageInput({ verification }));
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);
  const reference = indexOfText(html, formatReferenceLevelsLine());
  const verified = indexOfText(html, formatVerificationLine(verification));

  expect(verified).toBeGreaterThan(reference);
});

const SHARE_TESTID = 'data-testid="share-whatsapp"';

function sharedText(html: string): string {
  const match = /href="(https:\/\/wa\.me\/[^"]*)"/.exec(html);
  expect(match).not.toBeNull();
  return new URL(match?.[1] ?? "").searchParams.get("text") ?? "";
}

test("a reading shares a WhatsApp link below the height and the status", () => {
  const view = buildRiverPageView(pageInput({ verification: null }));
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);
  const share = indexOfText(html, SHARE_TESTID);

  expect(html).toContain(SHARE_BUTTON_LABEL);
  expect(share).toBeGreaterThan(indexOfText(html, 'data-testid="river-height"'));
  expect(share).toBeGreaterThan(indexOfText(html, 'data-testid="river-status"'));
});

test.each([
  ["sin dato", buildRiverPageView(pageInput({ reading: null, verification: null }))],
  ["INA no responde", unavailablePageView()],
])("%s shares the text and the link, never a height", (_name, view) => {
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);
  const message = sharedText(html);

  expect(html).toContain(SHARE_TESTID);
  expect(message).toBe(SHARE_NO_READING_TEXT);
  expect(message).not.toMatch(/\d,\d{2}\s?m/);
});

test("loading has no share link", () => {
  const html = renderToStaticMarkup(<RiverStatusPage view={loadingPageView()} onRetry={noop} />);

  expect(html).not.toContain(SHARE_TESTID);
});

test("a stale reading renders the warning above the height", () => {
  const view = buildRiverPageView(pageInput({ now: msAfterMorning(40 * MS_PER_HOUR) }));
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);
  const warning = indexOfText(html, formatStaleWarning(READING_DATE));
  const height = indexOfText(html, "7,77 m");

  expect(warning).toBeLessThan(height);
  expect(html).toContain("Evacuación");
});
