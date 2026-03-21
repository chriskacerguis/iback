const { getDb } = require('../db');

const ScheduleModel = {
  findAll() {
    return getDb().prepare(`
      SELECT bs.*, ia.name as account_name, sl.name as storage_name
      FROM backup_schedules bs
      JOIN imap_accounts ia ON bs.account_id = ia.id
      JOIN storage_locations sl ON bs.storage_id = sl.id
      ORDER BY bs.created_at DESC
    `).all();
  },

  findById(id) {
    return getDb().prepare(`
      SELECT bs.*, ia.name as account_name, sl.name as storage_name
      FROM backup_schedules bs
      JOIN imap_accounts ia ON bs.account_id = ia.id
      JOIN storage_locations sl ON bs.storage_id = sl.id
      WHERE bs.id = ?
    `).get(id);
  },

  findEnabled() {
    return getDb().prepare(`
      SELECT bs.*, ia.name as account_name, sl.name as storage_name
      FROM backup_schedules bs
      JOIN imap_accounts ia ON bs.account_id = ia.id
      JOIN storage_locations sl ON bs.storage_id = sl.id
      WHERE bs.enabled = 1 AND ia.enabled = 1 AND sl.enabled = 1
    `).all();
  },

  create({ account_id, storage_id, cron_expression, retention_count }) {
    const stmt = getDb().prepare(
      `INSERT INTO backup_schedules (account_id, storage_id, cron_expression, retention_count)
       VALUES (?, ?, ?, ?)`
    );
    const result = stmt.run(account_id, storage_id, cron_expression || '0 2 * * *', retention_count || 30);
    return this.findById(result.lastInsertRowid);
  },

  update(id, { account_id, storage_id, cron_expression, retention_count }) {
    const existing = this.findById(id);
    if (!existing) return null;

    const stmt = getDb().prepare(
      `UPDATE backup_schedules
       SET account_id = ?, storage_id = ?, cron_expression = ?, retention_count = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    );
    stmt.run(
      account_id || existing.account_id,
      storage_id || existing.storage_id,
      cron_expression || existing.cron_expression,
      retention_count || existing.retention_count,
      id
    );
    return this.findById(id);
  },

  delete(id) {
    return getDb().prepare('DELETE FROM backup_schedules WHERE id = ?').run(id);
  },

  toggleEnabled(id) {
    const schedule = this.findById(id);
    if (!schedule) return null;
    getDb().prepare('UPDATE backup_schedules SET enabled = ?, updated_at = datetime(\'now\') WHERE id = ?')
      .run(schedule.enabled ? 0 : 1, id);
    return this.findById(id);
  },
};

module.exports = ScheduleModel;
