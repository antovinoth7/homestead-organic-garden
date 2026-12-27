import React, { useCallback } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CropPhoto } from '@/components/pastCrops/CropPhoto';
import { createStyles } from '@/styles/pastCropsStyles';
import { useTheme } from '@/theme';
import { cacheStylesByTheme } from '@/theme/styleCache';
import type { Plant } from '@/types/database.types';
import { cropAgeLabel, cropPlaceLabel, cropVarietyLabel } from '@/utils/pastCropLabels';

interface Props {
  plant: Plant;
  busy: boolean;
  onPress: (plantId: string) => void;
  onFinish: (plant: Plant) => void;
  onStillGrowing: (plant: Plant) => void | Promise<void>;
}

const getRowStyles = cacheStylesByTheme(createStyles);

/** A growing crop past its season, with both answers on the row. */
export const AwaitingCropRow = React.memo(function AwaitingCropRow({
  plant,
  busy,
  onPress,
  onFinish,
  onStillGrowing,
}: Readonly<Props>): React.JSX.Element {
  const theme = useTheme();
  const styles = getRowStyles(theme);
  const variety = cropVarietyLabel(plant);
  const place = cropPlaceLabel(plant);
  const age = cropAgeLabel(plant);

  const handlePress = useCallback(() => onPress(plant.id), [onPress, plant.id]);
  const handleFinish = useCallback(() => onFinish(plant), [onFinish, plant]);
  const handleStillGrowing = useCallback(() => void onStillGrowing(plant), [onStillGrowing, plant]);

  return (
    <View style={[styles.card, styles.cardWaiting]}>
      <TouchableOpacity
        style={styles.cardMain}
        onPress={handlePress}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={[plant.name, variety, place, age].filter(Boolean).join(', ')}
      >
        <CropPhoto styles={styles} plant={plant} />
        <View style={styles.body}>
          <Text style={styles.name} numberOfLines={1}>
            {plant.name}
          </Text>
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
            {age}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.textTertiary} />
      </TouchableOpacity>
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.action, styles.actionPrimary, busy && styles.actionBusy]}
          onPress={handleFinish}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={`Finish ${plant.name}`}
        >
          <Text style={[styles.actionText, styles.actionTextPrimary]}>Finish</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.action, busy && styles.actionBusy]}
          onPress={handleStillGrowing}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={`${plant.name} is still growing`}
        >
          <Text style={styles.actionText}>Still growing</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});
