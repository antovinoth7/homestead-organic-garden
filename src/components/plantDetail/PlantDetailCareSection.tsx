import React, { useMemo } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme';
import { createStyles } from '@/styles/plantDetailStyles';
import { GrowthStageSection } from '@/components/GrowthStageSection';
import { CareScheduleSection } from '@/components/CareScheduleSection';
import { BedContextSection } from '@/components/BedContextSection';
import { HarvestInfoSection } from '@/components/HarvestInfoSection';
import { PlantNotesSection } from '@/components/PlantNotesSection';
import { FinishPlantCard } from '@/components/plantDetail/FinishPlantCard';
import { LongCropEndCard } from '@/components/plantDetail/LongCropEndCard';
import { PlantQuickActions } from '@/components/plantDetail/PlantQuickActions';
import type { Plant, TaskTemplate, PlantCareProfile } from '@/types/database.types';
import { getCropFinishDue } from '@/utils/cropFinish';
import { canStartRatoon, getLongCropEnd } from '@/utils/longCropEnd';
import { isPlantArchived } from '@/utils/plantHelpers';
import type { EffectiveGrowthStage } from '@/utils/plantHelpers';

interface Props {
  plant: Plant;
  tasks: TaskTemplate[];
  effectiveStage: EffectiveGrowthStage | null;
  careProfile: PlantCareProfile | null;
  isPinned: boolean;
  /** A finish or "still growing" is being saved. */
  isFinishBusy: boolean;
  onPin: () => void;
  onUnpin: () => void;
  onFinish: () => void;
  onStillGrowing: () => void;
  onKeepRatoon: () => void;
  onReplace: () => void;
  onRecordHarvest: () => void;
  onLogPest: () => void;
  onAddNote: () => void;
  onAddCareTask: () => void;
}

/**
 * Instance-specific care content for a planted specimen. A finished one keeps
 * only its bed and notes: there is nothing left to do for it.
 */
export function PlantDetailCareSection({
  plant,
  tasks,
  effectiveStage,
  careProfile,
  isPinned,
  isFinishBusy,
  onPin,
  onUnpin,
  onFinish,
  onStillGrowing,
  onKeepRatoon,
  onReplace,
  onRecordHarvest,
  onLogPest,
  onAddNote,
  onAddCareTask,
}: Props): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (isPlantArchived(plant)) {
    return (
      <View style={styles.content}>
        <BedContextSection plant={plant} />
        <PlantNotesSection styles={styles} plant={plant} />
      </View>
    );
  }

  // A question leads the section, since Today's card opens the plant to ask it.
  // With nothing to ask, finishing is a quiet button at the end.
  const finishDue = getCropFinishDue(plant);
  const longCropEnd = getLongCropEnd(plant);
  const finishCard = (
    <FinishPlantCard
      due={finishDue}
      busy={isFinishBusy}
      canRatoon={longCropEnd?.question !== 'ratoon' && canStartRatoon(plant)}
      onFinish={onFinish}
      onStillGrowing={onStillGrowing}
      onKeepRatoon={onKeepRatoon}
    />
  );

  return (
    <View style={styles.content}>
      {finishDue && finishCard}
      {longCropEnd && (
        <LongCropEndCard
          end={longCropEnd}
          busy={isFinishBusy}
          onKeepRatoon={onKeepRatoon}
          onReplace={onReplace}
          onStillGrowing={onStillGrowing}
        />
      )}

      <PlantQuickActions
        onLogHarvest={onRecordHarvest}
        onLogPest={onLogPest}
        onAddNote={onAddNote}
        onAddCareTask={onAddCareTask}
      />

      <GrowthStageSection
        styles={styles}
        theme={theme}
        plant={plant}
        effectiveStage={effectiveStage}
        careProfile={careProfile}
        isPinned={isPinned}
        onPin={onPin}
        onUnpin={onUnpin}
      />

      <CareScheduleSection styles={styles} theme={theme} plant={plant} tasks={tasks} />

      <BedContextSection plant={plant} />

      <HarvestInfoSection styles={styles} theme={theme} plant={plant} />

      <PlantNotesSection styles={styles} plant={plant} />

      {!finishDue && finishCard}
    </View>
  );
}
