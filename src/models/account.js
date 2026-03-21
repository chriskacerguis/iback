const { getDb } = require('../db');

const AccountModel = {
  findAll() {
    return getDb().prepare('SELECT * FROM imap_accounts ORDER BY name').all();
  },

  findById(id) {
    return getDb().prepare('SELECT * FROM imap_accounts WHERE id = ?').get(id);
  },

  create({ name, host, port, tls, username, password }) {
    const stmt = getDb().prepare(
      `INSERT INTO imap_accounts (name, host, port, tls, username, password)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const result = stmt.run(name, host, port || 993, tls ? 1 : 0, username, password);
    return this.findById(result.lastInsertRowid);
  },

  update(id, { name, host, port, tls, username, password }) {
    const existing = this.findById(id);
    if (!existing) return null;

    const stmt = getDb().prepare(
      `UPDATE imap_accounts
       SET name = ?, host = ?, port = ?, tls = ?, username = ?, password = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    );
    stmt.run(
      name || existing.name,
      host || existing.host,
      port || existing.port,
      tls !== undefined ? (tls ? 1 : 0) : existing.tls,
      username || existing.username,
      password || existing.password,
      id
    );
    return this.findById(id);
  },

  delete(id) {
    return getDb().prepare('DELETE FROM imap_accounts WHERE id = ?').run(id);
  },

  toggleEnabled(id) {
    const account = this.findById(id);
    if (!account) return null;
    getDb().prepare('UPDATE imap_accounts SET enabled = ?, updated_at = datetime(\'now\') WHERE id = ?')
      .run(account.enabled ? 0 : 1, id);
    return this.findById(id);
  },
};

module.exports = AccountModel;
