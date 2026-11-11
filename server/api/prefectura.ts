import { parsePrefecturaHtml } from "../src/parse-prefectura.js";
import { createPrefecturaEndpoint } from "../src/prefectura-endpoint.js";
import type { PrefecturaHandlerDeps } from "../src/types.js";

export function createPrefecturaHandler(
  deps: PrefecturaHandlerDeps = {},
): (request: Request) => Promise<Response> {
  return createPrefecturaEndpoint(parsePrefecturaHtml, deps);
}

const defaultHandler = createPrefecturaHandler();

export async function GET(request: Request): Promise<Response> {
  return await defaultHandler(request);
}

export async function POST(request: Request): Promise<Response> {
  return await defaultHandler(request);
}

export async function PUT(request: Request): Promise<Response> {
  return await defaultHandler(request);
}

export async function DELETE(request: Request): Promise<Response> {
  return await defaultHandler(request);
}

export async function OPTIONS(request: Request): Promise<Response> {
  return await defaultHandler(request);
}

export default {
  async fetch(request: Request): Promise<Response> {
    return await defaultHandler(request);
  },
};
