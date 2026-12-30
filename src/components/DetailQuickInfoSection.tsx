import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { growingSeasonLabel } from '@/utils/plantLabels';
import { formatSpacing, isStatedHarvestRange } from '@/utils/growSpecFormat';
import { createEnrichedSectionStyles } from '@/styles/enrichedSectionStyles';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';
import { coconutYearsToFirstHarvest, resolveCoconutPalm } from '@/utils/coconutCare';
import { DetailCard } from '@/components/plantDetail/DetailCard';
import type { NumericRange, PlantType, PlantCareProfiles } from '@/types/database.types';
import type { Theme } from '@/theme/colors';

interface Props {
  theme: Theme;
  plantType: string;
  plantVariety: string;
  /** The plant's own variety. Only coconut's bearing age depends on it. */
  cultivar?: string | null;
  plantCareProfiles: Partial<PlantCareProfiles>;
}

function formatRange(range: NumericRange | undefined, unit: string): string | null {
  if (!range) return null;
  return range.min === range.max ? `${range.min} ${unit}` : `${range.min}–${range.max} ${unit}`;
}

function formatNumber(value: number | undefined, unit: string): string | null {
  if (value == null) return null;
  return `${value} ${unit}`;
}

/** A dwarf palm bears years before the tall one the profile describes. */
function firstHarvestYears(
  plantType: string,
  cultivar: string | null | undefined,
  profileYears: number | undefined
): number | undefined {
  if (plantType !== 'coconut_tree') return profileYears;
  const palm = resolveCoconutPalm(cultivar);
  return palm.assumed ? profileYears : coconutYearsToFirstHarvest(palm);
}

interface StatItem {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
}

export function DetailQuickInfoSection({
  theme,
  plantType,
  plantVariety,
  cultivar,
  plantCareProfiles,
}: Props): React.JSX.Element | null {
  const enrichedStyles = useMemo(() => createEnrichedSectionStyles(theme), [theme]);

  const profile = useMemo(() => {
    if (!plantVariety) return null;
    const overrides = plantType
      ? { [plantType]: plantCareProfiles[plantType as PlantType] ?? {} }
      : undefined;
    return getPlantCareProfile(plantVariety, plantType as PlantType, overrides);
  }, [plantVariety, plantType, plantCareProfiles]);

  if (!profile || !plantVariety) return null;

  const stats: StatItem[] = [];

  // A 0–0 range is "not harvested" (timber), not a zero-day wait. For a tree
  // with a years figure, its days are fruit development (Mango "90–150"), not
  // the wait from planting, so only the years are shown.
  const treeWithYears =
    (plantType === 'fruit_tree' || plantType === 'coconut_tree' || plantType === 'timber_tree') &&
    profile.yearsToFirstHarvest != null;
  const harvestDays =
    !treeWithYears && isStatedHarvestRange(profile.daysToHarvest)
      ? formatRange(profile.daysToHarvest, 'days')
      : null;
  if (harvestDays)
    stats.push({ icon: 'timer-outline', label: 'Days to Harvest', value: harvestDays });

  const bearingYears = firstHarvestYears(plantType, cultivar, profile.yearsToFirstHarvest);
  if (bearingYears != null) {
    stats.push({
      icon: 'hourglass-outline',
      label: 'Years to First Harvest',
      value: `${bearingYears} years`,
    });
  }

  const height = formatRange(profile.heightCm, 'cm');
  if (height) stats.push({ icon: 'resize-outline', label: 'Height', value: height });

  // Horizontal, to sit beside the depth figure's vertical arrow and to match the
  // mark the Today tiles use. Not `grid-outline`: that is the app's bed icon
  // everywhere else, and spacing is a distance, not a place.
  if (profile.spacingCm != null) {
    stats.push({
      icon: 'swap-horizontal-outline',
      label: 'Spacing',
      value: formatSpacing(profile.spacingCm, profile.rowSpacingCm),
    });
  }

  const depth = formatNumber(profile.plantingDepthCm, 'cm');
  if (depth) stats.push({ icon: 'arrow-down-outline', label: 'Planting Depth', value: depth });

  if (profile.growingSeason) {
    stats.push({
      icon: 'sunny-outline',
      label: 'Growing Season',
      value: growingSeasonLabel(profile.growingSeason),
    });
  }

  const germDays = formatRange(profile.germinationDays, 'days');
  if (germDays) stats.push({ icon: 'leaf-outline', label: 'Germination', value: germDays });

  const germTemp = formatRange(profile.germinationTempC, '°C');
  if (germTemp) stats.push({ icon: 'thermometer-outline', label: 'Germ. Temp', value: germTemp });

  const soilPh = formatRange(profile.soilPhRange, 'pH');
  if (soilPh) stats.push({ icon: 'flask-outline', label: 'Soil pH', value: soilPh });

  if (stats.length === 0) return null;

  return (
    <DetailCard title="Growing Profile" icon="stats-chart-outline">
      <View style={enrichedStyles.statGrid}>
        {stats.map((stat) => (
          <View key={stat.label} style={enrichedStyles.statGridItem}>
            <View style={enrichedStyles.statIconRow}>
              <Ionicons name={stat.icon} size={16} color={theme.primary} />
              <Text style={enrichedStyles.statLabel}>{stat.label}</Text>
            </View>
            <Text style={enrichedStyles.statValue}>{stat.value}</Text>
          </View>
        ))}
      </View>
    </DetailCard>
  );
}
