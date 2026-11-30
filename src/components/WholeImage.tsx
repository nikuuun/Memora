import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { colors, radius } from '../theme';

/**
 * An image shown whole at its own shape (never cropped): give it a `height`
 * for rows, or a `width` (with an optional `maxHeight`) for full-width use.
 * The shape is read from the image when it loads.
 */
export function WholeImage({ uri, height, width, maxHeight }: { uri: string; height?: number; width?: number; maxHeight?: number }) {
  const [ratio, setRatio] = useState<number | null>(null);
  const size = width
    ? { width, height: Math.min(ratio ? width / ratio : width, maxHeight ?? Infinity) }
    : { height: height!, width: height! * (ratio ?? 0.75) };
  return (
    <Image
      source={{ uri }}
      style={[styles.img, size]}
      contentFit="contain"
      transition={120}
      onLoad={(e) => {
        const r = e.source.width / e.source.height;
        if (r && Number.isFinite(r) && r !== ratio) setRatio(r);
      }}
    />
  );
}

const styles = StyleSheet.create({
  img: { borderRadius: radius.md, backgroundColor: colors.surface },
});
