import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { Placeholder } from '@/components/placeholder';
import { useVisitService } from '@/hooks/use-visit-service';
import { visitInputSchema } from '@/schemas/visit';
import { theme } from '@/theme';
import type { VisitInput } from '@/types/visit';

import { ShopPhoto } from './shop-photo';

const fields = [
  { name: 'shopName', label: 'Shop name' },
  { name: 'outcome', label: 'Outcome' },
  { name: 'note', label: 'Note (optional)' },
] as const;

export default function LogVisitScreen() {
  const service = useVisitService();
  const [photo, setPhoto] = useState<string>();
  const [capturing, setCapturing] = useState(false);
  const saving = useRef(false);
  const { control, handleSubmit, setError, formState: { errors, isSubmitting } } =
    useForm<VisitInput>({ defaultValues: { shopName: '', outcome: '', note: '' } });

  if (!service) return <Placeholder title="Mobile only" message="Use iOS or Android to log visits." />;

  const submit = async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      await handleSubmit(async input => {
        try {
          await service.save(input, photo);
        } catch {
          setError('root', { message: 'Could not save on this device. Your entries are still here. Try again.' });
          return;
        }
        router.dismissTo('/');
      })();
    } finally {
      saving.current = false;
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled">
      <Pressable accessibilityRole="button" disabled={isSubmitting} hitSlop={10}
        onPress={() => router.dismissTo('/')}>
        <Text style={{ color: theme.colors.accent, fontWeight: '600', fontSize: 17 }}>‹  Today’s Visits</Text>
      </Pressable>
      <Text accessibilityRole="header" style={{ color: theme.colors.ink, fontSize: 30, fontWeight: '700' }}>
        Log Visit
      </Text>
      {fields.map(({ name, label }) => (
        <Controller key={name} name={name} control={control}
          rules={{ validate: value => {
            const result = visitInputSchema.shape[name].safeParse(value);
            return result.success || result.error.issues[0].message;
          } }}
          render={({ field, fieldState }) => (
            <View style={{ gap: 8 }}>
              <Text style={styles.label}>{label}</Text>
              <TextInput
                accessibilityLabel={label}
                editable={!isSubmitting}
                ref={field.ref}
                value={field.value}
                onBlur={field.onBlur}
                onChangeText={field.onChange}
                multiline={name === 'note'}
                style={[styles.input, name === 'note' && styles.note]}
              />
              {fieldState.error && <Text role="alert" style={styles.error}>{fieldState.error.message}</Text>}
            </View>
          )}
        />
      ))}
      <ShopPhoto uri={photo} onChange={setPhoto} onBusy={setCapturing} disabled={capturing || isSubmitting} />
      {errors.root && <Text role="alert" style={styles.error}>{errors.root.message}</Text>}
      <ActionButton disabled={isSubmitting || capturing} label={isSubmitting ? 'Saving…' : 'Save visit'} onPress={submit} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.spacing.large, gap: 20, paddingBottom: 64 },
  label: { color: theme.colors.ink, fontWeight: '600', fontSize: 16 },
  input: {
    backgroundColor: theme.colors.surface, color: theme.colors.ink, padding: 12,
    fontSize: 17, minHeight: 50, borderRadius: 8, borderWidth: 1, borderColor: theme.colors.border,
  },
  note: { minHeight: 120, textAlignVertical: 'top' },
  error: { color: theme.colors.error },
});
