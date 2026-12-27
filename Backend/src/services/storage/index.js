/**
 * Storage factory (env driven, lazily cached).
 *
 *   STORAGE_DRIVER=local  (default) -> storage/ on disk
 *   STORAGE_DRIVER=s3               -> S3-compatible object storage
 *   STORAGE_DRIVER=cloudinary       -> authenticated Cloudinary media
 *
 * Everything above this module deals in opaque storage keys, never provider
 * paths, so changing providers is a configuration change.
 */
const config = require('../../config/env');
const { LocalStorageDriver } = require('./localDriver');
const { S3StorageDriver } = require('./s3Driver');
const { CloudinaryStorageDriver } = require('./cloudinaryDriver');

let cached = null;

function getStorage() {
  if (cached) return cached;

  if (config.storage.driver === 's3') {
    cached = new S3StorageDriver();
  } else if (config.storage.driver === 'cloudinary') {
    cached = new CloudinaryStorageDriver();
  } else {
    cached = new LocalStorageDriver();
  }

  return cached;
}

/** Test hooks: swap or forget the cached driver. */
function resetStorage() {
  cached = null;
}

function setStorage(driver) {
  cached = driver;
}

module.exports = { getStorage, resetStorage, setStorage };
