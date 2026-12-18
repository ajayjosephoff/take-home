import type { SQLiteDatabase } from "expo-sqlite";

import type { Visit } from '@/types/visit';

// SQLite owns atomic writes. Only the sync service chooses transitions.
export interface VisitRepository {
  insert(visit: Visit): Promise<void>;
  listCreatedBetween(startInclusive: number, endExclusive: number): Promise<Visit[]>;
  claimNextDue(now: number): Promise<Visit | null>;
  nextDueAt(): Promise<number | null>;
  recoverInterrupted(): Promise<void>;
  requeueFailed(id: string): Promise<void>;
  finishAttempt(visit: Visit): Promise<void>;
}

export function createVisitRepository(db: SQLiteDatabase): VisitRepository {
  return {
    async insert(visit) {
      if (visit.syncStatus !== 'pending' || visit.retryCount !== 0) {
        throw new Error('New visits must start pending with no retries');
      }
      await db.runAsync(
        `INSERT INTO visits (id, shopName, outcome, note, createdAt, updatedAt, photoName)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        visit.id, visit.shopName, visit.outcome, visit.note, visit.createdAt, visit.updatedAt, visit.photoName ?? null,
      );
    },

    listCreatedBetween(start, end) {
      return db.getAllAsync<Visit>(
        `SELECT * FROM visits WHERE createdAt >= ? AND createdAt < ?
         ORDER BY createdAt DESC, id DESC`,
        start, end,
      );
    },

    // A single write prevents competing callers from claiming the same row.
    claimNextDue(now) {
      return db.getFirstAsync<Visit>(
        `UPDATE visits SET syncStatus = 'syncing', lastSyncAttemptAt = ?, nextRetryAt = NULL
         WHERE id = (
           SELECT id FROM visits
           WHERE syncStatus = 'pending' AND COALESCE(nextRetryAt, createdAt) <= ?
           ORDER BY COALESCE(nextRetryAt, createdAt), id LIMIT 1
         ) RETURNING *`,
        now, now,
      );
    },

    async nextDueAt() {
      const row = await db.getFirstAsync<{ due: number | null }>(
        `SELECT MIN(COALESCE(nextRetryAt, createdAt)) AS due
         FROM visits WHERE syncStatus = 'pending'`,
      );
      return row?.due ?? null;
    },

    async recoverInterrupted() {
      await db.runAsync(
        `UPDATE visits SET syncStatus = 'pending', nextRetryAt = NULL WHERE syncStatus = 'syncing'`,
      );
    },

    async requeueFailed(id) {
      await db.runAsync(
        `UPDATE visits SET syncStatus = 'pending', retryCount = 0,
         nextRetryAt = NULL, lastSyncError = NULL WHERE id = ? AND syncStatus = 'failed'`,
        id,
      );
    },

    async finishAttempt(visit) {
      if (visit.syncStatus === 'syncing') {
        throw new Error('An attempt requires a final or retry state');
      }
      const result = await db.runAsync(
        `UPDATE visits SET syncStatus = ?, retryCount = ?, nextRetryAt = ?,
         syncedAt = ?, lastSyncError = ?
         WHERE id = ? AND syncStatus = 'syncing' AND lastSyncAttemptAt = ?`,
        visit.syncStatus, visit.retryCount, visit.nextRetryAt, visit.syncedAt,
        visit.lastSyncError, visit.id, visit.lastSyncAttemptAt,
      );
      if (result.changes !== 1) {
        throw new Error('Visit attempt is no longer active');
      }
    },
  };
}
