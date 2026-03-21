const express = require('express');
const router = express.Router();
const AccountModel = require('../models/account');
const backupEngine = require('../services/backup');

router.get('/', (req, res) => {
  const accounts = AccountModel.findAll();
  res.render('accounts/index', { title: 'IMAP Accounts', accounts, flash: req.flash() });
});

router.get('/new', (req, res) => {
  res.render('accounts/form', { title: 'Add IMAP Account', account: null, flash: req.flash() });
});

router.post('/', (req, res) => {
  const { name, host, port, tls, username, password } = req.body;

  if (!name || !host || !username || !password) {
    req.flash('error', 'All fields are required.');
    return res.redirect('/accounts/new');
  }

  try {
    AccountModel.create({
      name: name.trim(),
      host: host.trim(),
      port: parseInt(port, 10) || 993,
      tls: tls === 'on',
      username: username.trim(),
      password,
    });
    req.flash('success', 'Account added successfully.');
    res.redirect('/accounts');
  } catch (err) {
    req.flash('error', `Failed to add account: ${err.message}`);
    res.redirect('/accounts/new');
  }
});

router.get('/:id/edit', (req, res) => {
  const account = AccountModel.findById(parseInt(req.params.id, 10));
  if (!account) {
    req.flash('error', 'Account not found.');
    return res.redirect('/accounts');
  }
  res.render('accounts/form', { title: 'Edit Account', account, flash: req.flash() });
});

router.post('/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { name, host, port, tls, username, password } = req.body;

  const existing = AccountModel.findById(id);
  const effectivePassword = password || (existing ? existing.password : '');

  try {
    AccountModel.update(id, {
      name: name.trim(),
      host: host.trim(),
      port: parseInt(port, 10) || 993,
      tls: tls === 'on',
      username: username.trim(),
      password: effectivePassword,
    });
    req.flash('success', 'Account updated.');
    res.redirect('/accounts');
  } catch (err) {
    req.flash('error', `Failed: ${err.message}`);
    res.redirect(`/accounts/${id}/edit`);
  }
});

router.post('/:id/delete', (req, res) => {
  AccountModel.delete(parseInt(req.params.id, 10));
  req.flash('success', 'Account deleted.');
  res.redirect('/accounts');
});

router.post('/:id/toggle', (req, res) => {
  AccountModel.toggleEnabled(parseInt(req.params.id, 10));
  res.redirect('/accounts');
});

router.post('/:id/test', async (req, res) => {
  const account = AccountModel.findById(parseInt(req.params.id, 10));
  if (!account) {
    req.flash('error', 'Account not found.');
    return res.redirect('/accounts');
  }

  const result = await backupEngine.testConnection(account);
  if (result.success) {
    req.flash('success', `Connection successful! Found ${result.folders} folders.`);
  } else {
    req.flash('error', `Connection failed: ${result.error}`);
  }
  res.redirect('/accounts');
});

module.exports = router;
