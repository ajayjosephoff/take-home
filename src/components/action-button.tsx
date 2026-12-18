import { Pressable, Text } from 'react-native';

import { theme } from '@/theme';

type Props = { label: string; onPress: () => void; disabled?: boolean };

export function ActionButton({ label, onPress, disabled }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: theme.colors.accent,
        padding: 15,
        borderRadius: 10,
        opacity: pressed || disabled ? 0.65 : 1,
      })}>
      <Text style={{ textAlign: 'center', color: theme.colors.surface, fontSize: 17, fontWeight: '600' }}>
        {label}
      </Text>
    </Pressable>
  );
}
