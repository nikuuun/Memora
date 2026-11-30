import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '../components/Text';
import { colors, formatCount, radius, space } from '../theme';
import { classifierConfigured } from './client';
import { clearSmartKeywords, setSmartKeywords, useClassifier } from './runner';

/**
 * In Clean, above the keyword chips:
 * - not asked yet: explains what leaves the phone and asks to turn it on
 * - running: progress
 * - paused by an error: says so
 * - on and idle: one quiet line with a way to turn it off
 * Shows nothing when there's no classifier configured or it's off.
 */
export function SmartKeywordsCard() {
  const { enabled, running, remaining, error } = useClassifier();
  if (!classifierConfigured || enabled === undefined) return null;

  if (enabled === null) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Smart keywords</Text>
        <Text style={styles.body}>
          Find food, receipts, memes, blurry shots and more. Small previews of your photos are sent to the Memora
          server to be tagged. They aren’t stored or seen by anyone.
        </Text>
        <View style={styles.row}>
          <Pressable style={styles.primary} onPress={() => setSmartKeywords(true)}>
            <Text style={styles.primaryText}>Turn on</Text>
          </Pressable>
          {/* Not saved: asks again next launch. */}
          <Pressable style={styles.secondary} onPress={() => useClassifier.setState({ enabled: false })}>
            <Text style={styles.secondaryText}>Not now</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (!enabled) return null;

  const status = error
    ? error
    : running && remaining > 0
      ? `Finding smart keywords… ${formatCount(remaining)} photos to go`
      : 'Smart keywords are on';

  return (
    <View style={styles.statusRow}>
      <Text style={styles.status} numberOfLines={2}>
        {status}
      </Text>
      {/* Turning off also removes every AI tag from this phone, so ask first. Profile can turn it back on. */}
      <Pressable
        style={styles.secondary}
        onPress={() =>
          Alert.alert('Turn off smart keywords?', 'This removes the keywords it found. You can turn it back on in Profile.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Turn off', style: 'destructive', onPress: () => void clearSmartKeywords() },
          ])
        }
        hitSlop={4}
      >
        <Text style={styles.secondaryText}>Turn off</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: space.lg,
    marginTop: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    gap: space.sm,
  },
  title: { fontSize: 15, fontWeight: '600', color: colors.text },
  body: { fontSize: 13, lineHeight: 19, color: colors.muted },
  row: { flexDirection: 'row', gap: space.sm },
  statusRow: {
    marginHorizontal: space.lg,
    marginTop: space.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  status: { flex: 1, fontSize: 13, color: colors.muted },
  primary: {
    minHeight: 44,
    paddingHorizontal: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.text,
    justifyContent: 'center',
  },
  primaryText: { color: colors.bg, fontSize: 14, fontWeight: '600' },
  secondary: { minHeight: 44, paddingHorizontal: space.md, justifyContent: 'center' },
  secondaryText: { color: colors.text, fontSize: 14 },
});
