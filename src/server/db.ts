import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  BackofficeUser,
  BusinessSettings,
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
    'Sac papier': 3,
    'Sac plastique': 2.5,
    'Boîte': 4,
    'Autre': 5,
  },
};

interface OrderRow {
  id: number;
  order_number: string;
  client: string;
  phone: string;
  product: string;
  quantity: number;
  unit_price: number;
  items_json?: string;
  total: number;
  is_manual_total: number;
  advance_paid: number;
  remaining_payment: number;
  status: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

function resolveDbPath(): string {
  const configured = process.env['SQLITE_DB_PATH']?.trim();
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(process.cwd(), configured);
  }
  return path.resolve(process.cwd(), 'data', 'embalia.db');
}

const DB_PATH = resolveDbPath();
const DB_DIR = path.dirname(DB_PATH);

let dbInstance: DatabaseSync | null = null;

function parseItemsJson(raw: string | undefined, fallbackQty: number, fallbackPrice: number): OrderItem[] {
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown;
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
      // ignore invalid json
    }
  }
  return [
    {
      dimensions: '',
      quantity: fallbackQty,
      unitPrice: fallbackPrice,
    },
  ];
}

function mapRowToOrder(row: OrderRow): Order {
  const items = parseItemsJson(row.items_json, row.quantity, row.unit_price);
  return {
    id: row.id,
    orderNumber: row.order_number,
    client: row.client,
    phone: row.phone,
    product: row.product as OrderProduct,
    quantity: row.quantity,
    unitPrice: row.unit_price,
    items,
    total: row.total,
    isManualTotal: Boolean(row.is_manual_total),
    advancePaid: row.advance_paid,
    remainingPayment: row.remaining_payment,
    status: row.status as OrderStatus,
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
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
      product: 'Sac papier' as OrderProduct,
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
      product: 'Sac papier' as OrderProduct,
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
      product: 'Sac papier' as OrderProduct,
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
      product: 'Sac plastique' as OrderProduct,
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
      product: 'Sac papier' as OrderProduct,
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

function seedOrdersIfNeeded(db: DatabaseSync) {
  const flagRow = db
    .prepare("SELECT value FROM app_settings WHERE key = 'seeded_v1'")
    .get() as { value: string } | undefined;

  if (flagRow?.value === '1') {
    return;
  }

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM orders').get() as {
    count: number;
  };

  if (countRow.count === 0) {
    insertSeedRows(db);
  }

  db.prepare(
    "INSERT INTO app_settings (key, value) VALUES ('seeded_v1', '1') ON CONFLICT(key) DO UPDATE SET value = '1'",
  ).run();
}

function insertSeedRows(db: DatabaseSync) {
  const insertStmt = db.prepare(`
    INSERT INTO orders (
      id, order_number, client, phone, product, quantity, unit_price, items_json,
      total, is_manual_total, advance_paid, remaining_payment,
      status, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const item of getInitialSeedOrders()) {
    const total = calculateOrderTotal(item.quantity, item.unitPrice, item.isManualTotal);
    const remaining = calculateRemainingPayment(total, item.advancePaid);
    const itemsJson = JSON.stringify([
      { dimensions: '', quantity: item.quantity, unitPrice: item.unitPrice },
    ]);
    insertStmt.run(
      item.seq,
      formatOrderNumber(item.seq),
      item.client,
      item.phone,
      item.product,
      item.quantity,
      item.unitPrice,
      itemsJson,
      total,
      item.isManualTotal ? 1 : 0,
      item.advancePaid,
      remaining,
      item.status,
      item.notes,
      item.createdAt,
      item.createdAt,
    );
  }
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(DB_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA busy_timeout = 5000;');
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // ignore if not currently in WAL mode
  }
  db.exec('PRAGMA journal_mode = DELETE;');
  db.exec('PRAGMA synchronous = FULL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      client TEXT NOT NULL,
      phone TEXT NOT NULL,
      product TEXT NOT NULL CHECK (product IN ('Sac papier', 'Sac plastique', 'Boîte', 'Autre')),
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price REAL NOT NULL CHECK (unit_price >= 0),
      items_json TEXT NOT NULL DEFAULT '[]',
      total REAL NOT NULL CHECK (total >= 0),
      is_manual_total INTEGER NOT NULL DEFAULT 0,
      advance_paid REAL NOT NULL DEFAULT 0 CHECK (advance_paid >= 0),
      remaining_payment REAL NOT NULL DEFAULT 0 CHECK (remaining_payment >= 0),
      status TEXT NOT NULL DEFAULT 'En attente' CHECK (status IN ('En attente', 'En production', 'Terminée')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_orders_client ON orders(client);
    CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(phone);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Gestionnaire' CHECK (role IN ('Admin', 'Gestionnaire', 'Production')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      last_login_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const orderColumns = db.prepare('PRAGMA table_info(orders)').all() as Array<{
    name: string;
  }>;
  if (!orderColumns.some((col) => col.name === 'items_json')) {
    db.exec("ALTER TABLE orders ADD COLUMN items_json TEXT NOT NULL DEFAULT '[]';");
  }

  seedOrdersIfNeeded(db);
  dbInstance = db;
  return db;
}

export function closeDb(): void {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore close errors
    }
    dbInstance = null;
  }
}

export function getOrCreateSessionSecret(): string {
  const db = getDb();
  const row = db
    .prepare("SELECT value FROM app_settings WHERE key = 'session_signing_key'")
    .get() as { value: string } | undefined;

  if (row?.value && row.value.length >= 32) {
    return row.value;
  }

  const generated = crypto.randomBytes(32).toString('hex');
  db.prepare(
    "INSERT INTO app_settings (key, value) VALUES ('session_signing_key', ?) ON CONFLICT(key) DO NOTHING",
  ).run(generated);

  const stored = db
    .prepare("SELECT value FROM app_settings WHERE key = 'session_signing_key'")
    .get() as { value: string } | undefined;

  return stored?.value || generated;
}

export function listOrders(): Order[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM orders ORDER BY id DESC')
    .all() as unknown as OrderRow[];
  return rows.map(mapRowToOrder);
}

export function getOrderById(id: number): Order | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .get(id) as unknown as OrderRow | undefined;
  return row ? mapRowToOrder(row) : null;
}

export function createOrder(input: OrderInput): Order {
  const db = getDb();
  const now = new Date().toISOString();
  const maxRow = db
    .prepare('SELECT COALESCE(MAX(id), 100) AS maxId FROM orders')
    .get() as { maxId: number };

  const nextId = Math.max(101, (maxRow?.maxId ?? 100) + 1);
  const orderNumber = formatOrderNumber(nextId);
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
  const status: OrderStatus = input.status ?? 'En attente';

  db.prepare(`
    INSERT INTO orders (
      id, order_number, client, phone, product, quantity, unit_price, items_json,
      total, is_manual_total, advance_paid, remaining_payment,
      status, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    nextId,
    orderNumber,
    input.client.trim(),
    input.phone.trim(),
    input.product,
    totalQuantity,
    summaryUnitPrice,
    JSON.stringify(items),
    total,
    isManualTotal ? 1 : 0,
    advancePaid,
    remainingPayment,
    status,
    (input.notes ?? '').trim(),
    now,
    now,
  );

  const created = getOrderById(nextId);
  if (!created) {
    throw new Error('Impossible de relire la commande créée.');
  }
  return created;
}

export function updateOrder(id: number, input: OrderInput): Order | null {
  const db = getDb();
  const existing = getOrderById(id);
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
  const status: OrderStatus = input.status ?? existing.status;

  db.prepare(`
    UPDATE orders
    SET client = ?,
        phone = ?,
        product = ?,
        quantity = ?,
        unit_price = ?,
        items_json = ?,
        total = ?,
        is_manual_total = ?,
        advance_paid = ?,
        remaining_payment = ?,
        status = ?,
        notes = ?,
        updated_at = ?
    WHERE id = ?
  `).run(
    input.client.trim(),
    input.phone.trim(),
    input.product,
    totalQuantity,
    summaryUnitPrice,
    JSON.stringify(items),
    total,
    isManualTotal ? 1 : 0,
    advancePaid,
    remainingPayment,
    status,
    (input.notes ?? '').trim(),
    now,
    id,
  );

  return getOrderById(id);
}

export function updateOrderStatus(id: number, status: OrderStatus): Order | null {
  const db = getDb();
  const existing = getOrderById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(
    status,
    now,
    id,
  );

  return getOrderById(id);
}

export function deleteOrder(id: number): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM orders WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

export function resetDemoOrders(): Order[] {
  const db = getDb();
  db.exec('DELETE FROM orders;');
  insertSeedRows(db);
  return listOrders();
}

export function getBusinessSettings(): BusinessSettings {
  const db = getDb();
  const row = db
    .prepare("SELECT value FROM app_settings WHERE key = 'business_settings'")
    .get() as { value: string } | undefined;

  if (!row) return DEFAULT_SETTINGS;
  try {
    const parsed = JSON.parse(row.value) as Partial<BusinessSettings>;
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

export function saveBusinessSettings(settings: BusinessSettings): BusinessSettings {
  const db = getDb();
  const clean: BusinessSettings = {
    companyName: settings.companyName.trim() || DEFAULT_SETTINGS.companyName,
    tagline: settings.tagline.trim() || DEFAULT_SETTINGS.tagline,
    city: settings.city.trim() || DEFAULT_SETTINGS.city,
    phone: settings.phone.trim() || DEFAULT_SETTINGS.phone,
    defaultPrices: {
      'Sac papier': Math.max(0, Number(settings.defaultPrices['Sac papier']) || 0),
      'Sac plastique': Math.max(0, Number(settings.defaultPrices['Sac plastique']) || 0),
      'Boîte': Math.max(0, Number(settings.defaultPrices['Boîte']) || 0),
      'Autre': Math.max(0, Number(settings.defaultPrices['Autre']) || 0),
    },
  };

  db.prepare(
    "INSERT INTO app_settings (key, value) VALUES ('business_settings', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(JSON.stringify(clean));

  return clean;
}

interface UserRow {
  id: number;
  full_name: string;
  email: string;
  password_hash?: string;
  role: string;
  is_active: number;
  created_at: string;
  last_login_at: string | null;
}

function mapRowToUser(row: UserRow): BackofficeUser {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role as UserRole,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at ?? null,
  };
}

export function countAdminUsers(): number {
  const db = getDb();
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'Admin'")
    .get() as { count: number };
  return Number(row?.count ?? 0);
}

export function countActiveAdminUsers(): number {
  const db = getDb();
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'Admin' AND is_active = 1")
    .get() as { count: number };
  return Number(row?.count ?? 0);
}

export function listUsers(): BackofficeUser[] {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT id, full_name, email, role, is_active, created_at, last_login_at FROM users ORDER BY id ASC',
    )
    .all() as unknown as UserRow[];
  return rows.map(mapRowToUser);
}

export function getUserById(id: number): BackofficeUser | null {
  const db = getDb();
  const row = db
    .prepare(
      'SELECT id, full_name, email, role, is_active, created_at, last_login_at FROM users WHERE id = ?',
    )
    .get(id) as unknown as UserRow | undefined;
  return row ? mapRowToUser(row) : null;
}

export function getUserByEmail(email: string): BackofficeUser | null {
  const db = getDb();
  const row = db
    .prepare(
      'SELECT id, full_name, email, role, is_active, created_at, last_login_at FROM users WHERE email = ?',
    )
    .get(normalizeEmail(email)) as unknown as UserRow | undefined;
  return row ? mapRowToUser(row) : null;
}

export function findUserForAuth(
  email: string,
): { user: BackofficeUser; passwordHash: string } | null {
  const db = getDb();
  const row = db
    .prepare(
      'SELECT id, full_name, email, password_hash, role, is_active, created_at, last_login_at FROM users WHERE email = ?',
    )
    .get(normalizeEmail(email)) as unknown as UserRow | undefined;
  if (!row || !row.password_hash) return null;
  return {
    user: mapRowToUser(row),
    passwordHash: row.password_hash,
  };
}

export function getFirstActiveAdmin(): BackofficeUser | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT id, full_name, email, role, is_active, created_at, last_login_at FROM users WHERE role = 'Admin' AND is_active = 1 ORDER BY id ASC LIMIT 1",
    )
    .get() as unknown as UserRow | undefined;
  return row ? mapRowToUser(row) : null;
}

export function claimInitialAdmin(input: {
  fullName: string;
  email: string;
  passwordHash: string;
}): BackofficeUser | null {
  const db = getDb();
  const now = new Date().toISOString();
  const email = normalizeEmail(input.email);

  db.exec('BEGIN IMMEDIATE;');
  try {
    const adminRow = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'Admin'")
      .get() as { count: number };

    if (Number(adminRow?.count ?? 0) > 0) {
      db.exec('ROLLBACK;');
      return null;
    }

    const result = db
      .prepare(
        `INSERT INTO users (full_name, email, password_hash, role, is_active, created_at, last_login_at)
         VALUES (?, ?, ?, 'Admin', 1, ?, ?)`,
      )
      .run(input.fullName.trim(), email, input.passwordHash, now, now);

    db.exec('COMMIT;');
    return getUserById(Number(result.lastInsertRowid));
  } catch (error) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // ignore rollback errors
    }
    throw error;
  }
}

export function createBackofficeUser(input: {
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
}): BackofficeUser {
  const db = getDb();
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO users (full_name, email, password_hash, role, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.fullName.trim(),
      normalizeEmail(input.email),
      input.passwordHash,
      input.role,
      input.isActive ? 1 : 0,
      now,
    );

  const created = getUserById(Number(result.lastInsertRowid));
  if (!created) {
    throw new Error("Impossible de relire l'utilisateur créé.");
  }
  return created;
}

export function updateBackofficeUser(
  id: number,
  input: {
    fullName: string;
    email: string;
    passwordHash?: string;
    role: UserRole;
    isActive: boolean;
  },
): BackofficeUser | null {
  const db = getDb();
  const existing = getUserById(id);
  if (!existing) return null;

  const email = normalizeEmail(input.email);
  if (input.passwordHash) {
    db.prepare(
      `UPDATE users
       SET full_name = ?, email = ?, password_hash = ?, role = ?, is_active = ?
       WHERE id = ?`,
    ).run(
      input.fullName.trim(),
      email,
      input.passwordHash,
      input.role,
      input.isActive ? 1 : 0,
      id,
    );
  } else {
    db.prepare(
      `UPDATE users
       SET full_name = ?, email = ?, role = ?, is_active = ?
       WHERE id = ?`,
    ).run(input.fullName.trim(), email, input.role, input.isActive ? 1 : 0, id);
  }

  return getUserById(id);
}

export function updateUserActiveStatus(
  id: number,
  isActive: boolean,
): BackofficeUser | null {
  const db = getDb();
  const existing = getUserById(id);
  if (!existing) return null;
  db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(
    isActive ? 1 : 0,
    id,
  );
  return getUserById(id);
}

export function deleteBackofficeUser(id: number): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM users WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

export function recordUserLogin(id: number): void {
  const db = getDb();
  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    id,
  );
}

