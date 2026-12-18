import { initialSchema } from '../migrations/initial';
import { open } from '../test-database';
import { createVisitService } from '@/services/visit-service';
import { beforeEach, afterEach, test, expect } from "@jest/globals";
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { initializeDatabase } from '../initialize';
import { createVisitRepository } from './visit-repository';

let directory, path, db, repository;

beforeEach(async () => {
  directory = mkdtempSync(join(tmpdir(), 'visits-'));
  path = join(directory, 'test.db');
  db = open(path);
  await initializeDatabase(db);
  repository = createVisitRepository(db);
});

afterEach(() => {
  db.close();
  rmSync(directory, { recursive: true });
});

function visit(id, time) {
  return {
    id, photoName: null, shopName: "Sam's", note: '✓', outcome: 'visited',
    createdAt: time, updatedAt: time, syncStatus: 'pending', retryCount: 0,
    lastSyncAttemptAt: null, syncedAt: null, nextRetryAt: null, lastSyncError: null,
  };
}

test('preserves visits on reopen and filters the half-open day newest first', async () => {
  for (const time of [9, 10, 19, 20]) {
    await repository.insert(visit(String(time), time));
  }
  await expect(repository.insert(visit('10', 11))).rejects.toThrow();
  db.close();
  db = open(path);
  await initializeDatabase(db);
  repository = createVisitRepository(db);
  expect(await repository.listCreatedBetween(10, 20)).toEqual([visit('19', 19), visit('10', 10)]);
  expect((await repository.claimNextDue(20)).id).toBe('9');
});

test('claims once and recovers interrupted work after restart', async () => {
  await repository.insert(visit('a', 1));
  const results = await Promise.all([repository.claimNextDue(2), repository.claimNextDue(2)]);
  expect(results.filter(Boolean)).toHaveLength(1);
  db.close();
  db = open(path);
  await initializeDatabase(db);
  repository = createVisitRepository(db);
  await repository.recoverInterrupted();
  const claimed = await repository.claimNextDue(3);
  await expect(repository.finishAttempt({ ...results[0], syncStatus: 'failed' })).rejects.toThrow();
  await repository.finishAttempt({ ...claimed, syncStatus: 'synced', syncedAt: 4 });
  expect(await repository.nextDueAt()).toBeNull();
  expect(await repository.claimNextDue(5)).toBeNull();
});

test('respects delayed retries and retains failed rows for manual retry', async () => {
  await repository.insert(visit('a', 1));
  const first = await repository.claimNextDue(2);
  await repository.finishAttempt({ ...first, syncStatus: 'pending', retryCount: 1, nextRetryAt: 10 });
  expect(await repository.nextDueAt()).toBe(10);
  expect(await repository.claimNextDue(9)).toBeNull();
  const second = await repository.claimNextDue(10);
  await repository.finishAttempt({ ...second, syncStatus: 'failed', lastSyncError: 'offline' });
  expect(await repository.claimNextDue(11)).toBeNull();
  await repository.requeueFailed('a');
  expect(await repository.claimNextDue(12)).toMatchObject({ id: 'a', retryCount: 0, lastSyncError: null });
});

test('rejects a newer schema without changing it', async () => {
  await db.execAsync('PRAGMA user_version = 99');
  await expect(initializeDatabase(db)).rejects.toThrow('Unsupported');
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 99 });
});

test('offline save survives restart and only appears on its local date', async () => {
  const time = new Date(2026, 11, 18, 23, 59).getTime();
  const service = createVisitService(repository, () => 'offline-id', () => time);
  const input = { shopName: '  Corner Shop ', outcome: ' Closed ', note: '' };
  const saved = await service.save(input);
  expect(saved).toEqual({
    ...visit('offline-id', time), shopName: 'Corner Shop', outcome: 'Closed', note: '',
  });
  await expect(service.save(input)).rejects.toThrow();
  db.close();
  db = open(path);
  await initializeDatabase(db);
  repository = createVisitRepository(db);
  let now = time;
  const reopened = createVisitService(repository, () => 'new-id', () => now);
  expect(await reopened.listToday()).toEqual([saved]);
  now = new Date(2026, 11, 19).getTime();
  expect(await reopened.listToday()).toEqual([]);
  expect(await repository.nextDueAt()).toBe(time);
});

test.each(['shopName', 'outcome'])('rejects a blank %s before inserting', async key => {
  const service = createVisitService(repository, () => 'invalid');
  await expect(service.save({ shopName: 'Store', outcome: 'Open', note: '', [key]: '  ' }))
    .rejects.toThrow();
  expect(await repository.nextDueAt()).toBeNull();
});

test('upgrades an existing visit without losing its pending status', async () => {
  const legacy = open(':memory:');
  try {
    await legacy.execAsync(initialSchema);
    await legacy.execAsync(`PRAGMA user_version = 1;
      INSERT INTO visits (id, shopName, outcome, note, createdAt, updatedAt)
      VALUES ('old', 'Store', 'Closed', '', 1, 1)`);
    await initializeDatabase(legacy);
    expect(await legacy.getFirstAsync('SELECT * FROM visits')).toMatchObject({
      id: 'old', syncStatus: 'pending', photoName: null,
    });
  } finally {
    legacy.close();
  }
});

test('stores a durable photo reference across reopening instead of a cache URI', async () => {
  const photos = { persist: async (_, id) => `shop-${id}.jpg`, remove: () => {} };
  const service = createVisitService(repository, () => 'one', () => 10, photos);
  await service.save({ shopName: 'Store', outcome: 'Open', note: '' }, 'file:///cache/tmp.jpg');
  db.close();
  db = open(path);
  await initializeDatabase(db);
  const rows = await createVisitRepository(db).listCreatedBetween(0, 20);
  expect(rows[0]).toMatchObject({ photoName: 'shop-one.jpg', syncStatus: 'pending' });
});

test('rolls back the copied photo if inserting the visit fails', async () => {
  await repository.insert(visit('one', 1));
  const removed = [];
  const photos = { persist: async () => 'new.jpg', remove: name => removed.push(name) };
  const service = createVisitService(repository, () => 'one', () => 10, photos);
  await expect(service.save({ shopName: 'Store', outcome: 'Open', note: '' }, 'temp')).rejects.toThrow();
  expect(removed).toEqual(['new.jpg']);
});
