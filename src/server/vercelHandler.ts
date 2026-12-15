import type { Request, Response } from 'express';
import { app, getAppReady } from '../../server.ts';

export async function forwardApiRequest(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    await getAppReady();
  } catch (error) {
    console.error('Failed to initialize the Embalia API:', error);
    const databaseConfigured = Boolean(process.env['DATABASE_URL']?.trim());
    res.status(503).json({
      error: databaseConfigured
        ? 'Impossible de joindre la base de données. Vérifiez DATABASE_URL et les journaux Vercel.'
        : "DATABASE_URL n'est pas configurée dans les variables d'environnement de Vercel.",
    });
    return;
  }
  app(req, res);
}
