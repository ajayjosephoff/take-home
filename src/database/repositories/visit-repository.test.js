import { beforeEach, afterEach, test, expect } from "@jest/globals";
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { initializeDatabase } from '../initialize';
import { createVisitRepository } from './visit-repository';

// Run the production SQL against a temporary file without a native simulator.
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');

function open(path) {
  const db = new DatabaseSync(path);
  return {
    close: () => db.close(),
    execAsync: async (sql) => db.exec(sql),
    runAsync: async (sql, ...args) => db.prepare(sql).run(...args),
    getFirstAsync: async (sql, ...args) => db.prepare(sql).get(...args) ?? null,
    getAllAsync: async (sql, ...args) => db.prepare(sql).all(...args),
    async withTransactionAsync(task) {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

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
    id, shopName: "Sam's", note: '✓', outcome: 'visited',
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
