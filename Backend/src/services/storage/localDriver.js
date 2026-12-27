/**
 * Local-disk storage driver (STORAGE_DRIVER=local, the default).
 *
 * Keys are POSIX-style relative paths such as `audio/<meetingId>-<ts>.webm`.
 * The driver resolves them under STORAGE_LOCAL_DIR (default `storage/`) and
 * refuses anything that could escape that directory. This keeps the same
 * interface as the S3 driver, so the rest of the app never knows where bytes
 * live.
 */
const fs = require('node:fs/promises');
const path = require('node:path');
const config = require('../../config/env');

/** Backend root (src/services/storage -> ../../..). */
const BACKEND_ROOT = path.resolve(__dirname, '..', '..', '..');
const ROOT = path.resolve(BACKEND_ROOT, config.storage.localDir);

/** Reject absolute paths and `..` traversal; normalise separators. */
function safeKey(key) {
  const value = String(key || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!value || value.split('/').some((part) => part === '..' || part === '')) {
    throw new Error(`Invalid storage key: ${key}`);
  }
  return value;
}

function absolutePath(key) {
  return path.join(ROOT, safeKey(key));
}

class LocalStorageDriver {
  constructor() {
    this.name = 'local';
    this.root = ROOT;
  }

  async save(buffer, key) {
    if (!Buffer.isBuffer(buffer)) throw new Error('Storage.save expects a Buffer');
    const target = absolutePath(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, buffer);
    return {
      key: safeKey(key),
      location: path.join(config.storage.localDir, safeKey(key)),
      bytes: buffer.length,
    };
  }

  async read(key) {
    return fs.readFile(absolutePath(key));
  }

  async remove(key) {
    await fs.rm(absolutePath(key), { force: true });
  }

  async exists(key) {
    try {
      await fs.access(absolutePath(key));
      return true;
    } catch {
      return false;
    }
  }

  /** Human-readable location shown in events/logs (never a secret). */
  location(key) {
    return path.join(config.storage.localDir, safeKey(key));
  }
}

module.exports = { LocalStorageDriver, ROOT, safeKey };
