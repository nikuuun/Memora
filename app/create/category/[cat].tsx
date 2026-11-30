import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { Text } from '../../../src/components/Text';
import { categoryById, loadSamplePhotos, samplesFor } from '../../../src/create/categories';
import { TemplateCard } from '../../../src/create/TemplateCard';
import { type Template, TEMPLATES } from '../../../src/create/templates';
import { useDbQuery } from '../../../src/library/useDbQuery';
import { colors, space } from '../../../src/theme';

const GAP = 14;

/** Every template in one aesthetic, in two columns. */
export default function CategoryScreen() {
  const { cat } = useLocalSearchParams<{ cat: string }>();
  const category = categoryById(cat);
  const samples = useDbQuery(() => loadSamplePhotos(), []) ?? [];
  const { width } = useWindowDimensions();
  const cell = (width - space.lg * 2 - GAP) / 2;

  // Two columns, each stacked independently so tall templates don't leave gaps.
  const columns: Template[][] = [[], []];
  const heights = [0, 0];
  for (const t of category?.templates ?? []) {
    const c = heights[0] <= heights[1] ? 0 : 1;
    columns[c].push(t);
    heights[c] += t.height;
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title={category?.name ?? 'Templates'} subtitle={category?.blurb} />
      {category ? (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.grid}>
            {columns.map((col, c) => (
              <View key={c} style={{ width: cell, gap: GAP }}>
                {col.map((t) => (
                  <TemplateCard key={t.id} template={t} width={cell} photos={samplesFor(samples, TEMPLATES.indexOf(t), t.slots)} />
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      ) : (
        <Text style={styles.missing}>This category doesn’t exist.</Text>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, paddingTop: space.sm },
  grid: { flexDirection: 'row', gap: GAP },
  missing: { padding: space.lg, color: colors.muted },
});
