/**
 * FirstPlantCard — the Today screen's opening on a farm with nothing in it.
 *
 * With no plants and no beds the plot card is a column of noughts: no plants,
 * four empty health rows, nothing due. That is accurate and no use to someone
 * who has just signed in, so this stands in its place until there is something
 * to count, and says what to do instead.
 *
 * The rest of the screen is left alone. The season block below still lists what
 * can be planted this month, which is the question a grower with an empty farm
 * is actually asking.
 */

import React, { useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@/theme';
import { createStyles } from '@/styles/firstPlantCardStyles';

interface Props {
  onPressAddPlant: () => void;
  onPressAddBed: () => void;
}

/** The link is text, so it needs the touch area its type size does not give. */
const LINK_HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };

export const FirstPlantCard = React.memo(function FirstPlantCard({
  onPressAddPlant,
  onPressAddBed,
}: Props): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        Your farm is empty
      </Text>
      <Text style={styles.body}>
        Add a plant and Today will show its care, its health and when it is ready to harvest.
      </Text>

      <TouchableOpacity
        style={styles.button}
        onPress={onPressAddPlant}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Add a plant. Opens the plant form."
      >
        <Text style={styles.buttonText}>Add a plant</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.link}
        onPress={onPressAddBed}
        activeOpacity={0.7}
        hitSlop={LINK_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel="Add a bed. Opens the beds tab."
      >
        <Text style={styles.linkText}>Add a bed ›</Text>
      </TouchableOpacity>
    </View>
  );
});
