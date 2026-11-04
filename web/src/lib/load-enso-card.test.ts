import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { NOAA_ENSO_DISCUSSION_URL, NOAA_RONI_URL } from "./constants";
import type { EnsoCardView } from "./enso-copy";
import { loadEnsoCard } from "./load-enso-card";
import type { FetchLike } from "./types";

type Reply = () => Promise<Response>;

type Replies = {
  discussion: Reply;
  roni: Reply;
};

type Loaded = {
  card: EnsoCardView | null;
  requested: string[];
};

const DISCUSSION_FIXTURE = "noaa-ensodisc-2026-11-04.shtml";
const RONI_FIXTURE = "noaa-roni-2026-11-04.txt";
const FULL_CARD_TITLE = "El Niño: está activo y es fuerte";
const PLAIN_CARD_TITLE = "El Niño: está activo";
const SYNOPSIS_CHANCE = "(remaining greater than an 83&#37; chance)";

function fixtureText(name: string): string {
  return readFileSync(new URL(`../test/fixtures/${name}`, import.meta.url), "utf8");
}

const serve =
  (body: string): Reply =>
  async () =>
    new Response(body);
const failWith =
  (status: number): Reply =>
  async () =>
    new Response("", { status });
const unreachable: Reply = async () => {
  throw new TypeError("fetch failed");
};

function workingReplies(): Replies {
  return {
    discussion: serve(fixtureText(DISCUSSION_FIXTURE)),
    roni: serve(fixtureText(RONI_FIXTURE)),
  };
}

function discussionWith(html: string): Replies {
  return { ...workingReplies(), discussion: serve(html) };
}

async function loadWith(replies: Replies): Promise<Loaded> {
  const requested: string[] = [];
  const fetch: FetchLike = async (url) => {
    requested.push(url);
    return url === NOAA_ENSO_DISCUSSION_URL ? await replies.discussion() : await replies.roni();
  };
  const card = await loadEnsoCard({ fetch });
  return { card, requested };
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("loading the card at build time", () => {
  test("reads the two NOAA pages and nothing else", async () => {
    const { requested } = await loadWith(workingReplies());

    expect(requested).toEqual([NOAA_ENSO_DISCUSSION_URL, NOAA_RONI_URL]);
  });

  test("with both pages the title has the strength word", async () => {
    const { card } = await loadWith(workingReplies());

    expect(card?.title).toBe(FULL_CARD_TITLE);
  });
});

describe("when the status cannot be read, no card is shown", () => {
  test("a network failure gives null, logs it, and does not read the RONI", async () => {
    const { card, requested } = await loadWith({
      discussion: unreachable,
      roni: serve(fixtureText(RONI_FIXTURE)),
    });

    expect(card).toBeNull();
    expect(requested).toEqual([NOAA_ENSO_DISCUSSION_URL]);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  test("an HTTP error gives null", async () => {
    const { card } = await loadWith({ ...workingReplies(), discussion: failWith(503) });

    expect(card).toBeNull();
  });

  test("a status NOAA does not list gives null", async () => {
    const changed = fixtureText(DISCUSSION_FIXTURE).replace(
      "El Ni&ntilde;o Advisory</span>",
      "Otro estado</span>",
    );

    const { card } = await loadWith(discussionWith(changed));

    expect(card).toBeNull();
  });

  test("a page with no status line gives null", async () => {
    const changed = fixtureText(DISCUSSION_FIXTURE).replace("ENSO Alert System Status: ", "");

    const { card } = await loadWith(discussionWith(changed));

    expect(card).toBeNull();
  });
});

describe("when only a detail is missing, the card stays", () => {
  test("a RONI network failure drops the strength word from the title", async () => {
    const { card } = await loadWith({ ...workingReplies(), roni: unreachable });

    expect(card?.title).toBe(PLAIN_CARD_TITLE);
  });

  test("an HTTP error on the RONI drops the strength word", async () => {
    const { card } = await loadWith({ ...workingReplies(), roni: failWith(500) });

    expect(card?.title).toBe(PLAIN_CARD_TITLE);
  });

  test("a RONI file with no values drops the strength word", async () => {
    const { card } = await loadWith({ ...workingReplies(), roni: serve("SEAS YR ANOM\n") });

    expect(card?.title).toBe(PLAIN_CARD_TITLE);
  });

  test("a synopsis without a percentage drops the outlook line and keeps the card", async () => {
    const changed = fixtureText(DISCUSSION_FIXTURE).replace(SYNOPSIS_CHANCE, "(remaining likely)");

    const { card } = await loadWith(discussionWith(changed));

    expect(card?.title).toBe(FULL_CARD_TITLE);
    expect(card?.paragraphs.some((text) => text.startsWith("Es "))).toBe(false);
  });
});
