import React, { useMemo } from 'react';
import type { Theme } from '@/theme/colors';
import type { Plant } from '@/types/database.types';
import type { createStyles } from '@/styles/plantDetailStyles';
import { harvestLines } from '@/utils/harvestLabels';
import { DetailCard } from '@/components/plantDetail/DetailCard';
import { PlantInfoRow } from '@/components/PlantInfoRow';

type DetailStyles = ReturnType<typeof createStyles>;

interface Props {
  styles: DetailStyles;
  theme: Theme;
  plant: Plant;
}

/** §8 — Harvest season, harvest months and the expected harvest. */
export function HarvestInfoSection({ styles, theme, plant }: Props): React.JSX.Element | null {
  const lines = useMemo(() => harvestLines(plant), [plant]);

  if (!plant.harvest_season && lines.length === 0) return null;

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
      {lines.map((line) => (
        <PlantInfoRow
          key={line}
          styles={styles}
          icon="hourglass"
          iconColor={theme.textSecondary}
          text={line}
        />
      ))}
    </DetailCard>
  );
}
