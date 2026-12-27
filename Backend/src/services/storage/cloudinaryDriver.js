/**
 * Cloudinary storage driver for private audio recordings.
 *
 * Audio is uploaded as an authenticated video resource so recordings are not
 * publicly accessible. Reads use short-lived signed download URLs.
 */
const { Readable } = require('node:stream');
const path = require('node:path');
const config = require('../../config/env');

function safeKey(key) {
  const value = String(key || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!value || value.split('/').some((part) => part === '..' || part === '')) {
    throw new Error(`Invalid storage key: ${key}`);
  }
  return value;
}

function assetDetails(key) {
  const value = safeKey(key);
  const extension = path.posix.extname(value).slice(1);
  const keyWithoutExtension = extension ? value.slice(0, -(extension.length + 1)) : value;
  return {
    publicId: `meetly/${keyWithoutExtension}`,
    format: extension || 'bin',
  };
}

class CloudinaryStorageDriver {
  constructor() {
    const { cloudName, apiKey, apiSecret } = config.storage.cloudinary;
    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error('Cloudinary storage requires CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET');
    }

    // Lazy require keeps Cloudinary out of the local/S3 code path.
    // eslint-disable-next-line global-require
    this.cloudinary = require('cloudinary').v2;
    this.cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
    this.name = 'cloudinary';
  }

  async save(buffer, key) {
    if (!Buffer.isBuffer(buffer)) throw new Error('Storage.save expects a Buffer');
    const safe = safeKey(key);
    const { publicId, format } = assetDetails(safe);
    const result = await new Promise((resolve, reject) => {
      const upload = this.cloudinary.uploader.upload_stream(
        {
          resource_type: 'video',
          type: 'authenticated',
          public_id: publicId,
          format,
          overwrite: false,
          unique_filename: false,
        },
        (error, response) => {
          if (error) reject(error);
          else resolve(response);
        },
      );
      upload.on('error', reject);
      Readable.from([buffer]).pipe(upload);
    });

    if (!result || result.public_id !== publicId) {
      throw new Error('Cloudinary returned an invalid upload response');
    }
    return {
      key: safe,
      location: this.location(safe),
      bytes: result.bytes || buffer.length,
    };
  }

  async read(key) {
    const safe = safeKey(key);
    const { publicId, format } = assetDetails(safe);
    const url = this.cloudinary.utils.private_download_url(publicId, format, {
      resource_type: 'video',
      type: 'authenticated',
      expires_at: Math.floor(Date.now() / 1000) + 60,
    });
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Cloudinary audio download failed with status ${response.status}`);
    }
    return Buffer.from(await response.arrayBuffer());
  }

  async remove(key) {
    const { publicId } = assetDetails(key);
    const result = await this.cloudinary.uploader.destroy(publicId, {
      resource_type: 'video',
      type: 'authenticated',
      invalidate: true,
    });
    if (result.result !== 'ok' && result.result !== 'not found') {
      throw new Error(`Cloudinary audio deletion failed: ${result.result || 'unknown result'}`);
    }
  }

  async exists(key) {
    const { publicId } = assetDetails(key);
    try {
      await this.cloudinary.api.resource(publicId, {
        resource_type: 'video',
        type: 'authenticated',
      });
      return true;
    } catch (error) {
      if (error.http_code === 404) return false;
      throw error;
    }
  }

  location(key) {
    const { publicId, format } = assetDetails(key);
    return `cloudinary://${publicId}.${format}`;
  }
}

module.exports = { CloudinaryStorageDriver, safeKey, assetDetails };
