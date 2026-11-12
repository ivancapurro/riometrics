import { createTelegramCronHandler } from "../../src/telegram/cron-handler.js";

const defaultHandler = createTelegramCronHandler();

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
