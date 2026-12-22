import { expect, test } from "vitest";

import { requireCity } from "../test/builders";
import { fakeModelContext } from "../test/model-context";
import { loadingPageView } from "./river-page-view";
import { RIVER_QUERIES, type RiverQueryDeps } from "./river-queries";
import { type ModelContext, modelContextOf, registerRiverTools } from "./webmcp";

const QUERY_NAMES = RIVER_QUERIES.map((query) => query.name);

test.each([
  ["no modelContext", {}],
  ["an empty one", { modelContext: null }],
  ["one without registerTool", { modelContext: {} }],
])("a document with %s has no WebMCP", (_label, owner) => {
  expect(modelContextOf(owner)).toBeNull();
});

test("registers every query as a read-only tool until the controller aborts", async () => {
  const context = fakeModelContext();
  const { input, warnings } = registration(context);

  await registerRiverTools(input);

  expect([...context.tools.keys()]).toEqual(QUERY_NAMES);
  for (const tool of context.tools.values()) {
    expect(tool.annotations).toEqual({ readOnlyHint: true });
  }
  input.controller.abort();
  expect(context.tools.size).toBe(0);
  expect(warnings).toEqual([]);
});

test("leaves no tool behind when the browser rejects one", async () => {
  const context = fakeModelContext();
  const rejecting: ModelContext = {
    registerTool: async (tool, options) => {
      if (tool.name === QUERY_NAMES.at(-1)) {
        throw new TypeError("unsupported schema");
      }
      await context.registerTool(tool, options);
    },
  };
  const { input, warnings } = registration(rejecting);

  await registerRiverTools(input);

  expect(context.tools.size).toBe(0);
  expect(warnings).toEqual(["WebMCP tools were not registered: TypeError: unsupported schema"]);
});

function registration(context: ModelContext) {
  const warnings: string[] = [];
  const input = {
    context,
    deps: unusedDeps(),
    controller: new AbortController(),
    warn: (message: string) => {
      warnings.push(message);
    },
  };
  return { input, warnings };
}

function unusedDeps(): RiverQueryDeps {
  return {
    readPage: () => ({
      city: requireCity("paso-de-la-patria"),
      view: loadingPageView(),
      prefectura: { kind: "loading" },
    }),
    fetch: async () => {
      throw new Error("Registering must not ask for data");
    },
    now: () => new Date("2026-11-03T15:00:00.000Z"),
  };
}
