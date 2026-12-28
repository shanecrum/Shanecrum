// Shows a material's picture (illustration or product photo) if it has one, otherwise its icon.

import React from 'react';
import { Image, Text } from 'react-native';
import { MATERIAL_IMAGES } from '../data/materialImages';

export default function MaterialPicture({
  materialKey,
  icon,
  size,
  faded,
}: {
  materialKey: string;
  icon: string;
  size: number;
  faded?: boolean;
}) {
  const photo = MATERIAL_IMAGES[materialKey];
  if (photo) {
    return (
      <Image
        source={photo}
        style={{ width: size * 1.3, height: size * 1.3, borderRadius: 8, opacity: faded ? 0.4 : 1 }}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
    );
  }
  return <Text style={{ fontSize: size, opacity: faded ? 0.4 : 1 }}>{icon}</Text>;
}
