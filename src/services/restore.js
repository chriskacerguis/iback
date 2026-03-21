const { ImapFlow } = require('imapflow');
const RestoreRunModel = require('../models/restoreRun');
const BackupRunModel = require('../models/backupRun');
const AccountModel = require('../models/account');
const StorageModel = require('../models/storage');
const { createStorageProvider } = require('./storage');
const alertService = require('./alert');

class RestoreEngine {
  constructor() {
    this.running = new Map();
  }

  async runRestore(backupRunId, targetAccountId) {
    const backupRun = BackupRunModel.findById(backupRunId);
    if (!backupRun) throw new Error(`Backup run ${backupRunId} not found`);
    if (backupRun.status !== 'completed') throw new Error('Can only restore from a completed backup');

    const sourceAccount = AccountModel.findById(backupRun.account_id);
    if (!sourceAccount) throw new Error('Source account not found');

    const targetAccount = AccountModel.findById(targetAccountId);
    if (!targetAccount) throw new Error('Target account not found');

    const storage = StorageModel.findById(backupRun.storage_id);
    if (!storage) throw new Error('Storage location not found');

    const run = RestoreRunModel.create({
      backup_run_id: backupRunId,
      account_id: backupRun.account_id,
      storage_id: backupRun.storage_id,
      version_id: backupRun.version_id,
      target_account_id: targetAccountId,
    });

    this.running.set(run.id, { cancel: false });

    try {
      const provider = createStorageProvider(storage.type, storage.config);
      const basePath = `${sourceAccount.username}/${backupRun.version_id}`;

      // Read folder metadata
      let folders;
      try {
        const foldersData = await provider.readFile(`${basePath}/_metadata/folders.json`);
        folders = JSON.parse(foldersData.toString());
      } catch {
        throw new Error('Could not read backup folder metadata');
      }

      RestoreRunModel.updateProgress(run.id, {
        total_folders: folders.length,
        total_messages: null,
        restored_messages: null,
      });

      // Connect to target IMAP
      const client = new ImapFlow({
        host: targetAccount.host,
        port: targetAccount.port,
        secure: !!targetAccount.tls,
        auth: { user: targetAccount.username, pass: targetAccount.password },
        logger: false,
      });

      await client.connect();

      let totalMessages = 0;
      let restored = 0;

      for (const folder of folders) {
        if (this.running.get(run.id)?.cancel) {
          throw new Error('Restore cancelled');
        }

        const safeFolderPath = folder.path.replace(/[/\\]/g, '_');

        // List all .eml files in this folder from storage
        let files;
        try {
          files = await provider.listFiles(`${basePath}/${safeFolderPath}`);
        } catch {
          continue; // folder may not exist in backup
        }

        const emlFiles = files.filter(f => f.endsWith('.eml'));
        totalMessages += emlFiles.length;

        RestoreRunModel.updateProgress(run.id, {
          total_messages: totalMessages,
          restored_messages: restored,
          total_folders: null,
        });

        if (emlFiles.length === 0) continue;

        // Ensure the mailbox exists on the target
        try {
          await client.mailboxCreate(folder.path);
        } catch {
          // Mailbox may already exist, that's fine
        }

        const lock = await client.getMailboxLock(folder.path);
        try {
          for (const emlFile of emlFiles) {
            if (this.running.get(run.id)?.cancel) {
              throw new Error('Restore cancelled');
            }

            // Read the email source
            const emailData = await provider.readFile(`${basePath}/${safeFolderPath}/${emlFile}`);

            // Read message metadata for flags
            let flags = [];
            const metaFile = emlFile.replace('.eml', '.meta.json');
            try {
              const metaData = await provider.readFile(`${basePath}/${safeFolderPath}/${metaFile}`);
              const meta = JSON.parse(metaData.toString());
              flags = (meta.flags || []).filter(f => f !== '\\Recent');
            } catch {
              // No metadata, upload without flags
            }

            // Append the message to the target mailbox
            await client.append(folder.path, emailData, flags, new Date());

            restored++;
            if (restored % 50 === 0) {
              RestoreRunModel.updateProgress(run.id, {
                total_messages: totalMessages,
                restored_messages: restored,
                total_folders: null,
              });
            }
          }
        } finally {
          lock.release();
        }
      }

      await client.logout();

      RestoreRunModel.updateProgress(run.id, {
        total_messages: totalMessages,
        restored_messages: restored,
        total_folders: folders.length,
      });

      const completed = RestoreRunModel.complete(run.id);
      this.running.delete(run.id);
      return completed;

    } catch (err) {
      const failed = RestoreRunModel.fail(run.id, err.message);
      this.running.delete(run.id);

      try {
        const sourceAccount = AccountModel.findById(backupRun.account_id);
        await alertService.sendFailureAlert(sourceAccount, `Restore failed: ${err.message}`, run);
      } catch (alertErr) {
        console.error('Failed to send restore alert:', alertErr.message);
      }

      throw err;
    }
  }

  cancelRestore(runId) {
    const tracker = this.running.get(runId);
    if (tracker) {
      tracker.cancel = true;
    }
  }

  isRunning(runId) {
    return this.running.has(runId);
  }
}

module.exports = new RestoreEngine();
