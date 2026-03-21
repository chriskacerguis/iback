const { getDb } = require('../db');

const AlertModel = {
  get() {
    return getDb().prepare('SELECT * FROM alert_settings LIMIT 1').get();
  },

  upsert({ smtp_host, smtp_port, smtp_secure, smtp_user, smtp_pass, from_address, to_address, enabled }) {
    const existing = this.get();

    if (existing) {
      getDb().prepare(
        `UPDATE alert_settings
         SET smtp_host = ?, smtp_port = ?, smtp_secure = ?, smtp_user = ?, smtp_pass = ?,
             from_address = ?, to_address = ?, enabled = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(smtp_host, smtp_port || 587, smtp_secure ? 1 : 0, smtp_user, smtp_pass,
        from_address, to_address, enabled !== undefined ? (enabled ? 1 : 0) : 1, existing.id);
      return this.get();
    }

    getDb().prepare(
      `INSERT INTO alert_settings (smtp_host, smtp_port, smtp_secure, smtp_user, smtp_pass, from_address, to_address, enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(smtp_host, smtp_port || 587, smtp_secure ? 1 : 0, smtp_user, smtp_pass,
      from_address, to_address, enabled !== undefined ? (enabled ? 1 : 0) : 1);
    return this.get();
  },
};

module.exports = AlertModel;
