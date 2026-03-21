const express = require('express');
const router = express.Router();
const BackupRunModel = require('../models/backupRun');
const AccountModel = require('../models/account');
const StorageModel = require('../models/storage');
const backupEngine = require('../services/backup');

router.get('/', (req, res) => {
  const runs = BackupRunModel.findAll(100);
  res.render('backups/index', { title: 'Backup History', runs, flash: req.flash() });
});

router.get('/:id', (req, res) => {
  const run = BackupRunModel.findById(parseInt(req.params.id, 10));
  if (!run) {
    req.flash('error', 'Backup run not found.');
    return res.redirect('/backups');
  }
  res.render('backups/detail', { title: `Backup ${run.version_id}`, run, flash: req.flash() });
});

// Manual backup trigger
router.post('/run', async (req, res) => {
  const { account_id, storage_id } = req.body;

  if (!account_id || !storage_id) {
    req.flash('error', 'Account and storage are required.');
    return res.redirect('/backups');
  }

  try {
    // Start backup asynchronously
    backupEngine.runBackup(
      parseInt(account_id, 10),
      parseInt(storage_id, 10)
    ).catch(err => {
      console.error('Manual backup failed:', err.message);
    });

    req.flash('success', 'Backup started. Check the history for progress.');
    res.redirect('/backups');
  } catch (err) {
    req.flash('error', `Failed to start backup: ${err.message}`);
    res.redirect('/backups');
  }
});

// Run backup form
router.get('/run/new', (req, res) => {
  const accounts = AccountModel.findAll();
  const storages = StorageModel.findAll();
  res.render('backups/run', {
    title: 'Run Manual Backup',
    accounts,
    storages,
    flash: req.flash(),
  });
});

module.exports = router;
