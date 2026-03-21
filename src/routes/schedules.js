const express = require('express');
const router = express.Router();
const ScheduleModel = require('../models/schedule');
const AccountModel = require('../models/account');
const StorageModel = require('../models/storage');
const scheduler = require('../services/scheduler');

router.get('/', (req, res) => {
  const schedules = ScheduleModel.findAll();
  res.render('schedules/index', {
    title: 'Backup Schedules',
    schedules,
    flash: req.flash(),
  });
});

router.get('/new', (req, res) => {
  const accounts = AccountModel.findAll();
  const storages = StorageModel.findAll();
  res.render('schedules/form', {
    title: 'Create Schedule',
    schedule: null,
    accounts,
    storages,
    flash: req.flash(),
  });
});

router.post('/', (req, res) => {
  const { account_id, storage_id, cron_expression, retention_count } = req.body;

  if (!account_id || !storage_id) {
    req.flash('error', 'Account and storage are required.');
    return res.redirect('/schedules/new');
  }

  try {
    ScheduleModel.create({
      account_id: parseInt(account_id, 10),
      storage_id: parseInt(storage_id, 10),
      cron_expression: cron_expression || '0 2 * * *',
      retention_count: parseInt(retention_count, 10) || 30,
    });
    scheduler.refresh();
    req.flash('success', 'Schedule created.');
    res.redirect('/schedules');
  } catch (err) {
    req.flash('error', `Failed: ${err.message}`);
    res.redirect('/schedules/new');
  }
});

router.get('/:id/edit', (req, res) => {
  const schedule = ScheduleModel.findById(parseInt(req.params.id, 10));
  if (!schedule) {
    req.flash('error', 'Schedule not found.');
    return res.redirect('/schedules');
  }
  const accounts = AccountModel.findAll();
  const storages = StorageModel.findAll();
  res.render('schedules/form', {
    title: 'Edit Schedule',
    schedule,
    accounts,
    storages,
    flash: req.flash(),
  });
});

router.post('/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { account_id, storage_id, cron_expression, retention_count } = req.body;

  try {
    ScheduleModel.update(id, {
      account_id: parseInt(account_id, 10),
      storage_id: parseInt(storage_id, 10),
      cron_expression,
      retention_count: parseInt(retention_count, 10) || 30,
    });
    scheduler.refresh();
    req.flash('success', 'Schedule updated.');
    res.redirect('/schedules');
  } catch (err) {
    req.flash('error', `Failed: ${err.message}`);
    res.redirect(`/schedules/${id}/edit`);
  }
});

router.post('/:id/delete', (req, res) => {
  ScheduleModel.delete(parseInt(req.params.id, 10));
  scheduler.refresh();
  req.flash('success', 'Schedule deleted.');
  res.redirect('/schedules');
});

router.post('/:id/toggle', (req, res) => {
  ScheduleModel.toggleEnabled(parseInt(req.params.id, 10));
  scheduler.refresh();
  res.redirect('/schedules');
});

module.exports = router;
