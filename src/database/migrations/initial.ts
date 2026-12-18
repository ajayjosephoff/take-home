export const initialSchema = `
  CREATE TABLE visits (
    id TEXT PRIMARY KEY NOT NULL,
    shopName TEXT NOT NULL,
    outcome TEXT NOT NULL,
    note TEXT NOT NULL,
    createdAt INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL,
    syncStatus TEXT NOT NULL DEFAULT 'pending'
      CHECK (syncStatus IN ('pending', 'syncing', 'synced', 'failed')),
    retryCount INTEGER NOT NULL DEFAULT 0 CHECK (retryCount >= 0),
    lastSyncAttemptAt INTEGER,
    nextRetryAt INTEGER,
    syncedAt INTEGER,
    lastSyncError TEXT
  );

  CREATE INDEX visits_created ON visits(createdAt, id);
  CREATE INDEX visits_due ON visits(COALESCE(nextRetryAt, createdAt), id)
    WHERE syncStatus = 'pending';
`;
