import { Ionicons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackTitle, TabHeader } from '../src/components/TabHeader';
import { Text } from '../src/components/Text';
import { cameraById } from '../src/digicam/look';
import { listLiked } from '../src/digicam/shots';
import { useDbQuery } from '../src/library/useDbQuery';
import { colors, radius, space } from '../src/theme';

const COLUMNS = 3;
const GAP = 4;

/** Memora shots you hearted, in the standard 3:4 frame. Tap one to open it. */
export default function LikedScreen() {
  const { width } = useWindowDimensions();
  const shots = useDbQuery(listLiked, []);
  const tileW = (width - space.lg * 2 - GAP * (COLUMNS - 1)) / COLUMNS;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TabHeader title={<BackTitle title="liked" />} />
      {shots && !shots.length ? (
        <View style={styles.empty}>
          <Ionicons name="heart-outline" size={30} color={colors.brown} />
          <Text style={styles.emptyTitle}>Nothing liked yet</Text>
          <Text style={styles.emptyBody}>Open a photo in your Roll and tap ♥ to keep it here.</Text>
          <Pressable style={styles.btn} onPress={() => router.push('/roll')}>
            <Text style={styles.btnText}>Open your Roll</Text>
          </Pressable>
        </View>
      ) : (
        <FlashList
          data={shots ?? []}
          numColumns={COLUMNS}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ paddingHorizontal: space.lg - GAP / 2, paddingBottom: space.xl }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push({ pathname: '/shot/[id]', params: { id: item.id } })}
              accessibilityLabel={`${cameraById(item.develop.camera).name} photo`}
              style={{ padding: GAP / 2 }}
            >
              <Image
                source={{ uri: item.developedUri }}
                style={{ width: tileW, height: (tileW * 4) / 3, borderRadius: radius.md, backgroundColor: colors.surface }}
                contentFit="cover"
                recyclingKey={item.developedUri}
              />
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: 8 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: colors.text, marginTop: 6 },
  emptyBody: { fontSize: 14, lineHeight: 21, color: colors.muted, textAlign: 'center', maxWidth: 300 },
  btn: { marginTop: 10, height: 46, paddingHorizontal: 22, borderRadius: radius.md, backgroundColor: colors.text, justifyContent: 'center' },
  btnText: { color: colors.card, fontSize: 15, fontWeight: '600' },
});
