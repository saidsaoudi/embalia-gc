-- Embalia – Schéma SQLite pour la gestion des commandes et des utilisateurs
PRAGMA journal_mode = WAL;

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
