import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';

import { initializeDatabase } from '@/database/initialize';
import { createVisitRepository } from '@/database/repositories/visit-repository';
import { open } from '@/database/test-database';
import { createMockApi } from '@/services/api/visit-api';
import { createVisitService } from '@/services/visit-service';
import { createSyncService } from './sync-service';

let db, repository, sync, time, connected, scheduled;
const row = async () => (await repository.listCreatedBetween(0, 100))[0];

beforeEach(async () => {
  db = open(':memory:');
  await initializeDatabase(db);
  repository = createVisitRepository(db);
  time = 10;
  connected = true;
  scheduled = null;
  await createVisitService(repository, () => 'a', () => 1)
    .save({ shopName: 'Store', outcome: 'Closed', note: '' });
});

afterEach(() => {
  sync?.stop();
  db.close();
});

function setup(api) {
  sync = createSyncService({
    api, repository, now: () => time, online: () => connected, changed: jest.fn(),
    schedule(delay, callback) {
      scheduled = { delay, callback };
      return () => { scheduled = null; };
    },
  });
}

test('recovers on startup, waits offline and merges concurrent triggers', async () => {
  await repository.claimNextDue(2);
  connected = false;
  const submit = jest.fn(async () => ({ ok: true }));
  setup({ submit });
  await sync.start();
  expect((await row()).syncStatus).toBe('pending');
  expect(submit).not.toHaveBeenCalled();
  connected = true;
  const flight = sync.requestSync();
  expect(sync.requestSync()).toBe(flight);
  await flight;
  expect(submit).toHaveBeenCalledTimes(1);
  expect(await row()).toMatchObject({ syncStatus: 'synced', syncedAt: 10 });
});

test('caps retries, retains the failed row and allows manual recovery', async () => {
  setup(createMockApi({ latencyMs: 0, failureFor: (_, n) => n <= 6 ? 'transient' : null }));
  await sync.start();
  for (const delay of [2000, 4000, 8000, 16000, 30000]) {
    expect(scheduled.delay).toBe(delay);
    expect((await row()).nextRetryAt).toBe(time + delay);
    time += delay;
    scheduled.callback();
    await sync.requestSync();
  }
  expect(scheduled).toBeNull();
  expect(await row()).toMatchObject({ syncStatus: 'failed', retryCount: 5 });
  await sync.retryFailed('a');
  expect(await row()).toMatchObject({ syncStatus: 'synced', retryCount: 0 });
});

test('permanent rejection needs manual retry', async () => {
  setup(createMockApi({ latencyMs: 0, failureFor: () => 'permanent' }));
  await sync.start();
  expect((await row()).syncStatus).toBe('failed');
  expect(scheduled).toBeNull();
});

test('replays the same ID after a lost acknowledgement and cancels timers on stop', async () => {
  const failureFor = jest.fn(() => null);
  const server = createMockApi({ latencyMs: 0, failureFor });
  let lost = true;
  setup({ async submit(payload) {
    const result = await server.submit(payload);
    if (lost) {
      lost = false;
      throw new Error('lost response');
    }
    return result;
  } });
  await sync.start();
  expect(scheduled.delay).toBe(2000);
  sync.stop();
  expect(scheduled).toBeNull();
  time += 2000;
  await sync.start();
  expect((await row()).syncStatus).toBe('synced');
  expect(failureFor).toHaveBeenCalledTimes(1);
});
