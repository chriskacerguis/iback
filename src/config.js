const path = require('path');

const config = {
  port: process.env.PORT || 3000,
  dbPath: process.env.DB_PATH || path.join(__dirname, '..', '..', 'data', 'iback.db'),
  sessionSecret: process.env.SESSION_SECRET || 'change-me-in-production',
  defaultBackupDir: process.env.DEFAULT_BACKUP_DIR || path.join(__dirname, '..', '..', 'data', 'backups'),
};

module.exports = config;
