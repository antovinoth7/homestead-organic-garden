import React from 'react';
import type { Theme } from '@/theme/colors';
import type { Plant } from '@/types/database.types';
import type { createStyles } from '@/styles/plantDetailStyles';
import { firstCoconutHarvestDueKey } from '@/utils/coconutCare';
import { formatDateDisplay } from '@/utils/dateHelpers';
import { DetailCard } from '@/components/plantDetail/DetailCard';
import { PlantInfoRow } from '@/components/PlantInfoRow';

type DetailStyles = ReturnType<typeof createStyles>;

interface Props {
  styles: DetailStyles;
  theme: Theme;
  plant: Plant;
  computedHarvestDate: string | null;
}

/** §8 — Harvest season and expected harvest date. */
export function HarvestInfoSection({
  styles,
  theme,
  plant,
  computedHarvestDate,
}: Props): React.JSX.Element | null {
  // A palm's stored date can be years old, so its first harvest is worked out
  // afresh. Once it bears, the harvest task carries the cycle and none shows.
  const expectedDate =
    plant.plant_type === 'coconut_tree'
      ? firstCoconutHarvestDueKey(plant)
      : plant.expected_harvest_date || computedHarvestDate;

  if (!plant.harvest_season && !expectedDate) return null;

  return (
    <DetailCard title="Harvest" icon="nutrition-outline">
      {plant.harvest_season && (
        <PlantInfoRow
          styles={styles}
          icon="sunny"
          iconColor={theme.textSecondary}
          text={`Season: ${plant.harvest_season}`}
        />
      )}
      {expectedDate && (
        <PlantInfoRow
          styles={styles}
          icon="hourglass"
          iconColor={theme.textSecondary}
          text={`Expected: ${formatDateDisplay(expectedDate)}`}
        />
      )}
    </DetailCard>
  );
}
