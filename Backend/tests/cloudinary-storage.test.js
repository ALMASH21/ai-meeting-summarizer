/**
 * Cloudinary storage adapter tests use a mocked SDK and stay offline.
 */
process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
process.env.CLOUDINARY_API_KEY = 'test-api-key';
process.env.CLOUDINARY_API_SECRET = 'test-api-secret';

jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      upload_stream: jest.fn(),
      destroy: jest.fn(),
    },
    api: {
      resource: jest.fn(),
    },
    utils: {
      private_download_url: jest.fn(),
    },
  },
}));

const { Writable } = require('node:stream');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorageDriver } = require('../src/services/storage/cloudinaryDriver');

describe('Cloudinary storage driver', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('saves private audio and reads it through a short-lived signed URL', async () => {
    cloudinary.uploader.upload_stream.mockImplementation((options, callback) => {
      const chunks = [];
      return new Writable({
        write(chunk, _encoding, done) {
          chunks.push(Buffer.from(chunk));
          done();
        },
        final(done) {
          callback(null, {
            public_id: options.public_id,
            bytes: Buffer.concat(chunks).length,
          });
          done();
        },
      });
    });
    cloudinary.utils.private_download_url.mockReturnValue('https://signed.example/audio');
    const fetch = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      arrayBuffer: async () => Buffer.from('audio bytes'),
    });
    const storage = new CloudinaryStorageDriver();
    const audio = Buffer.from('audio bytes');

    const saved = await storage.save(audio, 'audio/meeting-1.webm');
    const downloaded = await storage.read('audio/meeting-1.webm');

    expect(saved).toMatchObject({
      key: 'audio/meeting-1.webm',
      location: 'cloudinary://meetly/audio/meeting-1.webm',
      bytes: audio.length,
    });
    expect(cloudinary.uploader.upload_stream).toHaveBeenCalledWith(
      expect.objectContaining({
        resource_type: 'video',
        type: 'authenticated',
        public_id: 'meetly/audio/meeting-1',
        format: 'webm',
      }),
      expect.any(Function),
    );
    expect(cloudinary.utils.private_download_url).toHaveBeenCalledWith(
      'meetly/audio/meeting-1',
      'webm',
      expect.objectContaining({ resource_type: 'video', type: 'authenticated' }),
    );
    expect(fetch).toHaveBeenCalledWith('https://signed.example/audio');
    expect(downloaded).toEqual(audio);

    fetch.mockRestore();
  });

  test('removes assets, reports existence, and rejects unsafe keys', async () => {
    cloudinary.uploader.destroy.mockResolvedValue({ result: 'ok' });
    cloudinary.api.resource.mockResolvedValue({ public_id: 'meetly/audio/meeting-1' });
    const storage = new CloudinaryStorageDriver();

    await storage.remove('audio/meeting-1.webm');
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
      'meetly/audio/meeting-1',
      expect.objectContaining({ resource_type: 'video', type: 'authenticated' }),
    );
    await expect(storage.exists('audio/meeting-1.webm')).resolves.toBe(true);
    await expect(storage.save(Buffer.from('audio'), '../meeting-1.webm')).rejects.toThrow(
      'Invalid storage key',
    );
  });
});
