import {
  Blur,
  drawAsImage,
  Group,
  ImageFormat,
  ImageShader,
  matchFont,
  Path,
  Rect,
  Shader,
  Skia,
  type SkImage,
  Text,
} from '@shopify/react-native-skia';
import { Platform } from 'react-native';

import {
  type Develop,
  DEVELOP_SKSL,
  developUniforms,
  FRAME_COLORS,
  layoutForLongSide,
  layout as makeLayout,
  segmentStamp,
  STAMP_COLORS,
  STAMP_SIZE,
  stampLabel,
} from './look';

const EFFECT = Skia.RuntimeEffect.Make(DEVELOP_SKSL);
if (!EFFECT) console.warn('Digicam shader failed to compile');

const SANS = Platform.select({ ios: 'Helvetica', default: 'sans-serif' });

/**
 * A developed photo as Skia drawing commands: the look, date stamp and frame.
 * Used inside a <Canvas> for the editor preview, and with drawAsImage for the
 * saved file, so both always match.
 */
export function DevelopedPhoto({
  image,
  develop,
  takenAt,
  width,
  seed,
}: {
  image: SkImage;
  develop: Develop;
  takenAt: Date;
  width: number;
  seed: number;
}) {
  const L = makeLayout(image.width(), image.height(), develop, width);
  const { photo } = L;
  const short = Math.min(photo.width, photo.height);
  // Seven-segment date, the same shapes as the live preview (src/camera/Overlays.tsx).
  const stampH = short * STAMP_SIZE.height;
  const seg = segmentStamp(stampLabel(develop.stamp.style, takenAt), stampH);
  const stampPath = Skia.Path.MakeFromSVGString(seg.d);
  const stampX = develop.stamp.pos === 'br' ? photo.x + photo.width - short * STAMP_SIZE.right - seg.width : photo.x + short * STAMP_SIZE.right;
  const stampY = photo.y + photo.height - short * STAMP_SIZE.bottom - stampH;
  const stampColor = STAMP_COLORS[develop.stamp.color];
  const filmFont = develop.frame === 'film' ? matchFont({ fontFamily: SANS, fontSize: photo.width * 0.028, fontWeight: 'bold' }) : null;

  return (
    <Group>
      {develop.frame !== 'none' ? <Rect x={0} y={0} width={L.width} height={L.height} color={FRAME_COLORS[develop.frame]} /> : null}
      <Rect x={photo.x} y={photo.y} width={photo.width} height={photo.height}>
        {EFFECT ? (
          <Shader source={EFFECT} uniforms={developUniforms(develop, photo, seed)}>
            <ImageShader image={image} fit="cover" rect={photo} />
          </Shader>
        ) : (
          <ImageShader image={image} fit="cover" rect={photo} />
        )}
      </Rect>
      {develop.stamp.on && stampPath ? (
        <Group transform={[{ translateX: stampX }, { translateY: stampY }]}>
          {/* Glow, then the digits with a slight bleed, like light burnt into film. */}
          <Path path={stampPath} color={stampColor.glow}>
            <Blur blur={stampH * 0.3} />
          </Path>
          <Path path={stampPath} color={stampColor.fill}>
            <Blur blur={stampH * 0.025} />
          </Path>
        </Group>
      ) : null}
      {filmFont ? (
        <Text
          x={photo.x}
          y={photo.y + photo.height + (L.height - photo.y - photo.height) * 0.62}
          text={`MEMORA 400   ▸ ${String(seed % 36).padStart(2, '0')}A`}
          font={filmFont}
          color="#E0892E"
        />
      ) : null}
    </Group>
  );
}

/** Longest side of saved photos, in pixels. */
export const OUTPUT_LONG_SIDE = 3024;

export async function loadSkImage(uri: string) {
  const data = await Skia.Data.fromURI(uri);
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (!image) throw new Error('Couldn’t read that photo.');
  return image;
}

/** Develops a photo at full size and returns JPEG bytes. */
export async function developToJpeg(image: SkImage, develop: Develop, takenAt: Date, seed: number) {
  const L = layoutForLongSide(image.width(), image.height(), develop, OUTPUT_LONG_SIDE);
  const out = await drawAsImage(
    <DevelopedPhoto image={image} develop={develop} takenAt={takenAt} width={L.width} seed={seed} />,
    { width: L.width, height: Math.round(L.height) },
  );
  if (!out) throw new Error('Developing the photo failed.');
  return out.encodeToBytes(ImageFormat.JPEG, 92);
}
