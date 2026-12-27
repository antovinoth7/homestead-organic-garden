import React, { useCallback, useState } from 'react';
import type { ImageStyle } from 'react-native';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { GardenIcon } from '@/components/GardenIcon';
import { getPlantImage, REFERENCE_IMAGE_CACHE_POLICY } from '@/config/referenceAssets';
import type { createStyles } from '@/styles/pastCropsStyles';
import { useTheme } from '@/theme';
import type { Plant } from '@/types/database.types';

interface Props {
  styles: ReturnType<typeof createStyles>;
  plant: Plant;
}

/** The grower's own photo, else the crop's reference photo, else an icon. */
export function CropPhoto({ styles, plant }: Readonly<Props>): React.JSX.Element {
  const theme = useTheme();
  // Which photo failed, so a new one is tried without an effect to reset this.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const ownPhoto = plant.photo_url && plant.photo_url !== failedUrl ? plant.photo_url : null;
  const reference = getPlantImage(plant.plant_variety || plant.name);

  const handleError = useCallback(() => setFailedUrl(plant.photo_url ?? null), [plant.photo_url]);

  if (!ownPhoto && !reference) {
    return (
      <View style={[styles.photo, styles.photoPlaceholder]}>
        <GardenIcon name="general.plant" size={30} color={theme.primary} />
      </View>
    );
  }
  return (
    <Image
      source={ownPhoto ? { uri: ownPhoto } : reference}
      style={styles.photo as ImageStyle}
      contentFit="cover"
      transition={150}
      onError={ownPhoto ? handleError : undefined}
      recyclingKey={ownPhoto ? plant.id : `reference:${plant.name}`}
      cachePolicy={ownPhoto ? 'memory-disk' : REFERENCE_IMAGE_CACHE_POLICY}
    />
  );
}
