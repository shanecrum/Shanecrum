// Shows a project type's picture if it has one, otherwise its icon.

import React from 'react';
import { Image, Text } from 'react-native';
import { PROJECT_IMAGES } from '../data/projectImages';

export default function ProjectPicture({ templateId, icon, size }: { templateId: string; icon: string; size: number }) {
  const picture = PROJECT_IMAGES[templateId];
  if (picture) {
    return (
      <Image
        source={picture}
        style={{ width: size, height: size, borderRadius: size * 0.18 }}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
    );
  }
  return <Text style={{ fontSize: size * 0.7 }}>{icon}</Text>;
}
