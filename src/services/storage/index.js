const LocalStorageProvider = require('./local');
const S3StorageProvider = require('./s3');

function createStorageProvider(type, config) {
  switch (type) {
    case 'local':
      return new LocalStorageProvider(config);
    case 's3':
      return new S3StorageProvider(config);
    default:
      throw new Error(`Unknown storage type: ${type}`);
  }
}

module.exports = { createStorageProvider };
