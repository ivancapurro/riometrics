import { NoaaPayloadError } from "./errors";
import { htmlToText } from "./html-text";
import { ENGLISH_MONTH_PATTERN, monthNumberFromEnglish } from "./months";
import { parseDigits } from "./parse-digits";

export type NoaaDate = {
  day: number;
  month: number;
  year: number;
};

export type EnsoOutlook = {
  percent: number;
  endMonth: number;
  endYear: number;
};

export type EnsoDiscussion = {
  statusName: string;
  issuedOn: NoaaDate;
  outlook: EnsoOutlook | null;
  nextOn: NoaaDate | null;
};

const DATE = new RegExp(`(\\d{1,2}) (${ENGLISH_MONTH_PATTERN}) (\\d{4})`);
const NEXT_DISCUSSION = new RegExp(
  `next ENSO Diagnostics Discussion is scheduled for ${DATE.source}`,
);
const STATUS = /ENSO Alert System Status: (.+?) Synopsis:/;
const HEADER_BEFORE_STATUS = /^(.*?)ENSO Alert System Status:/;
const FIRST_SENTENCE = /Synopsis: (.+?\.)(?= |$)/;
const PERCENT_CHANCE = /(\d+)% chance/;
const SEASON_END = new RegExp(`(${ENGLISH_MONTH_PATTERN})-(${ENGLISH_MONTH_PATTERN}) (\\d{4})`);

export function parseEnsoDiscussion(html: string): EnsoDiscussion {
  const text = htmlToText(html);
  return {
    statusName: requireStatusName(text),
    issuedOn: requireIssueDate(text),
    outlook: parseOutlook(text),
    nextOn: dateFrom(NEXT_DISCUSSION.exec(text)),
  };
}

function requireStatusName(text: string): string {
  const name = STATUS.exec(text)?.[1]?.trim();
  if (name === undefined || name === "") {
    throw new NoaaPayloadError("NOAA no muestra el estado del aviso de El Niño");
  }
  return name;
}

function requireIssueDate(text: string): NoaaDate {
  const header = HEADER_BEFORE_STATUS.exec(text)?.[1] ?? "";
  const date = dateFrom(DATE.exec(header));
  if (date === null) {
    throw new NoaaPayloadError("NOAA no muestra la fecha de emisión del aviso");
  }
  return date;
}

function parseOutlook(text: string): EnsoOutlook | null {
  const sentence = FIRST_SENTENCE.exec(text)?.[1];
  if (sentence === undefined) {
    return null;
  }
  const percent = parseDigits(PERCENT_CHANCE.exec(sentence)?.[1]);
  const season = SEASON_END.exec(sentence);
  const endMonth = monthNumberFromEnglish(season?.[2]);
  const endYear = parseDigits(season?.[3]);
  if (percent === null || endMonth === null || endYear === null) {
    return null;
  }
  return { percent, endMonth, endYear };
}

function dateFrom(match: RegExpExecArray | null): NoaaDate | null {
  const day = parseDigits(match?.[1]);
  const month = monthNumberFromEnglish(match?.[2]);
  const year = parseDigits(match?.[3]);
  if (day === null || month === null || year === null) {
    return null;
  }
  return { day, month, year };
}
