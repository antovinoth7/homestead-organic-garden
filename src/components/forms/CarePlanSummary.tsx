import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '@/theme';
import { createCarePlanSummaryStyles } from '@/styles/carePlanSummaryStyles';
import type { CarePlanRow } from '@/utils/carePlanDisplay';

interface Props {
  rows: CarePlanRow[];
  /** Tighter paddings for embedding inside another section (edit form). */
  compact?: boolean;
}

/** Read-only care-plan card: icon | label | value rows, DetailCard visual language. */
export function CarePlanSummary({ rows, compact }: Props): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createCarePlanSummaryStyles(theme), [theme]);

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      {rows.map((row, i) => (
        <View key={row.key} style={[styles.row, i === rows.length - 1 && styles.rowLast]}>
          <View style={styles.rowIconWrap}>
            <Ionicons name={row.icon} size={16} color={theme.primary} />
          </View>
          <Text style={styles.rowLabel}>{row.label}</Text>
          <View style={styles.rowValueWrap}>
            <Text style={styles.rowValue}>{row.value}</Text>
            {row.detail && <Text style={styles.rowDetail}>{row.detail}</Text>}
          </View>
        </View>
      ))}
    </View>
  );
}
