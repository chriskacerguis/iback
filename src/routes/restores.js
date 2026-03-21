const express = require('express');
const router = express.Router();
const RestoreRunModel = require('../models/restoreRun');
const BackupRunModel = require('../models/backupRun');
const AccountModel = require('../models/account');
const restoreEngine = require('../services/restore');

router.get('/', (req, res) => {
  const runs = RestoreRunModel.findAll(100);
  res.render('restores/index', { title: 'Restore History', runs, flash: req.flash() });
});

router.get('/new', (req, res) => {
  const backupRunId = parseInt(req.query.backup_run_id, 10);
  const backupRun = backupRunId ? BackupRunModel.findById(backupRunId) : null;

  const completedBackups = BackupRunModel.findAll(200).filter(r => r.status === 'completed');
  const accounts = AccountModel.findAll();

  res.render('restores/form', {
    title: 'Restore Snapshot',
    backupRun,
    completedBackups,
    accounts,
    flash: req.flash(),
  });
});

router.post('/run', async (req, res) => {
  const { backup_run_id, target_account_id } = req.body;

  if (!backup_run_id || !target_account_id) {
    req.flash('error', 'Backup snapshot and target account are required.');
    return res.redirect('/restores/new');
  }

  try {
    restoreEngine.runRestore(
      parseInt(backup_run_id, 10),
      parseInt(target_account_id, 10)
    ).catch(err => {
      console.error('Restore failed:', err.message);
    });

    req.flash('success', 'Restore started. Check the history for progress.');
    res.redirect('/restores');
  } catch (err) {
    req.flash('error', `Failed to start restore: ${err.message}`);
    res.redirect('/restores/new');
  }
});

router.get('/:id', (req, res) => {
  const run = RestoreRunModel.findById(parseInt(req.params.id, 10));
  if (!run) {
    req.flash('error', 'Restore run not found.');
    return res.redirect('/restores');
  }
  res.render('restores/detail', { title: `Restore ${run.version_id}`, run, flash: req.flash() });
});

module.exports = router;
