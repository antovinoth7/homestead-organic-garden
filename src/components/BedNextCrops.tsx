import React, { useCallback, useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { UseNextCropsResult } from '@/hooks/useNextCrops';
import { createStyles } from '@/styles/bedDetailStyles';
import { useTheme } from '@/theme';

interface Props {
  nextCrops: UseNextCropsResult;
  /** Opens the add form with the crop and this bed filled in. */
  onSelect: (cropName: string) => void;
}

function NextCropChip({
  name,
  onSelect,
}: Readonly<{ name: string; onSelect: Props['onSelect'] }>): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const handlePress = useCallback(() => onSelect(name), [name, onSelect]);

  return (
    <TouchableOpacity
      style={styles.nextCropChip}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`Plant ${name} in this bed`}
    >
      <Ionicons name="add" size={16} color={theme.primary} />
      <Text style={styles.nextCropChipText}>{name}</Text>
    </TouchableOpacity>
  );
}

/** What to plant next in a bed: crops in their planting month, then the rest that suit it. */
export function BedNextCrops({ nextCrops, onSelect }: Readonly<Props>): React.JSX.Element | null {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { plantNow, alsoSuits, restEndsIn } = nextCrops;
  if (plantNow.length === 0 && alsoSuits.length === 0) return null;

  const chips = (names: string[]): React.JSX.Element => (
    <View style={styles.chipRow}>
      {names.map((name) => (
        <NextCropChip key={name} name={name} onSelect={onSelect} />
      ))}
    </View>
  );

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>What to plant next</Text>
      {plantNow.length > 0 && (
        <View style={styles.nextCropGroup}>
          <Text style={styles.nextCropGroupTitle}>
            {restEndsIn ? `When the rest ends, in ${restEndsIn}` : 'Plant now'}
          </Text>
          {chips(plantNow)}
        </View>
      )}
      {alsoSuits.length > 0 && (
        <View style={styles.nextCropGroup}>
          <Text style={styles.nextCropGroupTitle}>Also suits this bed</Text>
          <Text style={styles.nextCropHint}>
            No planting month on record, so check the season first.
          </Text>
          {chips(alsoSuits)}
        </View>
      )}
    </View>
  );
}
