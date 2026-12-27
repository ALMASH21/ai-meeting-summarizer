/**
 * S3-compatible object storage driver (STORAGE_DRIVER=s3).
 *
 * Works with AWS S3, MinIO, Cloudflare R2 and anything else exposing the S3
 * API. The SDK is loaded lazily so the local driver never pays for it.
 *
 * Required env: S3_BUCKET (+ S3_REGION, or S3_ENDPOINT for a compatible host).
 * Credentials may come from env (S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY) or
 * from the standard AWS provider chain (IAM role, ~/.aws, etc.).
 */
const config = require('../../config/env');

function safeKey(key) {
  const value = String(key || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!value || value.split('/').some((part) => part === '..' || part === '')) {
    throw new Error(`Invalid storage key: ${key}`);
  }
  return value;
}

class S3StorageDriver {
  constructor() {
    const { bucket, region, endpoint, accessKeyId, secretAccessKey, forcePathStyle } =
      config.storage.s3;

    if (!bucket) throw new Error('S3 storage requires S3_BUCKET');

    // Lazy require keeps the AWS SDK out of the local/test dependency path.
    // eslint-disable-next-line global-require
    const { S3Client } = require('@aws-sdk/client-s3');
    this.commands = require('@aws-sdk/client-s3');
    this.name = 's3';
    this.bucket = bucket;
    this.client = new S3Client({
      region,
      ...(endpoint ? { endpoint } : {}),
      forcePathStyle: Boolean(forcePathStyle),
      ...(accessKeyId && secretAccessKey
        ? { credentials: { accessKeyId, secretAccessKey } }
        : {}),
    });
  }

  async save(buffer, key) {
    if (!Buffer.isBuffer(buffer)) throw new Error('Storage.save expects a Buffer');
    const { PutObjectCommand } = this.commands;
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: safeKey(key),
        Body: buffer,
      })
    );
    return { key: safeKey(key), location: this.location(key), bytes: buffer.length };
  }

  async read(key) {
    const { GetObjectCommand } = this.commands;
    const res = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: safeKey(key) })
    );
    // AWS SDK v3 bodies expose transformToByteArray; fall back to stream collect.
    if (typeof res.Body?.transformToByteArray === 'function') {
      return Buffer.from(await res.Body.transformToByteArray());
    }
    const chunks = [];
    for await (const chunk of res.Body) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks);
  }

  async remove(key) {
    const { DeleteObjectCommand } = this.commands;
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: safeKey(key) })
    );
  }

  async exists(key) {
    const { HeadObjectCommand } = this.commands;
    try {
      await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: safeKey(key) })
      );
      return true;
    } catch (err) {
      if (err?.$metadata?.httpStatusCode === 404 || err?.name === 'NotFound') return false;
      throw err;
    }
  }

  location(key) {
    return `s3://${this.bucket}/${safeKey(key)}`;
  }
}

module.exports = { S3StorageDriver, safeKey };
