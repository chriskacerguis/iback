const { getDb } = require('../db');

const RestoreRunModel = {
  findAll(limit = 50) {
    return getDb().prepare(`
      SELECT rr.*,
        ia.name as account_name,
        ta.name as target_account_name,
        sl.name as storage_name
      FROM restore_runs rr
      JOIN imap_accounts ia ON rr.account_id = ia.id
      JOIN imap_accounts ta ON rr.target_account_id = ta.id
      JOIN storage_locations sl ON rr.storage_id = sl.id
      ORDER BY rr.started_at DESC
      LIMIT ?
    `).all(limit);
  },

  findById(id) {
    return getDb().prepare(`
      SELECT rr.*,
        ia.name as account_name,
        ta.name as target_account_name,
        sl.name as storage_name
      FROM restore_runs rr
      JOIN imap_accounts ia ON rr.account_id = ia.id
      JOIN imap_accounts ta ON rr.target_account_id = ta.id
      JOIN storage_locations sl ON rr.storage_id = sl.id
      WHERE rr.id = ?
    `).get(id);
  },

  create({ backup_run_id, account_id, storage_id, version_id, target_account_id }) {
    const stmt = getDb().prepare(
      `INSERT INTO restore_runs (backup_run_id, account_id, storage_id, version_id, target_account_id)
       VALUES (?, ?, ?, ?, ?)`
    );
    const result = stmt.run(backup_run_id, account_id, storage_id, version_id, target_account_id);
    return this.findById(result.lastInsertRowid);
  },

  updateProgress(id, { total_messages, restored_messages, total_folders }) {
    const stmt = getDb().prepare(
      `UPDATE restore_runs
       SET total_messages = COALESCE(?, total_messages),
           restored_messages = COALESCE(?, restored_messages),
           total_folders = COALESCE(?, total_folders)
       WHERE id = ?`
    );
    stmt.run(total_messages, restored_messages, total_folders, id);
  },

  complete(id) {
    getDb().prepare(
      `UPDATE restore_runs SET status = 'completed', completed_at = datetime('now') WHERE id = ?`
    ).run(id);
    return this.findById(id);
  },

  fail(id, errorMessage) {
    getDb().prepare(
      `UPDATE restore_runs SET status = 'failed', error_message = ?, completed_at = datetime('now') WHERE id = ?`
    ).run(errorMessage, id);
    return this.findById(id);
  },
};

module.exports = RestoreRunModel;
