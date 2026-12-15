import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  getEnvAdminPassword,
  hashPassword,
  parseCookies,
  revokeSessionToken,
  signSessionToken,
  verifyEnvAdminPassword,
  verifyPassword,
  verifySessionToken,
} from './src/server/auth.ts';
import {
  claimInitialAdmin,
  closeDb,
  countActiveAdminUsers,
  countAdminUsers,
  createBackofficeUser,
  createOrder,
  deleteBackofficeUser,
  deleteOrder,
  findUserForAuth,
  getBusinessSettings,
  getDb,
  getFirstActiveAdmin,
  getOrderById,
  getUserByEmail,
  getUserById,
  listOrders,
  listUsers,
  recordUserLogin,
  resetDemoOrders,
  saveBusinessSettings,
  updateBackofficeUser,
  updateOrder,
  updateOrderStatus,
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

interface AuthRequest extends Request {
  authUser?: BackofficeUser;
  authToken?: string;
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

function getAuthenticatedUserFromRequest(
  req: Request,
): { user: BackofficeUser; token: string } | null {
  const token = extractSessionToken(req);
  if (!token) return null;
  const verified = verifySessionToken(token);
  if (!verified) return null;
  const user = getUserById(verified.uid);
  if (!user || !user.isActive) return null;
  return { user, token };
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const auth = getAuthenticatedUserFromRequest(req);
  if (!auth) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }

  req.authUser = auth.user;
  req.authToken = auth.token;
  next();
}

function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'Admin') {
    res
      .status(403)
      .json({ error: 'Accès réservé aux administrateurs Embalia.' });
    return;
  }
  next();
}

async function startServer() {
  getDb();

  const app = express();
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
    res.json({ status: 'ok', database: 'sqlite' });
  });

  // --- Routes d'authentification publiques ---
  app.get('/api/auth/status', (req, res) => {
    const envAdminConfigured = Boolean(getEnvAdminPassword());
    const hasAdminInDb = countAdminUsers() > 0;
    const auth = getAuthenticatedUserFromRequest(req);
    res.json({
      needsInitialSetup: !envAdminConfigured && !hasAdminInDb,
      envAdminConfigured,
      authenticated: Boolean(auth),
      user: auth?.user ?? null,
    });
  });

  app.post('/api/auth/setup-admin', (req, res) => {
    if (getEnvAdminPassword() || countAdminUsers() > 0) {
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
      const created = claimInitialAdmin({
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
  });

  app.post('/api/auth/login', (req, res) => {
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
      let adminUser = findUserForAuth(normalizedEmail)?.user ?? null;
      if (adminUser && adminUser.role !== 'Admin') {
        adminUser = null;
      }
      if (!adminUser) {
        adminUser = getFirstActiveAdmin();
      }
      if (!adminUser) {
        adminUser = createBackofficeUser({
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
      recordUserLogin(adminUser.id);
      const fresh = getUserById(adminUser.id) ?? adminUser;
      const token = signSessionToken(fresh);
      res.setHeader('Set-Cookie', buildSessionCookieHeader(req, token));
      res.json({ token, user: fresh });
      return;
    }

    // 2. Vérification standard contre le hash scrypt stocké en SQLite
    const found = findUserForAuth(normalizedEmail);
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

    recordUserLogin(found.user.id);
    const freshUser = getUserById(found.user.id) ?? found.user;
    const token = signSessionToken(freshUser);
    res.setHeader('Set-Cookie', buildSessionCookieHeader(req, token));
    res.json({ token, user: freshUser });
  });

  app.post('/api/auth/logout', (req: AuthRequest, res) => {
    const token = extractSessionToken(req);
    if (token) {
      revokeSessionToken(token);
    }
    res.setHeader('Set-Cookie', buildClearSessionCookieHeader(req));
    res.json({ loggedOut: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: req.authUser });
  });

  // --- Routes Backoffice Utilisateurs (protégées) ---
  app.get('/api/users', requireAuth, (req: AuthRequest, res) => {
    if (req.authUser?.role !== 'Admin') {
      res.json({
        users: req.authUser ? [req.authUser] : [],
        canManageUsers: false,
      });
      return;
    }
    res.json({ users: listUsers(), canManageUsers: true });
  });

  app.post('/api/users', requireAuth, requireAdmin, (req: AuthRequest, res) => {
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

    if (getUserByEmail(body.email)) {
      res.status(409).json({
        error: 'Un utilisateur avec cet email existe déjà.',
      });
      return;
    }

    try {
      const created = createBackofficeUser({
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
  });

  app.put('/api/users/:id', requireAuth, requireAdmin, (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identifiant utilisateur invalide.' });
      return;
    }

    const existing = getUserById(id);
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

    const duplicate = getUserByEmail(body.email);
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
      countActiveAdminUsers() <= 1
    ) {
      res.status(400).json({
        error: 'Il doit rester au moins un administrateur actif.',
      });
      return;
    }

    try {
      const updated = updateBackofficeUser(id, {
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
  });

  app.patch(
    '/api/users/:id/status',
    requireAuth,
    requireAdmin,
    (req: AuthRequest, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Identifiant utilisateur invalide.' });
        return;
      }

      const existing = getUserById(id);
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
        countActiveAdminUsers() <= 1
      ) {
        res.status(400).json({
          error: 'Il doit rester au moins un administrateur actif.',
        });
        return;
      }

      const updated = updateUserActiveStatus(id, nextActive);
      res.json({ user: updated });
    },
  );

  app.delete(
    '/api/users/:id',
    requireAuth,
    requireAdmin,
    (req: AuthRequest, res) => {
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

      const existing = getUserById(id);
      if (!existing) {
        res.status(404).json({ error: 'Utilisateur introuvable.' });
        return;
      }

      if (
        existing.role === 'Admin' &&
        existing.isActive &&
        countActiveAdminUsers() <= 1
      ) {
        res.status(400).json({
          error: 'Impossible de supprimer le dernier administrateur actif.',
        });
        return;
      }

      deleteBackofficeUser(id);
      res.json({ deleted: true, id });
    },
  );

  // --- Routes Commandes & Paramètres (protégées) ---
  app.get('/api/orders', requireAuth, (_req, res) => {
    try {
      const orders = listOrders();
      res.json({ orders });
    } catch (error) {
      console.error('Failed to list orders:', error);
      res.status(500).json({ error: 'Impossible de charger les commandes.' });
    }
  });

  app.get('/api/orders/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identifiant de commande invalide.' });
      return;
    }

    try {
      const order = getOrderById(id);
      if (!order) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      res.json({ order });
    } catch (error) {
      console.error('Failed to read order:', error);
      res.status(500).json({ error: 'Erreur lors de la lecture de la commande.' });
    }
  });

  app.post('/api/orders', requireAuth, (req, res) => {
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
      const order = createOrder(body);
      res.status(201).json({ order });
    } catch (error) {
      console.error('Failed to create order:', error);
      res.status(500).json({ error: "Impossible d'enregistrer la commande." });
    }
  });

  app.put('/api/orders/:id', requireAuth, (req, res) => {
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
      const updated = updateOrder(id, body);
      if (!updated) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      res.json({ order: updated });
    } catch (error) {
      console.error('Failed to update order:', error);
      res.status(500).json({ error: 'Impossible de mettre à jour la commande.' });
    }
  });

  app.patch('/api/orders/:id/status', requireAuth, (req, res) => {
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
      const updated = updateOrderStatus(id, status);
      if (!updated) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      res.json({ order: updated });
    } catch (error) {
      console.error('Failed to update status:', error);
      res.status(500).json({ error: 'Impossible de changer le statut.' });
    }
  });

  app.delete('/api/orders/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identifiant de commande invalide.' });
      return;
    }

    try {
      const deleted = deleteOrder(id);
      if (!deleted) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      res.json({ deleted: true, id });
    } catch (error) {
      console.error('Failed to delete order:', error);
      res.status(500).json({ error: 'Impossible de supprimer la commande.' });
    }
  });

  app.post('/api/orders/reset-demo', requireAuth, requireAdmin, (_req, res) => {
    try {
      const orders = resetDemoOrders();
      res.json({ orders });
    } catch (error) {
      console.error('Failed to reset demo orders:', error);
      res.status(500).json({
        error: 'Impossible de réinitialiser les données de démonstration.',
      });
    }
  });

  app.get('/api/settings', requireAuth, (_req, res) => {
    try {
      const settings = getBusinessSettings();
      res.json({ settings });
    } catch (error) {
      console.error('Failed to fetch settings:', error);
      res.status(500).json({ error: 'Impossible de charger les paramètres.' });
    }
  });

  app.put('/api/settings', requireAuth, requireAdmin, (req, res) => {
    try {
      const settings = saveBusinessSettings(req.body as BusinessSettings);
      res.json({ settings });
    } catch (error) {
      console.error('Failed to save settings:', error);
      res.status(500).json({
        error: "Impossible d'enregistrer les paramètres.",
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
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

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Embalia server running at http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    server.close(() => {
      closeDb();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
