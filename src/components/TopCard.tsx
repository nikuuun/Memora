import type { ReactNode } from 'react';
import { Pressable, type PressableProps, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, fonts, radius, space } from '../theme';
import { Text } from './Text';

/** Four-point sparkle, the Memora star. */
export function Sparkle({ size = 11, color = colors.brown }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 0 14.6 9.4 24 12 14.6 14.6 12 24 9.4 14.6 0 12 9.4 9.4Z" fill={color} />
    </Svg>
  );
}

/**
 * The one card at the top of each tab, the same element everywhere:
 * a small label with a star, one big serif line (the `em` part in brown
 * italics), then the tab's one action as children.
 */
export function TopCard({
  label,
  title,
  em,
  after,
  aside,
  children,
  style,
}: {
  label: string;
  title: string;
  em?: string;
  /** Text after the italic part, e.g. "?" */
  after?: string;
  /** Short text on the right of the label row, e.g. today's date. */
  aside?: string;
  children?: ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.card, style]}>
      <View style={styles.labelRow}>
        <View style={styles.label}>
          <Sparkle />
          <Text style={styles.labelText}>{label.toUpperCase()}</Text>
        </View>
        {aside ? <Text style={styles.labelText}>{aside.toUpperCase()}</Text> : null}
      </View>
      <Text style={styles.big}>
        {title}
        {em ? <Text style={styles.em}>{em}</Text> : null}
        {after ?? ''}
      </Text>
      {children ? <View style={styles.action}>{children}</View> : null}
    </View>
  );
}

/** The dark button inside a TopCard. */
export function CardButton({ label, icon, ...props }: PressableProps & { label: string; icon?: ReactNode }) {
  return (
    <Pressable {...props} style={({ pressed }) => [styles.button, pressed && { opacity: 0.8 }]}>
      {icon}
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    backgroundColor: colors.studio,
    paddingTop: 18,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: {
    alignSelf: 'flex-start',
    height: 24,
    paddingHorizontal: space.sm,
    borderRadius: 6,
    backgroundColor: colors.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  labelText: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 2, color: colors.eyebrow },
  big: { fontFamily: fonts.serif, fontSize: 25, lineHeight: 31, letterSpacing: -0.3, color: colors.text, marginTop: 12 },
  em: { fontFamily: fonts.serifItalic, color: colors.brown },
  action: { marginTop: 16 },
  button: {
    alignSelf: 'flex-start',
    minHeight: 46,
    paddingHorizontal: 18,
    borderRadius: radius.md,
    backgroundColor: colors.text,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: { fontFamily: fonts.bold, fontSize: 14, color: colors.card },
});
