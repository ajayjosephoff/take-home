import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { Placeholder } from '@/components/placeholder';
import { useTodaysVisits } from '@/hooks/use-todays-visits';
import { savedPhotoUri } from '@/services/photo-storage';
import { theme } from '@/theme';

const labels = { pending: 'Pending', synced: 'Synced', syncing: 'Syncing…', failed: 'Failed' };

export default function TodaysVisitsScreen() {
  const { available, visits, loading, error, retryFailed } = useTodaysVisits();
  if (!available) return <Placeholder title="Mobile only" message="Use iOS or Android to view visits." />;

  return (
    <View style={styles.container}>
      <View style={{ flex: 1 }}>
        <FlatList
          data={loading || error ? [] : visits}
          contentContainerStyle={{ flexGrow: 1, gap: 12, paddingVertical: 16 }}
          ListHeaderComponent={
            <View style={{ gap: 6, paddingBottom: 10 }}>
              <Text style={styles.date}>
                {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
              </Text>
              <Text accessibilityRole="header" style={styles.heading}>Today’s Visits</Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              {loading ? <ActivityIndicator color={theme.colors.accent} /> : error ? (
                <Text role="alert" style={styles.error}>Could not load today’s visits.</Text>
              ) : (
                <>
                  <Text style={styles.title}>No visits yet</Text>
                  <Text style={styles.hint}>Log your first shop visit below. You can save it even when offline.</Text>
                </>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.date}>
                  {new Date(item.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                </Text>
                <Text style={[styles.badge, item.syncStatus === 'failed' && styles.error]}>
                  {labels[item.syncStatus]}
                </Text>
              </View>
              <Text style={styles.title}>{item.shopName}</Text>
              <Text style={styles.body}>{item.outcome}</Text>
              {!!item.note && <Text style={styles.note}>{item.note}</Text>}
              {item.photoName && (
                <Image source={{ uri: savedPhotoUri(item.photoName) }} recyclingKey={item.id}
                  accessibilityLabel={`Shop front of ${item.shopName}`}
                  style={{ width: '100%', height: 170, borderRadius: 10 }} contentFit="cover" />
              )}
              {item.syncStatus === 'failed' && (
                <Pressable accessibilityRole="button" style={{ paddingVertical: 12 }}
                  onPress={() => retryFailed?.(item.id).catch(() => Alert.alert('Could not retry sync'))}>
                  <Text style={styles.date}>Retry sync</Text>
                </Pressable>
              )}
            </View>
          )}
        />
      </View>
      <ActionButton label="+  Log Visit" onPress={() => router.push('/log-visit')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20, paddingBottom: 12, gap: 8 },
  heading: { color: theme.colors.ink, fontWeight: '700', fontSize: 32, letterSpacing: -0.8 },
  date: { color: theme.colors.accent, fontWeight: '600', fontSize: 15 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingBottom: 56 },
  hint: { textAlign: 'center', maxWidth: 270, fontSize: 16, lineHeight: 23, color: '#52665D' },
  card: { backgroundColor: theme.colors.surface, padding: 18, gap: 7, borderRadius: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  badge: { color: theme.colors.accent, backgroundColor: '#E7F4ED', paddingHorizontal: 10,
    paddingVertical: 5, borderRadius: 14, fontWeight: '600' },
  title: { color: theme.colors.ink, fontWeight: '700', fontSize: 21 },
  body: { color: theme.colors.ink, fontSize: 16 },
  note: { color: '#52665D', fontSize: 15, lineHeight: 21 },
  error: { color: theme.colors.error, backgroundColor: '#FCECE8' },
});
