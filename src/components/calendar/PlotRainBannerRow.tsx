import React, { useCallback, useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { GardenIcon } from '@/components/GardenIcon';
import { useTheme } from '@/theme';
import { createStyles } from '@/styles/carePlanSectionStyles';
import type { PlotRainBanner } from '@/utils/plotRainMove';

interface Props {
  plot: string;
  banner: PlotRainBanner;
  /** This plot's move or undo is in flight. */
  busy: boolean;
  /** Prefix the plot's name: on a band that is not this plot's own. */
  showPlotName: boolean;
  onMove: (plot: string, taskIds: readonly string[]) => void;
  onUndo: (plot: string) => void;
}

/**
 * One plot's rain banner on the Care Plan: today's conditions, the coming
 * rain, and — when the rain is heavy enough — a button to move that day's
 * waterings past it, or to undo a move already made.
 */
export const PlotRainBannerRow = React.memo(function PlotRainBannerRow({
  plot,
  banner,
  busy,
  showPlotName,
  onMove,
  onUndo,
}: Readonly<Props>): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const head = [showPlotName ? `${plot}:` : '', banner.head].filter(Boolean).join(' ');

  const handleMove = useCallback(() => onMove(plot, banner.taskIds), [onMove, plot, banner]);
  const handleUndo = useCallback(() => onUndo(plot), [onUndo, plot]);

  return (
    <View style={styles.banner} accessibilityRole="summary">
      <GardenIcon
        name={banner.kind === 'light' ? 'weather.showers' : 'weather.rain'}
        size={20}
        color={theme.infoDark}
      />
      <Text style={styles.bannerText}>
        {head ? <Text style={styles.bannerHead}>{`${head} `}</Text> : null}
        {banner.text}
      </Text>
      {banner.kind === 'move' && (
        <TouchableOpacity
          style={styles.bannerButton}
          onPress={handleMove}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={`${banner.buttonLabel} waterings on ${plot} past the rain`}
        >
          <Text style={styles.bannerButtonText}>{busy ? 'Moving…' : banner.buttonLabel}</Text>
        </TouchableOpacity>
      )}
      {banner.kind === 'moved' && (
        <TouchableOpacity
          style={styles.bannerUndo}
          onPress={handleUndo}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={`Undo moving the watering on ${plot}`}
        >
          <Text style={styles.bannerUndoText}>Undo</Text>
        </TouchableOpacity>
      )}
    </View>
  );
});
