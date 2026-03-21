const { getDb } = require('../db');

const BackupRunModel = {
  findAll(limit = 50) {
    return getDb().prepare(`
      SELECT br.*, ia.name as account_name, sl.name as storage_name
      FROM backup_runs br
      JOIN imap_accounts ia ON br.account_id = ia.id
      JOIN storage_locations sl ON br.storage_id = sl.id
      ORDER BY br.started_at DESC
      LIMIT ?
    `).all(limit);
  },

  findById(id) {
    return getDb().prepare(`
      SELECT br.*, ia.name as account_name, sl.name as storage_name
      FROM backup_runs br
      JOIN imap_accounts ia ON br.account_id = ia.id
      JOIN storage_locations sl ON br.storage_id = sl.id
      WHERE br.id = ?
    `).get(id);
  },

  findByVersionId(versionId) {
    return getDb().prepare(`
      SELECT br.*, ia.name as account_name, sl.name as storage_name
      FROM backup_runs br
      JOIN imap_accounts ia ON br.account_id = ia.id
      JOIN storage_locations sl ON br.storage_id = sl.id
      WHERE br.version_id = ?
    `).get(versionId);
  },

  findByAccountId(accountId, limit = 20) {
    return getDb().prepare(`
      SELECT br.*, ia.name as account_name, sl.name as storage_name
      FROM backup_runs br
      JOIN imap_accounts ia ON br.account_id = ia.id
      JOIN storage_locations sl ON br.storage_id = sl.id
      WHERE br.account_id = ?
      ORDER BY br.started_at DESC
      LIMIT ?
    `).all(accountId, limit);
  },

  create({ schedule_id, account_id, storage_id, version_id }) {
    const stmt = getDb().prepare(
      `INSERT INTO backup_runs (schedule_id, account_id, storage_id, version_id)
       VALUES (?, ?, ?, ?)`
    );
    const result = stmt.run(schedule_id || null, account_id, storage_id, version_id);
    return this.findById(result.lastInsertRowid);
  },

  updateProgress(id, { total_messages, backed_up_messages, total_folders }) {
    const stmt = getDb().prepare(
      `UPDATE backup_runs
       SET total_messages = COALESCE(?, total_messages),
           backed_up_messages = COALESCE(?, backed_up_messages),
           total_folders = COALESCE(?, total_folders)
       WHERE id = ?`
    );
    stmt.run(total_messages, backed_up_messages, total_folders, id);
  },

  complete(id) {
    getDb().prepare(
      `UPDATE backup_runs SET status = 'completed', completed_at = datetime('now') WHERE id = ?`
    ).run(id);
    return this.findById(id);
  },

  fail(id, errorMessage) {
    getDb().prepare(
      `UPDATE backup_runs SET status = 'failed', error_message = ?, completed_at = datetime('now') WHERE id = ?`
    ).run(errorMessage, id);
    return this.findById(id);
  },

  getStats() {
    return getDb().prepare(`
      SELECT
        COUNT(*) as total_runs,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
        SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) as running,
        SUM(backed_up_messages) as total_messages_backed_up
      FROM backup_runs
    `).get();
  },
};

module.exports = BackupRunModel;
