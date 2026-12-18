import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { theme } from '@/theme';

type Props = { title: string; message: string; children?: ReactNode };

export function Placeholder({ title, message, children }: Props) {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.spacing.large, gap: theme.spacing.small },
  title: { color: theme.colors.ink, fontSize: theme.typography.heading, fontWeight: '600' },
  message: { color: theme.colors.ink, fontSize: theme.typography.body },
});
