import { RIVER_QUERIES, type RiverQuery, type RiverQueryDeps } from "./river-queries";

/** The part of the WebMCP draft this page uses: developer.chrome.com/docs/ai/webmcp. */
export type WebMcpTool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Readonly<Record<string, unknown>>;
  annotations: { readOnlyHint: boolean };
  execute: (input: unknown, options?: { signal?: AbortSignal }) => Promise<object>;
};

export type ModelContext = {
  registerTool: (tool: WebMcpTool, options: { signal: AbortSignal }) => unknown;
};

export type RegisterRiverToolsInput = {
  context: ModelContext;
  deps: RiverQueryDeps;
  controller: AbortController;
  warn: (message: string) => void;
};

/** Null in every browser without WebMCP, which is most of them. */
export function modelContextOf(owner: object): ModelContext | null {
  const context: unknown = Reflect.get(owner, "modelContext");
  return isModelContext(context) ? context : null;
}

/** All the tools or none, until the controller aborts. A rejection leaves the page as it was. */
export async function registerRiverTools(input: RegisterRiverToolsInput): Promise<void> {
  const { context, deps, controller, warn } = input;
  const { signal } = controller;
  try {
    await Promise.all(
      RIVER_QUERIES.map((query) => context.registerTool(toTool(query, deps), { signal })),
    );
  } catch (error) {
    if (!signal.aborted) {
      controller.abort();
      warn(`WebMCP tools were not registered: ${String(error)}`);
    }
  }
}

function toTool(query: RiverQuery, deps: RiverQueryDeps): WebMcpTool {
  const { name, title, description, inputSchema, run } = query;
  return {
    name,
    title,
    description,
    inputSchema,
    annotations: { readOnlyHint: true },
    execute: async (input, options) => await run({ input, deps, signal: options?.signal }),
  };
}

function isModelContext(value: unknown): value is ModelContext {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "registerTool") === "function"
  );
}
