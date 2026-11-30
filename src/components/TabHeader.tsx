import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, space, titleStyle } from '../theme';
import { Text } from './Text';

/**
 * The top of every tab: a lowercase serif title on the left and one thing on
 * the right (the liked heart, or the profile photo on Home). It owns its
 * spacing, so put it directly under the SafeAreaView, outside any ScrollView,
 * and every tab's title lands in exactly the same place.
 */
export function TabHeader({ title, right }: { title: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={styles.title}>{typeof title === 'string' ? <Text style={titleStyle}>{title}</Text> : title}</View>
      {right}
    </View>
  );
}

/** Title with a back arrow, for screens pushed from a tab (Journal, Profile). */
export function BackTitle({ title }: { title: string }) {
  return (
    <View style={styles.title}>
      <Pressable onPress={() => router.back()} accessibilityLabel="Back" hitSlop={8} style={styles.back}>
        <Ionicons name="chevron-back" size={26} color={colors.text} />
      </Pressable>
      <Text style={titleStyle}>{title}</Text>
    </View>
  );
}

/** The brown heart on Create, Clean and Shared. Opens the Roll until liking photos exists. */
export function LikedButton() {
  return (
    <Pressable onPress={() => router.push('/roll')} accessibilityLabel="Your photos" hitSlop={4} style={styles.heart}>
      <Ionicons name="heart" size={24} color={colors.brown} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    height: 52,
    marginTop: space.xs,
    marginBottom: space.sm,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  heart: { width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' },
  back: { width: 36, height: 44, justifyContent: 'center', marginLeft: -8 },
});
