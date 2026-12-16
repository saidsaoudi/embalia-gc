import type { Request, Response } from 'express';
import { forwardApiRequest } from '../../../src/server/vercelHandler.ts';

export default async function handler(req: Request, res: Response) {
  await forwardApiRequest(req, res);
}
