import { createInaStationsEndpoint } from "../../src/ina-stations-endpoint.js";
import type { InaStationsHandlerDeps } from "../../src/ina-stations-types.js";

export function createInaStationsHandler(
  deps: InaStationsHandlerDeps = {},
): (request: Request) => Promise<Response> {
  return createInaStationsEndpoint(deps);
}

const defaultHandler = createInaStationsHandler();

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
