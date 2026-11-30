import { Platform, StyleSheet, View } from 'react-native';

import { Text } from '../components/Text';
import type { previewLayers } from '../digicam/look';

/** Rough live preview of a camera's look, filling the parent (which should set `isolation: 'isolate'`). */
export function LookLayers({ layers }: { layers: ReturnType<typeof previewLayers> }) {
  return (
    <>
      {layers.map((l, i) => (
        <View
          key={i}
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: l.color, opacity: l.opacity ?? 1, mixBlendMode: l.blend ?? 'normal' }]}
        />
      ))}
    </>
  );
}

const MONO = Platform.select({ ios: 'Menlo-Bold', default: 'monospace' });

/**
 * Digital date in the bottom-right corner, in the camera's stamp colour.
 * Size and position match the saved photo (src/digicam/Developed.tsx).
 */
export function DateStamp({ width, text, fill, glow }: { width: number; text: string; fill: string; glow: string }) {
  const size = Math.max(10, width * 0.05);
  return (
    <Text
      pointerEvents="none"
      style={{
        position: 'absolute',
        right: width * 0.06,
        bottom: width * 0.045,
        fontFamily: MONO,
        fontSize: size,
        color: fill,
        textShadowColor: glow,
        textShadowRadius: size * 0.35,
        textShadowOffset: { width: 0, height: 0 },
      }}
    >
      {text}
    </Text>
  );
}

/** Rule-of-thirds guides. */
export function GridLines() {
  const line = { position: 'absolute' as const, backgroundColor: 'rgba(255,255,255,0.45)' };
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[line, { left: '33.33%', top: 0, bottom: 0, width: StyleSheet.hairlineWidth }]} />
      <View style={[line, { left: '66.66%', top: 0, bottom: 0, width: StyleSheet.hairlineWidth }]} />
      <View style={[line, { top: '33.33%', left: 0, right: 0, height: StyleSheet.hairlineWidth }]} />
      <View style={[line, { top: '66.66%', left: 0, right: 0, height: StyleSheet.hairlineWidth }]} />
    </View>
  );
}
