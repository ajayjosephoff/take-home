import { Link } from 'expo-router';
import { Pressable, Text } from 'react-native';

import { Placeholder } from '@/components/placeholder';
import { theme } from '@/theme';

export default function TodaysVisitsScreen() {
  return (
    <Placeholder title="No visits yet" message="Visits logged today will appear here.">
      <Link href="/log-visit" asChild>
        <Pressable accessibilityRole="button" style={{
          padding: theme.spacing.small, backgroundColor: theme.colors.accent, borderRadius: 8,
        }}>
          <Text style={{ color: theme.colors.canvas, textAlign: 'center', fontSize: theme.typography.body }}>
            Log Visit
          </Text>
        </Pressable>
      </Link>
    </Placeholder>
  );
}
