import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import type {
  BackofficeUser,
  BusinessSettings,
  ExpeditionStatus,
  Order,
  OrderInput,
  OrderItem,
  OrderProduct,
  OrderStatus,
  UserRole,
} from '../types/order.ts';
import { normalizeEmail } from '../utils/authUtils.ts';
import {
  calculateItemsTotal,
  calculateItemsTotalQuantity,
  calculateOrderTotal,
  calculateOrderTotalFromItems,
  calculateRemainingPayment,
  formatOrderNumber,
  normalizeOrderItems,
} from '../utils/orderMath.ts';

export type { BusinessSettings };

const DEFAULT_SETTINGS: BusinessSettings = {
  companyName: 'Embalia',
  tagline: 'Packaging with style',
  city: 'Casablanca, Maroc',
  phone: '+212 6 12 34 56 78',
  defaultPrices: {
    'Sachets notice': 3,
    'Sachets E-Commerce': 2.5,
    'Boîte': 4,
    'Autre': 5,
  },
};

type SqlParam = string | number | boolean | null | Date;

interface OrderRow {
  id: number;
  order_number: string;
  client: string;
  phone: string;
  product: string;
  quantity: number;
  unit_price: number;
  items_json: string | OrderItem[];
  total: number;
  is_manual_total: boolean;
  advance_paid: number;
  remaining_payment: number;
  status: string;
  expedition_status?: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

interface UserRow {
  id: number;
  full_name: string;
  email: string;
  password_hash?: string;
  role: string;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
}

let sqlClient: ReturnType<typeof neon> | null = null;

function getSql(): ReturnType<typeof neon> {
  const connectionString = process.env['DATABASE_URL']?.trim();
  if (!connectionString) {
    throw new Error('DATABASE_URL must be configured for Neon Postgres.');
  }
  if (!sqlClient) sqlClient = neon(connectionString);
  return sqlClient;
}

async function query<T extends object>(
  statement: string,
  params: SqlParam[] = [],
): Promise<T[]> {
  return (await getSql().query(statement, params)) as T[];
}

function parseItemsJson(
  raw: string | OrderItem[],
  fallbackQty: number,
  fallbackPrice: number,
): OrderItem[] {
  try {
    const parsed: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((entry) => {
        const obj = (entry ?? {}) as Partial<OrderItem>;
        return {
          dimensions: String(obj.dimensions ?? '').trim(),
          quantity: Number(obj.quantity) || 0,
          unitPrice: Number(obj.unitPrice) || 0,
        };
      });
    }
  } catch {
    // Keep old rows readable if their item JSON is malformed.
  }
  return [{ dimensions: '', quantity: fallbackQty, unitPrice: fallbackPrice }];
}

function mapRowToOrder(row: OrderRow): Order {
  return {
    id: Number(row.id),
    orderNumber: row.order_number,
    client: row.client,
    phone: row.phone,
    product: row.product as OrderProduct,
    quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price),
    items: parseItemsJson(row.items_json, Number(row.quantity), Number(row.unit_price)),
    total: Number(row.total),
    isManualTotal: row.is_manual_total,
    advancePaid: Number(row.advance_paid),
    remainingPayment: Number(row.remaining_payment),
    status: row.status as OrderStatus,
    expeditionStatus: (row.expedition_status as ExpeditionStatus) || 'Pending',
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRowToUser(row: UserRow): BackofficeUser {
  return {
    id: Number(row.id),
    fullName: row.full_name,
    email: row.email,
    role: row.role as UserRole,
    isActive: row.is_active,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at ?? null,
  };
}

function getInitialSeedOrders() {
  return [
    {
      seq: 118,
      client: 'Coopérative Arganier',
      phone: '06 71 82 93 04',
      product: 'Boîte' as OrderProduct,
      quantity: 450,
      unitPrice: 6,
      isManualTotal: false,
      advancePaid: 2700,
      status: 'Terminée' as OrderStatus,
      notes: 'Coffrets rigides dorure à chaud.',
      createdAt: '2026-12-06T09:30:00.000Z',
    },
    {
      seq: 119,
      client: 'Pâtisserie Amal',
      phone: '06 44 21 89 10',
      product: 'Boîte' as OrderProduct,
      quantity: 600,
      unitPrice: 4.5,
      isManualTotal: false,
      advancePaid: 1500,
      status: 'En production' as OrderStatus,
      notes: 'Boîtes pâtissières format 25x25cm.',
      createdAt: '2026-12-07T14:15:00.000Z',
    },
    {
      seq: 120,
      client: 'Atelier Caftan',
      phone: '06 33 77 12 45',
      product: 'Sachets notice' as OrderProduct,
      quantity: 350,
      unitPrice: 5,
      isManualTotal: false,
      advancePaid: 1750,
      status: 'Terminée' as OrderStatus,
      notes: 'Poignées ruban satin champagne.',
      createdAt: '2026-12-08T11:20:00.000Z',
    },
    {
      seq: 121,
      client: 'Pharmacie Alvia',
      phone: '06 88 19 42 70',
      product: 'Sachets notice' as OrderProduct,
      quantity: 200,
      unitPrice: 5,
      isManualTotal: false,
      advancePaid: 500,
      status: 'En production' as OrderStatus,
      notes: 'Sacs luxe kraft blanc logo vert sauge.',
      createdAt: '2026-12-09T16:40:00.000Z',
    },
    {
      seq: 122,
      client: 'Domaine Essaoudi',
      phone: '06 11 90 54 32',
      product: 'Sachets notice' as OrderProduct,
      quantity: 800,
      unitPrice: 3,
      isManualTotal: false,
      advancePaid: 2400,
      status: 'Terminée' as OrderStatus,
      notes: 'Impression 2 couleurs recto-verso.',
      createdAt: '2026-12-10T10:10:00.000Z',
    },
    {
      seq: 123,
      client: 'Parfum Luxe',
      phone: '06 98 76 54 32',
      product: 'Boîte' as OrderProduct,
      quantity: 300,
      unitPrice: 4,
      isManualTotal: false,
      advancePaid: 1200,
      status: 'Terminée' as OrderStatus,
      notes: 'Finition vernis sélectif mat.',
      createdAt: '2026-12-11T15:00:00.000Z',
    },
    {
      seq: 124,
      client: 'Alvia',
      phone: '06 55 44 33 22',
      product: 'Sachets E-Commerce' as OrderProduct,
      quantity: 1000,
      unitPrice: 2.5,
      isManualTotal: false,
      advancePaid: 1500,
      status: 'En production' as OrderStatus,
      notes: 'Sacs biodégradables haute densité.',
      createdAt: '2026-12-12T09:45:00.000Z',
    },
    {
      seq: 125,
      client: 'Boutique Wijdane',
      phone: '06 12 34 56 78',
      product: 'Sachets notice' as OrderProduct,
      quantity: 500,
      unitPrice: 3,
      isManualTotal: false,
      advancePaid: 500,
      status: 'En attente' as OrderStatus,
      notes: 'Validation du BAT en cours sur WhatsApp.',
      createdAt: '2026-12-13T11:30:00.000Z',
    },
  ];
}

function getSeedOrderParams(item: ReturnType<typeof getInitialSeedOrders>[number]): SqlParam[] {
  const total = calculateOrderTotal(item.quantity, item.unitPrice, item.isManualTotal);
  return [
    item.seq,
    formatOrderNumber(item.seq),
    item.client,
    item.phone,
    item.product,
    item.quantity,
    item.unitPrice,
    JSON.stringify([{ dimensions: '', quantity: item.quantity, unitPrice: item.unitPrice }]),
    total,
    item.isManualTotal,
    item.advancePaid,
    calculateRemainingPayment(total, item.advancePaid),
    item.status,
    item.notes,
    item.createdAt,
    item.createdAt,
  ];
}

async function insertSeedRows(): Promise<void> {
  const statements = getInitialSeedOrders().map((item) =>
    getSql().query(
      `INSERT INTO orders (
        id, order_number, client, phone, product, quantity, unit_price, items_json,
        total, is_manual_total, advance_paid, remaining_payment,
        status, notes, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8::jsonb,
        $9, $10, $11, $12, $13, $14, $15, $16
      ) ON CONFLICT (id) DO NOTHING`,
      getSeedOrderParams(item),
    ),
  );
  await getSql().transaction(statements);
}

export async function initializeDb(): Promise<void> {
  const sql = getSql();
  await sql.transaction([
    sql`CREATE TABLE IF NOT EXISTS orders (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      client TEXT NOT NULL,
      phone TEXT NOT NULL,
      product TEXT NOT NULL CHECK (product IN ('Sachets notice', 'Sachets E-Commerce', 'Boîte', 'Autre')),
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price DOUBLE PRECISION NOT NULL CHECK (unit_price >= 0),
      items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      total DOUBLE PRECISION NOT NULL CHECK (total >= 0),
      is_manual_total BOOLEAN NOT NULL DEFAULT false,
      advance_paid DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (advance_paid >= 0),
      remaining_payment DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (remaining_payment >= 0),
      status TEXT NOT NULL DEFAULT 'En attente' CHECK (status IN ('En attente', 'En production', 'Terminée')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    sql`CREATE INDEX IF NOT EXISTS idx_orders_client ON orders(client)`,
    sql`CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(phone)`,
    sql`CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)`,
    sql`CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at)`,
    sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS expedition_status TEXT NOT NULL DEFAULT 'Pending'`,
    sql`ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_product_check`,
    sql`UPDATE orders SET product = 'Sachets notice' WHERE product = 'Sac papier'`,
    sql`UPDATE orders SET product = 'Sachets E-Commerce' WHERE product = 'Sac plastique'`,
    sql`ALTER TABLE orders ADD CONSTRAINT orders_product_check CHECK (product IN ('Sachets notice', 'Sachets E-Commerce', 'Boîte', 'Autre'))`,
    sql`CREATE TABLE IF NOT EXISTS users (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Gestionnaire' CHECK (role IN ('Admin', 'Gestionnaire', 'Production')),
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TEXT NOT NULL,
      last_login_at TEXT
    )`,
    sql`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
    sql`CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`,
    sql`CREATE TABLE IF NOT EXISTS revoked_sessions (
      jti TEXT PRIMARY KEY,
      expires_at BIGINT NOT NULL
    )`,
  ]);

  const flag = await query<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = 'seeded_v1'",
  );
  if (flag[0]?.value !== '1') {
    const count = await query<{ count: string }>('SELECT COUNT(*) AS count FROM orders');
    if (Number(count[0]?.count ?? 0) === 0) {
      await insertSeedRows();
    }
    await query(
      `INSERT INTO app_settings (key, value) VALUES ('seeded_v1', '1')
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    );
  }

  await query(
    `SELECT setval(
      pg_get_serial_sequence('orders', 'id'),
      GREATEST(COALESCE((SELECT MAX(id) FROM orders), 100), 100),
      true
    )`,
  );
  await query('DELETE FROM revoked_sessions WHERE expires_at <= $1', [Date.now()]);
}

export async function getOrCreateSessionSecret(): Promise<string> {
  const rows = await query<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = 'session_signing_key'",
  );
  if (rows[0]?.value && rows[0].value.length >= 32) return rows[0].value;

  const generated = crypto.randomBytes(32).toString('hex');
  await query(
    `INSERT INTO app_settings (key, value) VALUES ('session_signing_key', $1)
     ON CONFLICT (key) DO NOTHING`,
    [generated],
  );
  const stored = await query<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = 'session_signing_key'",
  );
  if (!stored[0]?.value) {
    throw new Error('Unable to initialize the session signing key.');
  }
  return stored[0].value;
}

export async function isSessionTokenRevoked(jti: string): Promise<boolean> {
  const rows = await query<{ jti: string }>(
    'SELECT jti FROM revoked_sessions WHERE jti = $1 AND expires_at > $2',
    [jti, Date.now()],
  );
  return rows.length > 0;
}

export async function persistRevokedSessionToken(
  jti: string,
  expiresAt: number,
): Promise<void> {
  await query(
    `INSERT INTO revoked_sessions (jti, expires_at) VALUES ($1, $2)
     ON CONFLICT (jti) DO UPDATE SET expires_at = EXCLUDED.expires_at`,
    [jti, expiresAt],
  );
}

export async function listOrders(): Promise<Order[]> {
  const rows = await query<OrderRow>('SELECT * FROM orders ORDER BY id DESC');
  return rows.map(mapRowToOrder);
}

export async function getOrderById(id: number): Promise<Order | null> {
  const rows = await query<OrderRow>('SELECT * FROM orders WHERE id = $1', [id]);
  return rows[0] ? mapRowToOrder(rows[0]) : null;
}

export async function createOrder(input: OrderInput): Promise<Order> {
  const sequence = await query<{ id: number }>(
    "SELECT nextval(pg_get_serial_sequence('orders', 'id')) AS id",
  );
  const id = Number(sequence[0]?.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('Unable to allocate an order identifier.');
  }

  const now = new Date().toISOString();
  const orderNumber = formatOrderNumber(id);
  const items = normalizeOrderItems(input).map((item) => ({
    dimensions: item.dimensions.trim(),
    quantity: Math.round(item.quantity),
    unitPrice: Number(item.unitPrice),
  }));
  const totalQuantity = calculateItemsTotalQuantity(items);
  const summaryUnitPrice =
    items.length === 1
      ? items[0].unitPrice
      : Math.round((calculateItemsTotal(items) / Math.max(1, totalQuantity)) * 100) / 100;
  const isManualTotal = Boolean(input.isManualTotal);
  const total = calculateOrderTotalFromItems(items, isManualTotal, input.manualTotal);
  const advancePaid = Math.min(total, Math.max(0, Number(input.advancePaid) || 0));
  const remainingPayment = calculateRemainingPayment(total, advancePaid);

  await query(
    `INSERT INTO orders (
      id, order_number, client, phone, product, quantity, unit_price, items_json,
      total, is_manual_total, advance_paid, remaining_payment,
      status, notes, created_at, updated_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8::jsonb,
      $9, $10, $11, $12, $13, $14, $15, $16
    )`,
    [
      id,
      orderNumber,
      input.client.trim(),
      input.phone.trim(),
      input.product,
      totalQuantity,
      summaryUnitPrice,
      JSON.stringify(items),
      total,
      isManualTotal,
      advancePaid,
      remainingPayment,
      input.status ?? 'En attente',
      (input.notes ?? '').trim(),
      now,
      now,
    ],
  );

  const created = await getOrderById(id);
  if (!created) throw new Error('Impossible de relire la commande créée.');
  return created;
}

export async function updateOrder(id: number, input: OrderInput): Promise<Order | null> {
  const existing = await getOrderById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const items = normalizeOrderItems(input).map((item) => ({
    dimensions: item.dimensions.trim(),
    quantity: Math.round(item.quantity),
    unitPrice: Number(item.unitPrice),
  }));
  const totalQuantity = calculateItemsTotalQuantity(items);
  const summaryUnitPrice =
    items.length === 1
      ? items[0].unitPrice
      : Math.round((calculateItemsTotal(items) / Math.max(1, totalQuantity)) * 100) / 100;
  const isManualTotal = Boolean(input.isManualTotal);
  const total = calculateOrderTotalFromItems(items, isManualTotal, input.manualTotal);
  const advancePaid = Math.min(total, Math.max(0, Number(input.advancePaid) || 0));
  const remainingPayment = calculateRemainingPayment(total, advancePaid);

  await query(
    `UPDATE orders
     SET client = $1, phone = $2, product = $3, quantity = $4, unit_price = $5,
         items_json = $6::jsonb, total = $7, is_manual_total = $8,
         advance_paid = $9, remaining_payment = $10, status = $11, notes = $12,
         updated_at = $13
     WHERE id = $14`,
    [
      input.client.trim(),
      input.phone.trim(),
      input.product,
      totalQuantity,
      summaryUnitPrice,
      JSON.stringify(items),
      total,
      isManualTotal,
      advancePaid,
      remainingPayment,
      input.status ?? existing.status,
      (input.notes ?? '').trim(),
      now,
      id,
    ],
  );
  return getOrderById(id);
}

export async function updateOrderStatus(
  id: number,
  status: OrderStatus,
): Promise<Order | null> {
  const rows = await query<{ id: number }>(
    'UPDATE orders SET status = $1, updated_at = $2 WHERE id = $3 RETURNING id',
    [status, new Date().toISOString(), id],
  );
  return rows.length > 0 ? getOrderById(id) : null;
}

export async function updateOrderExpeditionStatus(
  id: number,
  expeditionStatus: ExpeditionStatus,
): Promise<Order | null> {
  const rows = await query<{ id: number }>(
    'UPDATE orders SET expedition_status = $1, updated_at = $2 WHERE id = $3 RETURNING id',
    [expeditionStatus, new Date().toISOString(), id],
  );
  return rows.length > 0 ? getOrderById(id) : null;
}

export async function deleteOrder(id: number): Promise<boolean> {
  const rows = await query<{ id: number }>(
    'DELETE FROM orders WHERE id = $1 RETURNING id',
    [id],
  );
  return rows.length > 0;
}

export async function resetDemoOrders(): Promise<Order[]> {
  await getSql().transaction([
    getSql()`DELETE FROM orders`,
    ...getInitialSeedOrders().map((item) =>
      getSql().query(
        `INSERT INTO orders (
          id, order_number, client, phone, product, quantity, unit_price, items_json,
          total, is_manual_total, advance_paid, remaining_payment,
          status, notes, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8::jsonb,
          $9, $10, $11, $12, $13, $14, $15, $16
        )`,
        getSeedOrderParams(item),
      ),
    ),
  ]);
  await query(
    `SELECT setval(
      pg_get_serial_sequence('orders', 'id'),
      GREATEST(COALESCE((SELECT MAX(id) FROM orders), 100), 100),
      true
    )`,
  );
  return listOrders();
}

export async function getBusinessSettings(): Promise<BusinessSettings> {
  const rows = await query<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = 'business_settings'",
  );
  if (!rows[0]) return DEFAULT_SETTINGS;
  try {
    const parsed = JSON.parse(rows[0].value) as Partial<BusinessSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      defaultPrices: {
        ...DEFAULT_SETTINGS.defaultPrices,
        ...(parsed.defaultPrices ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveBusinessSettings(
  settings: BusinessSettings,
): Promise<BusinessSettings> {
  const clean: BusinessSettings = {
    companyName: settings.companyName.trim() || DEFAULT_SETTINGS.companyName,
    tagline: settings.tagline.trim() || DEFAULT_SETTINGS.tagline,
    city: settings.city.trim() || DEFAULT_SETTINGS.city,
    phone: settings.phone.trim() || DEFAULT_SETTINGS.phone,
    instagram: (settings.instagram ?? '').trim(),
    facebook: (settings.facebook ?? '').trim(),
    tiktok: (settings.tiktok ?? '').trim(),
    logoUrl: settings.logoUrl ?? '',
    defaultPrices: {
      'Sachets notice': Math.max(0, Number(settings.defaultPrices['Sachets notice']) || 0),
      'Sachets E-Commerce': Math.max(0, Number(settings.defaultPrices['Sachets E-Commerce']) || 0),
      'Boîte': Math.max(0, Number(settings.defaultPrices['Boîte']) || 0),
      'Autre': Math.max(0, Number(settings.defaultPrices['Autre']) || 0),
    },
  };
  await query(
    `INSERT INTO app_settings (key, value) VALUES ('business_settings', $1)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [JSON.stringify(clean)],
  );
  return clean;
}

export async function countAdminUsers(): Promise<number> {
  const rows = await query<{ count: string }>(
    "SELECT COUNT(*) AS count FROM users WHERE role = 'Admin'",
  );
  return Number(rows[0]?.count ?? 0);
}

export async function countActiveAdminUsers(): Promise<number> {
  const rows = await query<{ count: string }>(
    "SELECT COUNT(*) AS count FROM users WHERE role = 'Admin' AND is_active = true",
  );
  return Number(rows[0]?.count ?? 0);
}

export async function listUsers(): Promise<BackofficeUser[]> {
  const rows = await query<UserRow>(
    `SELECT id, full_name, email, role, is_active, created_at, last_login_at
     FROM users ORDER BY id ASC`,
  );
  return rows.map(mapRowToUser);
}

export async function getUserById(id: number): Promise<BackofficeUser | null> {
  const rows = await query<UserRow>(
    `SELECT id, full_name, email, role, is_active, created_at, last_login_at
     FROM users WHERE id = $1`,
    [id],
  );
  return rows[0] ? mapRowToUser(rows[0]) : null;
}

export async function getUserByEmail(email: string): Promise<BackofficeUser | null> {
  const rows = await query<UserRow>(
    `SELECT id, full_name, email, role, is_active, created_at, last_login_at
     FROM users WHERE email = $1`,
    [normalizeEmail(email)],
  );
  return rows[0] ? mapRowToUser(rows[0]) : null;
}

export async function findUserForAuth(
  email: string,
): Promise<{ user: BackofficeUser; passwordHash: string } | null> {
  const rows = await query<UserRow>(
    `SELECT id, full_name, email, password_hash, role, is_active, created_at, last_login_at
     FROM users WHERE email = $1`,
    [normalizeEmail(email)],
  );
  const row = rows[0];
  if (!row?.password_hash) return null;
  return { user: mapRowToUser(row), passwordHash: row.password_hash };
}

export async function getFirstActiveAdmin(): Promise<BackofficeUser | null> {
  const rows = await query<UserRow>(
    `SELECT id, full_name, email, role, is_active, created_at, last_login_at
     FROM users WHERE role = 'Admin' AND is_active = true
     ORDER BY id ASC LIMIT 1`,
  );
  return rows[0] ? mapRowToUser(rows[0]) : null;
}

export async function claimInitialAdmin(input: {
  fullName: string;
  email: string;
  passwordHash: string;
}): Promise<BackofficeUser | null> {
  const sql = getSql();
  const now = new Date().toISOString();
  const email = normalizeEmail(input.email);
  const results = await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(684321987)`,
    sql.query(
      `INSERT INTO users (full_name, email, password_hash, role, is_active, created_at, last_login_at)
       SELECT $1, $2, $3, 'Admin', true, $4, $4
       WHERE NOT EXISTS (SELECT 1 FROM users WHERE role = 'Admin')
       RETURNING id, full_name, email, role, is_active, created_at, last_login_at`,
      [input.fullName.trim(), email, input.passwordHash, now],
    ),
  ]);
  const rows = results[1] as UserRow[];
  return rows[0] ? mapRowToUser(rows[0]) : null;
}

export async function createBackofficeUser(input: {
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
}): Promise<BackofficeUser> {
  const rows = await query<UserRow>(
    `INSERT INTO users (full_name, email, password_hash, role, is_active, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, full_name, email, role, is_active, created_at, last_login_at`,
    [
      input.fullName.trim(),
      normalizeEmail(input.email),
      input.passwordHash,
      input.role,
      input.isActive,
      new Date().toISOString(),
    ],
  );
  if (!rows[0]) throw new Error("Impossible de relire l'utilisateur créé.");
  return mapRowToUser(rows[0]);
}

export async function updateBackofficeUser(
  id: number,
  input: {
    fullName: string;
    email: string;
    passwordHash?: string;
    role: UserRole;
    isActive: boolean;
  },
): Promise<BackofficeUser | null> {
  const rows = input.passwordHash
    ? await query<{ id: number }>(
        `UPDATE users
         SET full_name = $1, email = $2, password_hash = $3, role = $4, is_active = $5
         WHERE id = $6 RETURNING id`,
        [
          input.fullName.trim(),
          normalizeEmail(input.email),
          input.passwordHash,
          input.role,
          input.isActive,
          id,
        ],
      )
    : await query<{ id: number }>(
        `UPDATE users
         SET full_name = $1, email = $2, role = $3, is_active = $4
         WHERE id = $5 RETURNING id`,
        [
          input.fullName.trim(),
          normalizeEmail(input.email),
          input.role,
          input.isActive,
          id,
        ],
      );
  return rows.length > 0 ? getUserById(id) : null;
}

export async function updateUserActiveStatus(
  id: number,
  isActive: boolean,
): Promise<BackofficeUser | null> {
  const rows = await query<{ id: number }>(
    'UPDATE users SET is_active = $1 WHERE id = $2 RETURNING id',
    [isActive, id],
  );
  return rows.length > 0 ? getUserById(id) : null;
}

export async function deleteBackofficeUser(id: number): Promise<boolean> {
  const rows = await query<{ id: number }>(
    'DELETE FROM users WHERE id = $1 RETURNING id',
    [id],
  );
  return rows.length > 0;
}

export async function recordUserLogin(id: number): Promise<void> {
  await query('UPDATE users SET last_login_at = $1 WHERE id = $2', [
    new Date().toISOString(),
    id,
  ]);
}
