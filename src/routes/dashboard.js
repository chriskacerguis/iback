const express = require('express');
const router = express.Router();
const BackupRunModel = require('../models/backupRun');
const AccountModel = require('../models/account');
const StorageModel = require('../models/storage');
const ScheduleModel = require('../models/schedule');

router.get('/', (req, res) => {
  const stats = BackupRunModel.getStats();
  const recentRuns = BackupRunModel.findAll(10);
  const accounts = AccountModel.findAll();
  const storages = StorageModel.findAll();
  const schedules = ScheduleModel.findAll();

  res.render('dashboard', {
    title: 'Dashboard',
    stats,
    recentRuns,
    accounts,
    storages,
    schedules,
    flash: req.flash(),
  });
});

module.exports = router;
