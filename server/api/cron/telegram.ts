import { createTelegramCronHandler } from "../../src/telegram/cron-handler.js";

const defaultHandler = createTelegramCronHandler();

export async function GET(request: Request): Promise<Response> {
  return await defaultHandler(request);
}
