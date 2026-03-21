const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const { v4: uuidv4 } = require('uuid');
const BackupRunModel = require('../models/backupRun');
const AccountModel = require('../models/account');
const StorageModel = require('../models/storage');
const { createStorageProvider } = require('./storage');
const alertService = require('./alert');

class BackupEngine {
  constructor() {
    this.running = new Map();
  }

  async testConnection(account) {
    const client = new ImapFlow({
      host: account.host,
      port: account.port,
      secure: !!account.tls,
      auth: { user: account.username, pass: account.password },
      logger: false,
    });

    try {
      await client.connect();
      const mailboxes = await client.list();
      await client.logout();
      return { success: true, folders: mailboxes.length };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async runBackup(accountId, storageId, scheduleId = null) {
    const account = AccountModel.findById(accountId);
    if (!account) throw new Error(`Account ${accountId} not found`);

    const storage = StorageModel.findById(storageId);
    if (!storage) throw new Error(`Storage ${storageId} not found`);

    const versionId = new Date().toISOString().replace(/[:.]/g, '-') + '_' + uuidv4().slice(0, 8);

    const run = BackupRunModel.create({
      schedule_id: scheduleId,
      account_id: accountId,
      storage_id: storageId,
      version_id: versionId,
    });

    // Track this run
    this.running.set(run.id, { cancel: false });

    try {
      const provider = createStorageProvider(storage.type, storage.config);
      const basePath = `${account.username}/${versionId}`;

      const client = new ImapFlow({
        host: account.host,
        port: account.port,
        secure: !!account.tls,
        auth: { user: account.username, pass: account.password },
        logger: false,
      });

      await client.connect();

      // Get all mailboxes
      const mailboxes = await client.list();
      BackupRunModel.updateProgress(run.id, {
        total_folders: mailboxes.length,
        total_messages: null,
        backed_up_messages: null,
      });

      // Save folder structure as metadata
      const folderMeta = mailboxes.map(mb => ({
        path: mb.path,
        name: mb.name,
        delimiter: mb.delimiter,
        flags: mb.flags ? Array.from(mb.flags) : [],
        specialUse: mb.specialUse || null,
      }));

      await provider.writeFile(
        `${basePath}/_metadata/folders.json`,
        Buffer.from(JSON.stringify(folderMeta, null, 2))
      );

      let totalMessages = 0;
      let backedUp = 0;

      // Process each mailbox
      for (const mailbox of mailboxes) {
        if (this.running.get(run.id)?.cancel) {
          throw new Error('Backup cancelled');
        }

        try {
          const lock = await client.getMailboxLock(mailbox.path);
          try {
            const status = await client.status(mailbox.path, { messages: true });
            totalMessages += status.messages || 0;
            BackupRunModel.updateProgress(run.id, {
              total_messages: totalMessages,
              backed_up_messages: backedUp,
              total_folders: null,
            });

            if (status.messages === 0) continue;

            // Fetch all messages in this mailbox
            const safeFolderPath = mailbox.path.replace(/[/\\]/g, '_');

            for await (const message of client.fetch('1:*', {
              source: true,
              envelope: true,
              flags: true,
              uid: true,
            })) {
              if (this.running.get(run.id)?.cancel) {
                throw new Error('Backup cancelled');
              }

              const uid = message.uid;
              const flags = message.flags ? Array.from(message.flags) : [];

              // Store raw email source
              const emailPath = `${basePath}/${safeFolderPath}/${uid}.eml`;
              await provider.writeFile(emailPath, message.source);

              // Store message metadata
              const meta = {
                uid,
                flags,
                envelope: message.envelope,
                folder: mailbox.path,
              };
              const metaPath = `${basePath}/${safeFolderPath}/${uid}.meta.json`;
              await provider.writeFile(metaPath, Buffer.from(JSON.stringify(meta, null, 2)));

              backedUp++;
              if (backedUp % 50 === 0) {
                BackupRunModel.updateProgress(run.id, {
                  total_messages: totalMessages,
                  backed_up_messages: backedUp,
                  total_folders: null,
                });
              }
            }
          } finally {
            lock.release();
          }
        } catch (folderErr) {
          // Log error but continue with other folders
          console.error(`Error backing up folder ${mailbox.path}:`, folderErr.message);
        }
      }

      await client.logout();

      BackupRunModel.updateProgress(run.id, {
        total_messages: totalMessages,
        backed_up_messages: backedUp,
        total_folders: mailboxes.length,
      });

      // Save run metadata
      await provider.writeFile(
        `${basePath}/_metadata/run.json`,
        Buffer.from(JSON.stringify({
          version_id: versionId,
          account: account.name,
          started_at: run.started_at,
          completed_at: new Date().toISOString(),
          total_folders: mailboxes.length,
          total_messages: totalMessages,
          backed_up_messages: backedUp,
        }, null, 2))
      );

      const completed = BackupRunModel.complete(run.id);
      this.running.delete(run.id);
      return completed;

    } catch (err) {
      const failed = BackupRunModel.fail(run.id, err.message);
      this.running.delete(run.id);

      // Send alert on failure
      try {
        await alertService.sendFailureAlert(account, err.message, run);
      } catch (alertErr) {
        console.error('Failed to send alert:', alertErr.message);
      }

      throw err;
    }
  }

  cancelBackup(runId) {
    const tracker = this.running.get(runId);
    if (tracker) {
      tracker.cancel = true;
    }
  }

  isRunning(runId) {
    return this.running.has(runId);
  }
}

module.exports = new BackupEngine();
