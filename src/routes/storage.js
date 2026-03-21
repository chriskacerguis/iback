const express = require('express');
const router = express.Router();
const StorageModel = require('../models/storage');
const { createStorageProvider } = require('../services/storage');

router.get('/', (req, res) => {
  const storages = StorageModel.findAll();
  res.render('storage/index', { title: 'Storage Locations', storages, flash: req.flash() });
});

router.get('/new', (req, res) => {
  res.render('storage/form', { title: 'Add Storage Location', storage: null, flash: req.flash() });
});

router.post('/', (req, res) => {
  const { name, type } = req.body;

  if (!name || !type) {
    req.flash('error', 'Name and type are required.');
    return res.redirect('/storage/new');
  }

  let cfg = {};
  if (type === 'local') {
    cfg = { path: req.body.local_path };
    if (!cfg.path) {
      req.flash('error', 'Local path is required.');
      return res.redirect('/storage/new');
    }
  } else if (type === 's3') {
    cfg = {
      bucket: req.body.s3_bucket,
      region: req.body.s3_region || 'us-east-1',
      prefix: req.body.s3_prefix || '',
      accessKeyId: req.body.s3_access_key,
      secretAccessKey: req.body.s3_secret_key,
      endpoint: req.body.s3_endpoint || '',
      forcePathStyle: req.body.s3_force_path_style === 'on',
    };
    if (!cfg.bucket) {
      req.flash('error', 'S3 bucket is required.');
      return res.redirect('/storage/new');
    }
  }

  try {
    StorageModel.create({ name: name.trim(), type, config: cfg });
    req.flash('success', 'Storage location added.');
    res.redirect('/storage');
  } catch (err) {
    req.flash('error', `Failed: ${err.message}`);
    res.redirect('/storage/new');
  }
});

router.get('/:id/edit', (req, res) => {
  const storage = StorageModel.findById(parseInt(req.params.id, 10));
  if (!storage) {
    req.flash('error', 'Storage not found.');
    return res.redirect('/storage');
  }
  res.render('storage/form', { title: 'Edit Storage', storage, flash: req.flash() });
});

router.post('/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { name, type } = req.body;

  let cfg = {};
  if (type === 'local') {
    cfg = { path: req.body.local_path };
  } else if (type === 's3') {
    cfg = {
      bucket: req.body.s3_bucket,
      region: req.body.s3_region || 'us-east-1',
      prefix: req.body.s3_prefix || '',
      accessKeyId: req.body.s3_access_key,
      secretAccessKey: req.body.s3_secret_key,
      endpoint: req.body.s3_endpoint || '',
      forcePathStyle: req.body.s3_force_path_style === 'on',
    };
  }

  try {
    StorageModel.update(id, { name: name.trim(), type, config: cfg });
    req.flash('success', 'Storage updated.');
    res.redirect('/storage');
  } catch (err) {
    req.flash('error', `Failed: ${err.message}`);
    res.redirect(`/storage/${id}/edit`);
  }
});

router.post('/:id/delete', (req, res) => {
  StorageModel.delete(parseInt(req.params.id, 10));
  req.flash('success', 'Storage deleted.');
  res.redirect('/storage');
});

router.post('/:id/toggle', (req, res) => {
  StorageModel.toggleEnabled(parseInt(req.params.id, 10));
  res.redirect('/storage');
});

router.post('/:id/test', async (req, res) => {
  const storage = StorageModel.findById(parseInt(req.params.id, 10));
  if (!storage) {
    req.flash('error', 'Storage not found.');
    return res.redirect('/storage');
  }

  try {
    const provider = createStorageProvider(storage.type, storage.config);
    await provider.test();
    req.flash('success', 'Storage connection successful!');
  } catch (err) {
    req.flash('error', `Storage test failed: ${err.message}`);
  }
  res.redirect('/storage');
});

module.exports = router;
