import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

import { colors, radius } from '../theme';

/**
 * A photo in Memora's standard 3:4 frame, cropped to fill. Every thumbnail of
 * a shot uses this, so shots look the same whatever frame they were taken in
 * (4:3, 1:1, 16:9).
 */
export function ShotThumb({ uri, height }: { uri: string; height: number }) {
  return (
    <Image
      source={{ uri }}
      style={[styles.img, { height, width: Math.round(height * 0.75) }]}
      contentFit="cover"
      recyclingKey={uri}
      transition={120}
    />
  );
}

const styles = StyleSheet.create({
  img: { borderRadius: radius.md, backgroundColor: colors.surface },
});
