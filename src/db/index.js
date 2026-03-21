const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const config = require('../config');

let db;

function getDb() {
  if (db) return db;

  const dir = path.dirname(config.dbPath);
  if (!dir || dir === '.') throw new Error('Invalid database path');
  fs.mkdirSync(dir, { recursive: true });

  db = new Database(config.dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}

function initialize() {
  const conn = getDb();

  conn.exec(`
    CREATE TABLE IF NOT EXISTS imap_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      host TEXT NOT NULL,
      port INTEGER NOT NULL DEFAULT 993,
      tls INTEGER NOT NULL DEFAULT 1,
      username TEXT NOT NULL,
      password TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS storage_locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('local', 's3')),
      config TEXT NOT NULL DEFAULT '{}',
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS backup_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL,
      storage_id INTEGER NOT NULL,
      cron_expression TEXT NOT NULL DEFAULT '0 2 * * *',
      retention_count INTEGER NOT NULL DEFAULT 30,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (account_id) REFERENCES imap_accounts(id) ON DELETE CASCADE,
      FOREIGN KEY (storage_id) REFERENCES storage_locations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS backup_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      schedule_id INTEGER,
      account_id INTEGER NOT NULL,
      storage_id INTEGER NOT NULL,
      version_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'running' CHECK(status IN ('running', 'completed', 'failed')),
      total_messages INTEGER DEFAULT 0,
      backed_up_messages INTEGER DEFAULT 0,
      total_folders INTEGER DEFAULT 0,
      error_message TEXT,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT,
      FOREIGN KEY (schedule_id) REFERENCES backup_schedules(id) ON DELETE SET NULL,
      FOREIGN KEY (account_id) REFERENCES imap_accounts(id) ON DELETE CASCADE,
      FOREIGN KEY (storage_id) REFERENCES storage_locations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS restore_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      backup_run_id INTEGER NOT NULL,
      account_id INTEGER NOT NULL,
      storage_id INTEGER NOT NULL,
      version_id TEXT NOT NULL,
      target_account_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'running' CHECK(status IN ('running', 'completed', 'failed')),
      total_messages INTEGER DEFAULT 0,
      restored_messages INTEGER DEFAULT 0,
      total_folders INTEGER DEFAULT 0,
      error_message TEXT,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT,
      FOREIGN KEY (backup_run_id) REFERENCES backup_runs(id) ON DELETE CASCADE,
      FOREIGN KEY (account_id) REFERENCES imap_accounts(id) ON DELETE CASCADE,
      FOREIGN KEY (storage_id) REFERENCES storage_locations(id) ON DELETE CASCADE,
      FOREIGN KEY (target_account_id) REFERENCES imap_accounts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS alert_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      smtp_host TEXT NOT NULL,
      smtp_port INTEGER NOT NULL DEFAULT 587,
      smtp_secure INTEGER NOT NULL DEFAULT 0,
      smtp_user TEXT NOT NULL,
      smtp_pass TEXT NOT NULL,
      from_address TEXT NOT NULL,
      to_address TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  return conn;
}

module.exports = { getDb, initialize };
