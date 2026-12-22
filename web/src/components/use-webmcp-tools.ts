import { useEffect, useRef } from "react";

import { browserFetch, defaultNow } from "../lib/browser-defaults";
import type { PageRiver } from "../lib/river-queries";
import type { FetchLike } from "../lib/types";
import { modelContextOf, registerRiverTools } from "../lib/webmcp";

export type UseWebMcpToolsInput = {
  readPage: () => PageRiver;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
};

/** Offers the page's queries to the browser's agent. Asks for no data until an agent calls one. */
export function useWebMcpTools(input: UseWebMcpToolsInput): void {
  const latest = useRef(input);
  useEffect(() => {
    latest.current = input;
  });
  useEffect(() => {
    const context = modelContextOf(document);
    if (context === null) {
      return;
    }
    const controller = new AbortController();
    // Nothing waits for the registration, and registerRiverTools reports its own failure.
    void registerRiverTools({
      context,
      controller,
      warn: (message) => console.warn(message),
      deps: {
        readPage: () => latest.current.readPage(),
        fetch: (url, init) => (latest.current.fetch ?? browserFetch)(url, init),
        now: () => (latest.current.now ?? defaultNow)(),
        timeoutMs: latest.current.timeoutMs,
      },
    });
    return () => controller.abort();
  }, []);
}
