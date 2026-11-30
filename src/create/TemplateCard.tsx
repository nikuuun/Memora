import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '../components/Text';
import { colors, radius } from '../theme';
import { type Photos, type Template, TemplateCanvas } from './templates';

/** Canvas width in template units (see templates.tsx). */
const UNITS = 300;

/**
 * A template preview with its name. Give it a `height` (rows: every card the
 * same height) or a `width` (grids). Tapping opens the editor.
 */
export function TemplateCard({ template, photos, height, width }: { template: Template; photos: Photos; height?: number; width?: number }) {
  const w = width ?? ((height ?? 180) * UNITS) / template.height;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/create/[id]', params: { id: template.id } })}
      accessibilityLabel={`${template.name} template, ${template.slots === 1 ? '1 photo' : `${template.slots} photos`}`}
      style={({ pressed }) => [{ width: w }, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.thumb} pointerEvents="none">
        <TemplateCanvas template={template} width={w} photos={photos} />
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {template.name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  thumb: { borderRadius: radius.md, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  name: { fontSize: 13, fontWeight: '600', color: colors.text, marginTop: 7 },
});
