import 'dotenv/config';
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SESSION_COOKIE_NAME,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  getEnvAdminPassword,
  hashPassword,
  initializeAuth,
  parseCookies,
  revokeSessionToken,
  signSessionToken,
  verifyEnvAdminPassword,
  verifyPassword,
  verifySessionToken,
} from './src/server/auth.ts';
import {
  claimInitialAdmin,
  countActiveAdminUsers,
  countAdminUsers,
  createBackofficeUser,
  createOrder,
  deleteBackofficeUser,
  deleteOrder,
  findUserForAuth,
  getBusinessSettings,
  getFirstActiveAdmin,
  getOrderById,
  getUserByEmail,
  getUserById,
  initializeDb,
  listOrders,
  listUsers,
  recordUserLogin,
  resetDemoOrders,
  saveBusinessSettings,
  updateBackofficeUser,
  updateOrder,
  updateOrderStatus,
  updateOrderExpeditionStatus,
  updateUserActiveStatus,
} from './src/server/db.ts';
import type {
  BackofficeUser,
  BusinessSettings,
  OrderInput,
  UserCreateInput,
  UserUpdateInput,
} from './src/types/order.ts';
import { normalizeEmail, validateUserForm } from './src/utils/authUtils.ts';
import { isValidOrderStatus, validateOrderInput } from './src/utils/orderMath.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
export const app = express();

interface AuthRequest extends Request {
  authUser?: BackofficeUser;
  authToken?: string;
}

function asyncRoute(
  handler: (
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void handler(req as AuthRequest, res, next).catch(next);
  };
}

function extractSessionToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const bearer = header.slice('Bearer '.length).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  return cookieToken ? cookieToken.trim() : null;
}

async function getAuthenticatedUserFromRequest(
  req: Request,
): Promise<{ user: BackofficeUser; token: string } | null> {
  const token = extractSessionToken(req);
  if (!token) return null;
  const verified = await verifySessionToken(token);
  if (!verified) return null;
  const user = await getUserById(verified.uid);
  if (!user || !user.isActive) return null;
  return { user, token };
}

const requireAuth = asyncRoute(async (req, res, next) => {
  const auth = await getAuthenticatedUserFromRequest(req);
  if (!auth) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }

  req.authUser = auth.user;
  req.authToken = auth.token;
  next();
});

function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'Admin') {
    res
      .status(403)
      .json({ error: 'Accès réservé aux administrateurs Embalia.' });
    return;
  }
  next();
}

async function configureApp() {
  await initializeDb();
  await initializeAuth();

  app.set('trust proxy', 1);
  app.set('etag', false);
  app.use(express.json());
  app.use('/api', (_req, res, next) => {
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, proxy-revalidate',
    );
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', database: 'postgres' });
  });

  // --- Routes d'authentification publiques ---
  app.get('/api/auth/status', asyncRoute(async (req, res) => {
    const envAdminConfigured = Boolean(getEnvAdminPassword());
    const hasAdminInDb = (await countAdminUsers()) > 0;
    const auth = await getAuthenticatedUserFromRequest(req);
    res.json({
      needsInitialSetup: !envAdminConfigured && !hasAdminInDb,
      envAdminConfigured,
      authenticated: Boolean(auth),
      user: auth?.user ?? null,
    });
  }));

  app.post('/api/auth/setup-admin', asyncRoute(async (req, res) => {
    if (getEnvAdminPassword() || (await countAdminUsers()) > 0) {
      res.status(409).json({
        error: 'Un compte administrateur est déjà configuré.',
      });
      return;
    }

    const { fullName, email, password } = req.body as {
      fullName?: string;
      email?: string;
      password?: string;
    };

    const validation = validateUserForm({
      fullName: fullName ?? '',
      email: email ?? '',
      password: password ?? '',
      requirePassword: true,
      role: 'Admin',
    });

    if (!validation.valid) {
      res.status(400).json({
        error: 'Veuillez corriger les champs invalides.',
        errors: validation.errors,
      });
      return;
    }

    try {
      const created = await claimInitialAdmin({
        fullName: fullName ?? '',
        email: email ?? '',
        passwordHash: hashPassword(password ?? ''),
      });
      if (!created) {
        res.status(409).json({
          error: 'Un compte administrateur existe déjà.',
        });
        return;
      }
      const token = signSessionToken(created);
      res.setHeader('Set-Cookie', buildSessionCookieHeader(req, token));
      res.status(201).json({ token, user: created });
    } catch (error) {
      console.error('Failed to setup initial admin:', error);
      res.status(500).json({
        error: "Impossible de créer le compte administrateur.",
      });
    }
  }));

  app.post('/api/auth/login', asyncRoute(async (req, res) => {
    const { email, password } = req.body as {
      email?: string;
      password?: string;
    };
    const normalizedEmail = normalizeEmail(email ?? '');
    const rawPassword = password ?? '';

    if (!normalizedEmail || !rawPassword) {
      res.status(400).json({
        error: 'Veuillez saisir votre email et votre mot de passe.',
      });
      return;
    }

    // 1. Si ADMIN_PASSWORD est défini dans .env, il permet de se connecter au compte Admin
    if (getEnvAdminPassword() && verifyEnvAdminPassword(rawPassword)) {
      let adminUser = (await findUserForAuth(normalizedEmail))?.user ?? null;
      if (adminUser && adminUser.role !== 'Admin') {
        adminUser = null;
      }
      if (!adminUser) {
        adminUser = await getFirstActiveAdmin();
      }
      if (!adminUser) {
        adminUser = await createBackofficeUser({
          fullName: 'Administrateur Embalia',
          email: normalizedEmail.includes('@')
            ? normalizedEmail
            : 'admin@embalia.ma',
          passwordHash: hashPassword(rawPassword),
          role: 'Admin',
          isActive: true,
        });
      }
      if (!adminUser.isActive) {
        res.status(403).json({ error: 'Ce compte utilisateur est désactivé.' });
        return;
      }
      await recordUserLogin(adminUser.id);
      const fresh = (await getUserById(adminUser.id)) ?? adminUser;
      const token = signSessionToken(fresh);
      res.setHeader('Set-Cookie', buildSessionCookieHeader(req, token));
      res.json({ token, user: fresh });
      return;
    }

    // 2. Vérification standard contre le hash scrypt stocké en base
    const found = await findUserForAuth(normalizedEmail);
    if (!found || !verifyPassword(rawPassword, found.passwordHash)) {
      res.status(401).json({
        error: 'Identifiant ou mot de passe incorrect.',
      });
      return;
    }

    if (!found.user.isActive) {
      res.status(403).json({
        error: "Ce compte est désactivé. Contactez l'administrateur.",
      });
      return;
    }

    await recordUserLogin(found.user.id);
    const freshUser = (await getUserById(found.user.id)) ?? found.user;
    const token = signSessionToken(freshUser);
    res.setHeader('Set-Cookie', buildSessionCookieHeader(req, token));
    res.json({ token, user: freshUser });
  }));

  app.post('/api/auth/logout', asyncRoute(async (req, res) => {
    const token = extractSessionToken(req);
    if (token) {
      await revokeSessionToken(token);
    }
    res.setHeader('Set-Cookie', buildClearSessionCookieHeader(req));
    res.json({ loggedOut: true });
  }));

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: req.authUser });
  });

  // --- Routes Backoffice Utilisateurs (protégées) ---
  app.get('/api/users', requireAuth, asyncRoute(async (req, res) => {
    if (req.authUser?.role !== 'Admin') {
      res.json({
        users: req.authUser ? [req.authUser] : [],
        canManageUsers: false,
      });
      return;
    }
    res.json({ users: await listUsers(), canManageUsers: true });
  }));

  app.post('/api/users', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
    const body = req.body as UserCreateInput;
    const validation = validateUserForm({
      fullName: body.fullName ?? '',
      email: body.email ?? '',
      password: body.password ?? '',
      requirePassword: true,
      role: body.role ?? 'Gestionnaire',
    });

    if (!validation.valid) {
      res.status(400).json({
        error: 'Veuillez corriger les champs invalides.',
        errors: validation.errors,
      });
      return;
    }

    if (await getUserByEmail(body.email)) {
      res.status(409).json({
        error: 'Un utilisateur avec cet email existe déjà.',
      });
      return;
    }

    try {
      const created = await createBackofficeUser({
        fullName: body.fullName,
        email: body.email,
        passwordHash: hashPassword(body.password),
        role: body.role,
        isActive: body.isActive ?? true,
      });
      res.status(201).json({ user: created });
    } catch (error) {
      console.error('Failed to create user:', error);
      res.status(500).json({ error: "Impossible de créer l'utilisateur." });
    }
  }));

  app.put('/api/users/:id', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identifiant utilisateur invalide.' });
      return;
    }

    const existing = await getUserById(id);
    if (!existing) {
      res.status(404).json({ error: 'Utilisateur introuvable.' });
      return;
    }

    const body = req.body as UserUpdateInput;
    const validation = validateUserForm({
      fullName: body.fullName ?? '',
      email: body.email ?? '',
      password: body.password ?? '',
      requirePassword: false,
      role: body.role ?? existing.role,
    });

    if (!validation.valid) {
      res.status(400).json({
        error: 'Veuillez corriger les champs invalides.',
        errors: validation.errors,
      });
      return;
    }

    const duplicate = await getUserByEmail(body.email);
    if (duplicate && duplicate.id !== id) {
      res.status(409).json({
        error: 'Un autre utilisateur utilise déjà cet email.',
      });
      return;
    }

    if (req.authUser?.id === id && (!body.isActive || body.role !== 'Admin')) {
      res.status(400).json({
        error: 'Vous ne pouvez pas désactiver ou rétrograder votre propre compte.',
      });
      return;
    }

    if (
      existing.role === 'Admin' &&
      existing.isActive &&
      (body.role !== 'Admin' || !body.isActive) &&
      (await countActiveAdminUsers()) <= 1
    ) {
      res.status(400).json({
        error: 'Il doit rester au moins un administrateur actif.',
      });
      return;
    }

    try {
      const updated = await updateBackofficeUser(id, {
        fullName: body.fullName,
        email: body.email,
        passwordHash: body.password ? hashPassword(body.password) : undefined,
        role: body.role,
        isActive: body.isActive,
      });
      res.json({ user: updated });
    } catch (error) {
      console.error('Failed to update user:', error);
      res.status(500).json({ error: "Impossible de modifier l'utilisateur." });
    }
  }));

  app.patch(
    '/api/users/:id/status',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Identifiant utilisateur invalide.' });
        return;
      }

      const existing = await getUserById(id);
      if (!existing) {
        res.status(404).json({ error: 'Utilisateur introuvable.' });
        return;
      }

      const nextActive = Boolean(req.body?.isActive);
      if (req.authUser?.id === id && !nextActive) {
        res.status(400).json({
          error: 'Vous ne pouvez pas désactiver votre propre compte.',
        });
        return;
      }

      if (
        existing.role === 'Admin' &&
        existing.isActive &&
        !nextActive &&
        (await countActiveAdminUsers()) <= 1
      ) {
        res.status(400).json({
          error: 'Il doit rester au moins un administrateur actif.',
        });
        return;
      }

      const updated = await updateUserActiveStatus(id, nextActive);
      res.json({ user: updated });
    }),
  );

  app.delete(
    '/api/users/:id',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Identifiant utilisateur invalide.' });
        return;
      }

      if (req.authUser?.id === id) {
        res.status(400).json({
          error: 'Vous ne pouvez pas supprimer votre propre compte.',
        });
        return;
      }

      const existing = await getUserById(id);
      if (!existing) {
        res.status(404).json({ error: 'Utilisateur introuvable.' });
        return;
      }

      if (
        existing.role === 'Admin' &&
        existing.isActive &&
        (await countActiveAdminUsers()) <= 1
      ) {
        res.status(400).json({
          error: 'Impossible de supprimer le dernier administrateur actif.',
        });
        return;
      }

      await deleteBackofficeUser(id);
      res.json({ deleted: true, id });
    }),
  );

  // --- Routes Commandes & Paramètres (protégées) ---
  app.get('/api/orders', requireAuth, asyncRoute(async (_req, res) => {
    try {
      const orders = await listOrders();
      res.json({ orders });
    } catch (error) {
      console.error('Failed to list orders:', error);
      res.status(500).json({ error: 'Impossible de charger les commandes.' });
    }
  }));

  app.get('/api/orders/:id', requireAuth, asyncRoute(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identifiant de commande invalide.' });
      return;
    }

    try {
      const order = await getOrderById(id);
      if (!order) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      res.json({ order });
    } catch (error) {
      console.error('Failed to read order:', error);
      res.status(500).json({ error: 'Erreur lors de la lecture de la commande.' });
    }
  }));

  app.post('/api/orders', requireAuth, asyncRoute(async (req, res) => {
    const body = req.body as OrderInput;
    const validation = validateOrderInput(body);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Veuillez corriger les champs invalides.',
        errors: validation.errors,
      });
      return;
    }

    if (body.status && !isValidOrderStatus(body.status)) {
      res.status(400).json({ error: 'Statut de commande invalide.' });
      return;
    }

    try {
      const order = await createOrder(body);
      res.status(201).json({ order });
    } catch (error) {
      console.error('Failed to create order:', error);
      res.status(500).json({ error: "Impossible d'enregistrer la commande." });
    }
  }));

  app.put('/api/orders/:id', requireAuth, asyncRoute(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identifiant de commande invalide.' });
      return;
    }

    const body = req.body as OrderInput;
    const validation = validateOrderInput(body);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Veuillez corriger les champs invalides.',
        errors: validation.errors,
      });
      return;
    }

    if (body.status && !isValidOrderStatus(body.status)) {
      res.status(400).json({ error: 'Statut de commande invalide.' });
      return;
    }

    try {
      const updated = await updateOrder(id, body);
      if (!updated) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      res.json({ order: updated });
    } catch (error) {
      console.error('Failed to update order:', error);
      res.status(500).json({ error: 'Impossible de mettre à jour la commande.' });
    }
  }));

  app.patch('/api/orders/:id/status', requireAuth, asyncRoute(async (req, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status ?? '');
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identifiant de commande invalide.' });
      return;
    }
    if (!isValidOrderStatus(status)) {
      res.status(400).json({ error: 'Statut de commande invalide.' });
      return;
    }

    try {
      const updated = await updateOrderStatus(id, status);
      if (!updated) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      res.json({ order: updated });
    } catch (error) {
      console.error('Failed to update status:', error);
      res.status(500).json({ error: 'Impossible de changer le statut.' });
    }
  }));

  app.patch('/api/orders/:id/expedition', requireAuth, asyncRoute(async (req, res) => {
    const id = Number(req.params.id);
    const expeditionStatus = String(req.body?.expeditionStatus ?? '');
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identifiant de commande invalide.' });
      return;
    }
    if (!['Pending', 'Delivered', 'Returned'].includes(expeditionStatus)) {
      res.status(400).json({ error: "Statut d'expédition invalide." });
      return;
    }

    try {
      const updated = await updateOrderExpeditionStatus(
        id,
        expeditionStatus as 'Pending' | 'Delivered' | 'Returned',
      );
      if (!updated) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      res.json({ order: updated });
    } catch (error) {
      console.error('Failed to update expedition status:', error);
      res.status(500).json({ error: "Impossible de changer le statut d'expédition." });
    }
  }));

  app.delete('/api/orders/:id', requireAuth, asyncRoute(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identifiant de commande invalide.' });
      return;
    }

    try {
      const deleted = await deleteOrder(id);
      if (!deleted) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      res.json({ deleted: true, id });
    } catch (error) {
      console.error('Failed to delete order:', error);
      res.status(500).json({ error: 'Impossible de supprimer la commande.' });
    }
  }));

  app.post('/api/orders/reset-demo', requireAuth, requireAdmin, asyncRoute(async (_req, res) => {
    try {
      const orders = await resetDemoOrders();
      res.json({ orders });
    } catch (error) {
      console.error('Failed to reset demo orders:', error);
      res.status(500).json({
        error: 'Impossible de réinitialiser les données de démonstration.',
      });
    }
  }));

  app.get('/api/settings', requireAuth, asyncRoute(async (_req, res) => {
    try {
      const settings = await getBusinessSettings();
      res.json({ settings });
    } catch (error) {
      console.error('Failed to fetch settings:', error);
      res.status(500).json({ error: 'Impossible de charger les paramètres.' });
    }
  }));

  app.put('/api/settings', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
    try {
      const settings = await saveBusinessSettings(req.body as BusinessSettings);
      res.json({ settings });
    } catch (error) {
      console.error('Failed to save settings:', error);
      res.status(500).json({
        error: "Impossible d'enregistrer les paramètres.",
      });
    }
  }));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Route API introuvable.' });
  });
  app.use(
    '/api',
    (error: unknown, _req: Request, res: Response, next: NextFunction) => {
      if (res.headersSent) {
        next(error);
        return;
      }
      console.error('Unhandled API request error:', error);
      res.status(500).json({ error: 'Erreur interne du serveur.' });
    },
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
}

let appReady: Promise<void> | null = null;

export function getAppReady(): Promise<void> {
  if (!appReady) {
    appReady = configureApp().catch((error: unknown) => {
      appReady = null;
      throw error;
    });
  }
  return appReady;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  getAppReady().then(() => {
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`Embalia server running at http://0.0.0.0:${PORT}`);
    });

    const shutdown = () => {
      server.close(() => {
        process.exit(0);
      });
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }).catch((err) => {
    console.error('Server failed to start:', err);
    process.exit(1);
  });
}
