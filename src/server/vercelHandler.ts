import type { Request, Response } from 'express';
import { app, appReady } from '../../server.ts';

export async function forwardApiRequest(
  req: Request,
  res: Response,
): Promise<void> {
  await appReady;
  app(req, res);
}
