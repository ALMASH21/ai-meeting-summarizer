/**
 * Phase 4 test suite: background queue semantics.
 *
 * The inline driver is the reference implementation used in dev/test; these
 * tests prove the properties the BullMQ driver relies on too:
 *   - jobs run off the caller's stack
 *   - a deterministic job id makes duplicate enqueues a no-op
 *   - retries use the configured attempt count
 *   - the final failure is observable and does not crash the process
 */
const { InlineDriver } = require('../src/services/queue/inlineDriver');
const { JOB_TYPES, jobIdFor } = require('../src/services/queue/jobTypes');

describe('inline job driver', () => {
  let driver;

  afterEach(async () => {
    if (driver) await driver.close();
    driver = null;
  });

  test('runs a job asynchronously and records completion', async () => {
    driver = new InlineDriver({ concurrency: 1, attempts: 1, backoffMs: 0 });
    const seen = [];
    driver.process('demo', async (job) => {
      seen.push(job.data.value);
    });

    const added = await driver.add('demo', { value: 42 }, { jobId: 'demo-1' });
    expect(added).toMatchObject({ id: 'demo-1', queued: true, duplicate: false });

    // add() must not have run the handler inline.
    expect(seen).toEqual([]);
    await driver.whenIdle();
    expect(seen).toEqual([42]);
    expect(driver.seen.get('demo-1').status).toBe('completed');
  });

  test('a duplicate job id runs exactly once', async () => {
    driver = new InlineDriver({ concurrency: 1, attempts: 1, backoffMs: 0 });
    let runs = 0;
    driver.process('demo', async () => {
      runs += 1;
    });

    const first = await driver.add('demo', {}, { jobId: 'same-id' });
    const second = await driver.add('demo', {}, { jobId: 'same-id' });
    await driver.whenIdle();

    expect(first.queued).toBe(true);
    expect(second).toMatchObject({ queued: false, duplicate: true });
    expect(runs).toBe(1);
  });

  test('retries a failing job up to the attempt count', async () => {
    driver = new InlineDriver({ concurrency: 1, attempts: 3, backoffMs: 0 });
    let attempts = 0;
    driver.process('flaky', async () => {
      attempts += 1;
      if (attempts < 3) throw new Error('not yet');
    });

    await driver.add('flaky', {}, { jobId: 'flaky-1', attempts: 3 });
    await driver.whenIdle();

    expect(attempts).toBe(3);
    expect(driver.seen.get('flaky-1').status).toBe('completed');
  });

  test('the final failure is recorded with its error', async () => {
    driver = new InlineDriver({ concurrency: 1, attempts: 2, backoffMs: 0 });
    driver.process('always-fails', async () => {
      throw new Error('engine down');
    });

    await driver.add('always-fails', {}, { jobId: 'fail-1', attempts: 2 });
    await driver.whenIdle();

    expect(driver.seen.get('fail-1')).toMatchObject({
      status: 'failed',
      error: 'engine down',
    });
  });

  test('job ids are deterministic and safe for Redis/BullMQ keys', () => {
    const id = jobIdFor(JOB_TYPES.TRANSCRIBE, '64b000000000000000000000', 'session:with spaces');
    expect(id).toBe('transcribe-recording-64b000000000000000000000-sessionwithspaces');
    expect(id).not.toContain(':');
    expect(jobIdFor(JOB_TYPES.SUMMARIZE, 'm1', 's1')).toBe('summarize-meeting-m1-s1');
  });
});
