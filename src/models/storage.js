const { getDb } = require('../db');

const StorageModel = {
  findAll() {
    return getDb().prepare('SELECT * FROM storage_locations ORDER BY name').all()
      .map(row => ({ ...row, config: JSON.parse(row.config) }));
  },

  findById(id) {
    const row = getDb().prepare('SELECT * FROM storage_locations WHERE id = ?').get(id);
    if (!row) return null;
    return { ...row, config: JSON.parse(row.config) };
  },

  create({ name, type, config: cfg }) {
    const stmt = getDb().prepare(
      `INSERT INTO storage_locations (name, type, config) VALUES (?, ?, ?)`
    );
    const result = stmt.run(name, type, JSON.stringify(cfg || {}));
    return this.findById(result.lastInsertRowid);
  },

  update(id, { name, type, config: cfg }) {
    const existing = this.findById(id);
    if (!existing) return null;

    const stmt = getDb().prepare(
      `UPDATE storage_locations
       SET name = ?, type = ?, config = ?, updated_at = datetime('now')
       WHERE id = ?`
    );
    stmt.run(
      name || existing.name,
      type || existing.type,
      JSON.stringify(cfg || existing.config),
      id
    );
    return this.findById(id);
  },

  delete(id) {
    return getDb().prepare('DELETE FROM storage_locations WHERE id = ?').run(id);
  },

  toggleEnabled(id) {
    const storage = this.findById(id);
    if (!storage) return null;
    getDb().prepare('UPDATE storage_locations SET enabled = ?, updated_at = datetime(\'now\') WHERE id = ?')
      .run(storage.enabled ? 0 : 1, id);
    return this.findById(id);
  },
};

module.exports = StorageModel;
