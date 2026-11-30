import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { Text } from '../components/Text';
import { Sparkle } from '../components/TopCard';
import { colors } from '../theme';

const BODY = colors.studio;
const POCKET = '#E7E0D3';
const FLAP = '#D2C6B1';
const EDGE = '#C9BCA5';

/** Envelope height for a given width. */
const heightOf = (w: number) => Math.round(w * 0.62);

function Body({ w, h }: { w: number; h: number }) {
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      <Rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={4} fill={BODY} stroke={EDGE} />
    </Svg>
  );
}

/** The front pocket: covers the lower part, so the letter looks tucked in. */
function Pocket({ w, h }: { w: number; h: number }) {
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Path d={`M0.5 ${h * 0.32} L${w / 2} ${h * 0.7} L${w - 0.5} ${h * 0.32} L${w - 0.5} ${h - 4} Q${w - 0.5} ${h - 0.5} ${w - 4} ${h - 0.5} L4 ${h - 0.5} Q0.5 ${h - 0.5} 0.5 ${h - 4} Z`} fill={POCKET} stroke={EDGE} strokeWidth={1} />
    </Svg>
  );
}

function Flap({ w, h }: { w: number; h: number }) {
  return (
    <Svg width={w} height={h * 0.6}>
      <Path d={`M0.5 0.5 L${w / 2} ${h * 0.58} L${w - 0.5} 0.5 Z`} fill={FLAP} stroke={EDGE} strokeWidth={1} strokeLinejoin="round" />
    </Svg>
  );
}

function Seal({ size }: { size: number }) {
  return (
    <View style={[styles.seal, { width: size, height: size, borderRadius: size / 2 }]}>
      <Sparkle size={size * 0.5} color={colors.card} />
    </View>
  );
}

/** A closed, sealed envelope (the "Sealed for today" icon). */
export function Envelope({ width }: { width: number }) {
  const h = heightOf(width);
  const seal = width * 0.26;
  return (
    <View style={{ width, height: h }}>
      <Body w={width} h={h} />
      <Pocket w={width} h={h} />
      <View style={StyleSheet.absoluteFill}>
        <Flap w={width} h={h} />
      </View>
      <View style={[styles.sealAt, { left: (width - seal) / 2, top: h * 0.58 - seal / 2 }]}>
        <Seal size={seal} />
      </View>
    </View>
  );
}

/**
 * The note being sealed: the letter slides into the envelope, the flap folds
 * shut, and the wax seal stamps on. Calls onDone when it has finished.
 */
export function SealingEnvelope({ note, width = 130, onDone }: { note: string; width?: number; onDone: () => void }) {
  const h = heightOf(width);
  const lift = h * 0.95; // how far above the envelope the letter starts
  const letterY = useSharedValue(-lift);
  const flap = useSharedValue(180); // degrees: 180 = open (pointing up), 0 = closed
  const seal = useSharedValue(0);

  useEffect(() => {
    letterY.set(withTiming(h * 0.1, { duration: 520, easing: Easing.inOut(Easing.cubic) }));
    flap.set(withDelay(560, withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) })));
    seal.set(withDelay(1000, withSequence(withSpring(1.25, { damping: 7 }), withSpring(1))));
    const tap = setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 1050);
    const done = setTimeout(onDone, 1650);
    return () => {
      clearTimeout(tap);
      clearTimeout(done);
    };
    // Runs once per seal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const letterStyle = useAnimatedStyle(() => ({ transform: [{ translateY: letterY.value }] }));
  // The open flap sits behind the letter; once it folds past upright it's in front.
  const backFlapStyle = useAnimatedStyle(() => ({
    opacity: flap.value > 90 ? 1 : 0,
    transform: [{ perspective: 500 }, { rotateX: `${flap.value}deg` }],
  }));
  const frontFlapStyle = useAnimatedStyle(() => ({
    opacity: flap.value > 90 ? 0 : 1,
    transform: [{ perspective: 500 }, { rotateX: `${flap.value}deg` }],
  }));
  const sealStyle = useAnimatedStyle(() => ({ transform: [{ scale: seal.value }], opacity: seal.value > 0.05 ? 1 : 0 }));
  const sealSize = width * 0.24;

  return (
    <View style={[styles.stage, { paddingTop: lift }]} accessibilityLabel="Sealing today's note">
      <View style={{ width, height: h }}>
        <Body w={width} h={h} />
        <Animated.View style={[StyleSheet.absoluteFill, styles.flapOrigin, backFlapStyle]}>
          <Flap w={width} h={h} />
        </Animated.View>
        <Animated.View style={[styles.letter, { width: width * 0.84, height: h * 0.82, left: width * 0.08 }, letterStyle]}>
          <Text style={styles.letterText} numberOfLines={3}>
            {note}
          </Text>
        </Animated.View>
        <Pocket w={width} h={h} />
        <Animated.View style={[StyleSheet.absoluteFill, styles.flapOrigin, frontFlapStyle]}>
          <Flap w={width} h={h} />
        </Animated.View>
        <Animated.View style={[styles.sealAt, { left: (width - sealSize) / 2, top: h * 0.58 - sealSize / 2 }, sealStyle]}>
          <Seal size={sealSize} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', paddingBottom: 6 },
  letter: {
    position: 'absolute',
    top: 0,
    borderRadius: 3,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 6,
  },
  letterText: { fontSize: 9, lineHeight: 12, color: colors.text },
  flapOrigin: { transformOrigin: 'top' },
  seal: {
    backgroundColor: colors.brown,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  sealAt: { position: 'absolute' },
});
