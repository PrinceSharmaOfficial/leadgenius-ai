import type { IncomingMessage, ServerResponse } from 'http';
import { createApp } from '../server/src/app';
import { connectDatabase } from '../server/src/config/db';

const app = createApp();

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await connectDatabase();
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
