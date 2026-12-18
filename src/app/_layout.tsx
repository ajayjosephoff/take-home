import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';

import { DatabaseProvider } from '@/providers/database-provider';
import { theme } from '@/theme';

export default function RootLayout() {
  return (
    <DatabaseProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.canvas }}>
        <Stack screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.canvas },
        }} />
      </SafeAreaView>
    </DatabaseProvider>
  );
}
