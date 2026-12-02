import { createPrefecturaIngestHandler } from "../../src/prefectura-history/ingest-handler.js";

const defaultHandler = createPrefecturaIngestHandler();

export async function POST(request: Request): Promise<Response> {
  return await defaultHandler(request);
}

export default {
  async fetch(request: Request): Promise<Response> {
    return await defaultHandler(request);
  },
};
