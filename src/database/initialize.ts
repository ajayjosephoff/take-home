import type { SQLiteDatabase } from 'expo-sqlite';

import { initialSchema } from './migrations/initial';

// Append migrations in order. The array position + 1 is the schema version.
const migrations = [initialSchema, 'ALTER TABLE visits ADD COLUMN photoName TEXT;'];

export async function initializeDatabase(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');

  // The root provider holds back consumers until initialization finishes.
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if (!row || row.user_version < 0 || row.user_version > migrations.length) {
      throw new Error('Unsupported Field Visit database version');
    }

    for (let index = row.user_version; index < migrations.length; index++) {
      await db.execAsync(migrations[index]);
      await db.execAsync(`PRAGMA user_version = ${index + 1}`);
    }
  });
}
