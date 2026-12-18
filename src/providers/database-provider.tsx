import { SyncProvider } from './sync-provider';
import { SQLiteProvider } from 'expo-sqlite';
import type { PropsWithChildren } from 'react';

import { DATABASE_NAME } from '@/database/config';
import { initializeDatabase } from '@/database/initialize';

export function DatabaseProvider({ children }: PropsWithChildren) {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
      <SyncProvider>{children}</SyncProvider>
    </SQLiteProvider>
  );
}
