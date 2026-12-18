import { Stack } from 'expo-router';

import { DatabaseProvider } from '@/providers/database-provider';
import { theme } from '@/theme';

export default function RootLayout() {
  return (
    <DatabaseProvider>
      <Stack screenOptions={{
        headerTintColor: theme.colors.accent,
        contentStyle: { backgroundColor: theme.colors.canvas },
      }}>
        <Stack.Screen name="index" options={{ title: "Today's Visits" }} />
        <Stack.Screen name="log-visit" options={{ title: 'Log Visit' }} />
      </Stack>
    </DatabaseProvider>
  );
}
