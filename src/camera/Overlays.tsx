import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { type previewLayers, segmentStamp, STAMP_SIZE } from '../digicam/look';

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

/**
 * Seven-segment date in the bottom-right corner, in the camera's stamp colour.
 * Same shapes, size and position as the saved photo (src/digicam/Developed.tsx).
 */
export function DateStamp({ width, height, text, fill, glow }: { width: number; height: number; text: string; fill: string; glow: string }) {
  const short = Math.min(width, height);
  const h = short * STAMP_SIZE.height;
  const seg = segmentStamp(text, h);
  const pad = h * 0.5; // room for the glow
  return (
    <Svg
      pointerEvents="none"
      width={seg.width + pad * 2}
      height={h + pad * 2}
      style={{ position: 'absolute', right: short * STAMP_SIZE.right - pad, bottom: short * STAMP_SIZE.bottom - pad }}
    >
      <G transform={`translate(${pad} ${pad})`}>
        <Path d={seg.d} fill={glow} stroke={glow} strokeWidth={h * 0.18} strokeLinejoin="round" opacity={0.55} />
        <Path d={seg.d} fill={fill} />
      </G>
    </Svg>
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
