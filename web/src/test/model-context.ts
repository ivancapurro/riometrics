import type { ModelContext, WebMcpTool } from "../lib/webmcp";

export type FakeModelContext = ModelContext & {
  tools: ReadonlyMap<string, WebMcpTool>;
  call: (name: string, input?: unknown) => Promise<unknown>;
};

/** Follows the WebMCP draft: names are unique, and an aborted signal removes its tools. */
export function fakeModelContext(): FakeModelContext {
  const tools = new Map<string, WebMcpTool>();
  return {
    tools,
    registerTool: async (tool, { signal }) => {
      if (tools.has(tool.name)) {
        throw new DOMException(`Duplicate tool ${tool.name}`, "InvalidStateError");
      }
      tools.set(tool.name, tool);
      signal.addEventListener("abort", () => tools.delete(tool.name), { once: true });
    },
    call: async (name, input = {}) => {
      const tool = tools.get(name);
      if (tool === undefined) {
        throw new Error(`Tool ${name} is not registered`);
      }
      return await tool.execute(input);
    },
  };
}

export function installModelContext(context: ModelContext): void {
  Object.defineProperty(document, "modelContext", { configurable: true, value: context });
}

export function removeModelContext(): void {
  Reflect.deleteProperty(document, "modelContext");
}
