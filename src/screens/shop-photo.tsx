import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Keyboard, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/theme';

type Props = {
  uri?: string;
  disabled: boolean;
  onChange: (uri?: string) => void;
  onBusy: (busy: boolean) => void;
};

export function ShopPhoto({ uri, disabled, onChange, onBusy }: Props) {
  async function capture() {
    Keyboard.dismiss();
    onBusy(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Camera access is off', 'Allow camera access in Settings or save without a photo.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Settings', onPress: () => void Linking.openSettings() },
        ]);
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'], quality: 0.7, cameraType: ImagePicker.CameraType.back,
      });
      if (!result.canceled) onChange(result.assets[0].uri);
    } catch {
      Alert.alert('Camera unavailable', 'Try again on a device with a camera or save without a photo.');
    } finally {
      onBusy(false);
    }
  }

  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>Shop front (optional)</Text>
      {uri && <Image source={{ uri }} accessibilityLabel="Shop front preview"
        style={{ width: '100%', height: 190, borderRadius: 12 }} contentFit="contain" />}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Pressable accessibilityRole="button" style={styles.action} disabled={disabled} onPress={capture}>
          <Text style={styles.text}>{uri ? 'Retake photo' : '+  Take photo'}</Text>
        </Pressable>
        {uri && (
          <Pressable accessibilityRole="button" style={styles.action} disabled={disabled}
            onPress={() => onChange(undefined)}>
            <Text style={[styles.text, { color: theme.colors.error }]}>Remove</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: theme.colors.ink, fontWeight: '600', fontSize: 16 },
  action: { flex: 1, padding: 14, borderRadius: 10, borderWidth: 1,
    borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
  text: { color: theme.colors.accent, textAlign: 'center', fontWeight: '600', fontSize: 16 },
});
