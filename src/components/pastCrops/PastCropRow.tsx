import React, { useCallback } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CropPhoto } from '@/components/pastCrops/CropPhoto';
import { createStyles } from '@/styles/pastCropsStyles';
import { useTheme } from '@/theme';
import { cacheStylesByTheme } from '@/theme/styleCache';
import type { Plant } from '@/types/database.types';
import { cropPlaceLabel, cropSpanLabel, cropVarietyLabel } from '@/utils/pastCropLabels';
import { FINISH_REASON_LABELS } from '@/utils/plantLabels';

interface Props {
  plant: Plant;
  /** What it gave in all, e.g. "4.2 kg"; undefined when nothing was harvested. */
  harvestLabel: string | undefined;
  onPress: (plantId: string) => void;
}

const getRowStyles = cacheStylesByTheme(createStyles);

/** One finished crop: what it was, where, from when to when, and what it gave. */
export const PastCropRow = React.memo(function PastCropRow({
  plant,
  harvestLabel,
  onPress,
}: Readonly<Props>): React.JSX.Element {
  const theme = useTheme();
  const styles = getRowStyles(theme);
  const reason = plant.finish_reason ? FINISH_REASON_LABELS[plant.finish_reason] : 'Finished';
  const variety = cropVarietyLabel(plant);
  const place = cropPlaceLabel(plant);
  const span = cropSpanLabel(plant);

  const handlePress = useCallback(() => onPress(plant.id), [onPress, plant.id]);

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={handlePress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={[
        plant.name,
        variety,
        reason,
        place,
        span,
        harvestLabel && `Gave ${harvestLabel}`,
      ]
        .filter(Boolean)
        .join(', ')}
    >
      <View style={styles.cardMain}>
        <CropPhoto styles={styles} plant={plant} />
        <View style={styles.body}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {plant.name}
            </Text>
            <Text style={styles.reason}>{reason}</Text>
          </View>
          {variety !== '' && (
            <Text style={styles.meta} numberOfLines={1}>
              {variety}
            </Text>
          )}
          {place !== '' && (
            <Text style={styles.meta} numberOfLines={1}>
              {place}
            </Text>
          )}
          <Text style={styles.meta} numberOfLines={1}>
            {span}
          </Text>
          {!!harvestLabel && <Text style={styles.harvest}>Harvested {harvestLabel}</Text>}
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.textTertiary} />
      </View>
    </TouchableOpacity>
  );
});
