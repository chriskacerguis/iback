const express = require('express');
const router = express.Router();
const AlertModel = require('../models/alert');
const alertService = require('../services/alert');

router.get('/', (req, res) => {
  const settings = AlertModel.get();
  res.render('alerts/index', { title: 'Alert Settings', settings, flash: req.flash() });
});

router.post('/', (req, res) => {
  const { smtp_host, smtp_port, smtp_secure, smtp_user, smtp_pass, from_address, to_address, enabled } = req.body;

  const existing = AlertModel.get();
  const effectivePass = smtp_pass || (existing ? existing.smtp_pass : '');

  if (!smtp_host || !smtp_user || !effectivePass || !from_address || !to_address) {
    req.flash('error', 'All fields are required.');
    return res.redirect('/alerts');
  }

  try {
    AlertModel.upsert({
      smtp_host: smtp_host.trim(),
      smtp_port: parseInt(smtp_port, 10) || 587,
      smtp_secure: smtp_secure === 'on',
      smtp_user: smtp_user.trim(),
      smtp_pass: effectivePass,
      from_address: from_address.trim(),
      to_address: to_address.trim(),
      enabled: enabled === 'on',
    });
    req.flash('success', 'Alert settings saved.');
    res.redirect('/alerts');
  } catch (err) {
    req.flash('error', `Failed: ${err.message}`);
    res.redirect('/alerts');
  }
});

router.post('/test', async (req, res) => {
  try {
    await alertService.testConnection();
    req.flash('success', 'Test email sent successfully!');
  } catch (err) {
    req.flash('error', `Test failed: ${err.message}`);
  }
  res.redirect('/alerts');
});

module.exports = router;
