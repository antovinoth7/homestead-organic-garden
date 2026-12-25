import React from 'react';
import { View, Text } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { Theme } from '@/theme/colors';
import type { JournalEntry, Plant } from '@/types/database.types';
import type { createStyles } from '@/styles/plantDetailStyles';
import { COCONUT_NUTRIENT_DEFICIENCIES } from '@/config/coconutNutrients';
import {
  COCONUT_MIN_HEALTHY_FRONDS,
  countNutsInLastYear,
  describeCoconutManure,
  describeCoconutManureRounds,
  firstCoconutHarvestDueKey,
  getCoconutAgeInfo,
  getCoconutCareTips,
  getCoconutMonthPlan,
  hasFewFronds,
  resolveCoconutPalm,
  type CoconutAgeInfo,
  type CoconutPalm,
} from '@/utils/coconutCare';
import { formatTimestampDisplay } from '@/utils/dateHelpers';
import { formatFarmDate } from '@/utils/farmDate';
import { PlantInfoRow } from '@/components/PlantInfoRow';
import { DetailCard } from '@/components/plantDetail/DetailCard';
import { ExpandableBlock } from '@/components/plantDetail/ExpandableBlock';

type DetailStyles = ReturnType<typeof createStyles>;

interface Props {
  styles: DetailStyles;
  theme: Theme;
  plant: Plant;
  journalEntries: JournalEntry[];
}

/** Which palm the ages below are for, and whether that was a guess. */
function palmText(plant: Plant, palm: CoconutPalm): string {
  if (palm.cultivarName) return `${palm.cultivarName}, ${palm.typeLabel.toLowerCase()}`;
  if (!palm.assumed) return palm.typeLabel;
  return plant.variety?.trim()
    ? 'Variety not recognised, so ages for tall coconut trees are used'
    : 'Variety not set, so ages for tall coconut trees are used';
}

function yieldText(palm: CoconutPalm): string | null {
  if (!palm.nutsPerYear) return null;
  const { min, max } = palm.nutsPerYear;
  const nuts = min === max ? `${min}` : `${min}–${max}`;
  const basis = palm.yieldBasis ? ` (${palm.yieldBasis})` : '';
  return `Average once bearing: ${nuts} nuts per tree each year${basis}`;
}

/** Nuts logged in the journal over 12 months, per palm too when this is a row. */
function harvestedText(plant: Plant, journalEntries: JournalEntry[]): string | null {
  const nuts = countNutsInLastYear(journalEntries);
  if (nuts === null) return null;
  const palms = plant.record_kind === 'row' ? (plant.plant_count ?? 1) : 1;
  const perPalm = palms > 1 ? `, about ${Math.round(nuts / palms)} per tree` : '';
  return `Harvested in the last 12 months: ${nuts} nuts${perPalm}`;
}

const monthYear = (key: string): string => formatFarmDate(key, { month: 'short', year: 'numeric' });

/** When a palm that is not bearing yet should flower and give its first ripe nuts. */
function firstNutsText(plant: Plant, age: CoconutAgeInfo): string | null {
  const firstHarvestKey = firstCoconutHarvestDueKey(plant);
  if (!firstHarvestKey) return null;
  const ripe = `first ripe nuts about ${monthYear(firstHarvestKey)}`;
  return age.stage === 'first_flowering' || !age.firstFlowersKey
    ? `Expect the ${ripe}`
    : `Expect flowers from about ${monthYear(age.firstFlowersKey)}, ${ripe}`;
}

interface TipListProps {
  styles: DetailStyles;
  lines: readonly string[];
}

function TipList({ styles, lines }: Readonly<TipListProps>): React.JSX.Element {
  return (
    <>
      {lines.map((line) => (
        <View key={line} style={styles.careTipItem}>
          <Text style={styles.careTipBullet}>•</Text>
          <Text style={styles.careTipText}>{line}</Text>
        </View>
      ))}
    </>
  );
}

/** §9 — Coconut: the palm's stage and yield, this month's work, metrics and deficiencies. */
export function CoconutSection({
  styles,
  theme,
  plant,
  journalEntries,
}: Props): React.JSX.Element | null {
  if (plant.plant_type !== 'coconut_tree') return null;

  const palm = resolveCoconutPalm(plant.variety);
  const age = getCoconutAgeInfo(plant.planting_date, plant.variety);
  const irrigated = plant.watering_enabled !== false;
  const monthPlan = getCoconutMonthPlan(plant);
  const averageYield = yieldText(palm);
  const harvested = harvestedText(plant, journalEntries);
  const firstNuts = age ? firstNutsText(plant, age) : null;
  const careTips = age ? getCoconutCareTips(age, irrigated) : [];

  // != null, because 0 is a valid count.
  const hasMetrics =
    plant.coconut_fronds_count != null ||
    plant.nuts_per_month != null ||
    plant.spathe_count_per_month != null ||
    plant.nut_fall_count != null;

  return (
    <DetailCard title="Coconut" icon="leaf-outline">
      <PlantInfoRow
        styles={styles}
        icon="time"
        iconColor={theme.primary}
        text={
          age
            ? `${age.ageLabel} — ${age.stageLabel}`
            : 'Add a planting date to see this tree’s stage, first harvest and manure'
        }
      />
      <PlantInfoRow
        styles={styles}
        icon="leaf"
        iconColor={theme.success}
        text={palmText(plant, palm)}
      />
      {palm.origin && (
        <PlantInfoRow
          styles={styles}
          icon="location"
          iconColor={theme.textSecondary}
          text={`Origin: ${palm.origin}`}
        />
      )}
      {palm.note && (
        <PlantInfoRow
          styles={styles}
          icon="information-circle"
          iconColor={theme.textSecondary}
          text={palm.note}
        />
      )}
      {firstNuts && (
        <PlantInfoRow
          styles={styles}
          icon="hourglass"
          iconColor={theme.textSecondary}
          text={firstNuts}
        />
      )}
      {averageYield && (
        <PlantInfoRow
          styles={styles}
          icon="analytics"
          iconColor={theme.textSecondary}
          text={averageYield}
        />
      )}
      {harvested && (
        <PlantInfoRow
          styles={styles}
          icon="basket"
          iconColor={theme.textSecondary}
          text={harvested}
        />
      )}
      {plant.last_climbing_date && (
        <PlantInfoRow
          styles={styles}
          icon="calendar"
          iconColor={theme.textSecondary}
          text={`Last climbed: ${formatTimestampDisplay(plant.last_climbing_date)}`}
        />
      )}

      {monthPlan.jobs.length > 0 && (
        <ExpandableBlock
          title={`Work for ${monthPlan.monthLabel}`}
          summary={monthPlan.jobs[0]}
          icon="calendar-outline"
        >
          <TipList styles={styles} lines={monthPlan.jobs} />
        </ExpandableBlock>
      )}
      {age && (
        <ExpandableBlock
          title="Manure for this age"
          summary={describeCoconutManure(age.ageMonths)}
          icon="nutrition-outline"
        >
          <TipList
            styles={styles}
            lines={[describeCoconutManure(age.ageMonths), describeCoconutManureRounds(irrigated)]}
          />
        </ExpandableBlock>
      )}
      {careTips.length > 0 && (
        <ExpandableBlock title="Care tips for this age" summary={careTips[0]} icon="bulb-outline">
          <TipList styles={styles} lines={careTips} />
        </ExpandableBlock>
      )}

      {hasMetrics && (
        <>
          <View style={styles.sectionDivider} />
          <Text style={styles.subsectionTitle}>Metrics</Text>
          <View style={styles.metricsGrid}>
            {plant.coconut_fronds_count != null && (
              <View style={styles.metricCard}>
                <Ionicons name="leaf" size={22} color={theme.success} />
                <Text style={styles.metricValue}>{plant.coconut_fronds_count}</Text>
                <Text style={styles.metricLabel}>Fronds</Text>
                {hasFewFronds(plant) && (
                  <Text style={styles.metricWarning}>
                    {`Fewer than ${COCONUT_MIN_HEALTHY_FRONDS}: check manure, water and pests`}
                  </Text>
                )}
              </View>
            )}
            {plant.nuts_per_month != null && (
              <View style={styles.metricCard}>
                <Ionicons name="ellipse" size={22} color={theme.textSecondary} />
                <Text style={styles.metricValue}>{plant.nuts_per_month}</Text>
                <Text style={styles.metricLabel}>Nuts / Month</Text>
              </View>
            )}
            {plant.spathe_count_per_month != null && (
              <View style={styles.metricCard}>
                <Ionicons name="flower" size={22} color={theme.accent} />
                <Text style={styles.metricValue}>{plant.spathe_count_per_month}</Text>
                <Text style={styles.metricLabel}>Flower Bunches / Month</Text>
              </View>
            )}
            {plant.nut_fall_count != null && (
              <View style={styles.metricCard}>
                <Ionicons name="arrow-down-circle" size={22} color={theme.error} />
                <Text style={styles.metricValue}>{plant.nut_fall_count}</Text>
                <Text style={styles.metricLabel}>Nut Falls</Text>
                {plant.last_nut_fall_date && (
                  <Text style={styles.metricLabel}>
                    {`Last: ${formatTimestampDisplay(plant.last_nut_fall_date)}`}
                  </Text>
                )}
              </View>
            )}
          </View>
        </>
      )}

      <View style={styles.sectionDivider} />
      <Text style={styles.subsectionTitle}>Nutrient Deficiency Guide</Text>
      {COCONUT_NUTRIENT_DEFICIENCIES.map((deficiency) => (
        <ExpandableBlock
          key={deficiency.nutrient}
          title={deficiency.nutrient}
          summary={deficiency.symptoms[0]}
          accent={deficiency.urgency}
        >
          <Text style={styles.nutrientSubTitle}>Symptoms</Text>
          {deficiency.symptoms.map((symptom) => (
            <Text key={symptom} style={styles.nutrientSymptom}>
              • {symptom}
            </Text>
          ))}
          <Text style={styles.nutrientSubTitle}>Organic Correction</Text>
          {deficiency.organicCorrection.map((correction) => (
            <Text key={correction} style={styles.nutrientCorrection}>
              ✓ {correction}
            </Text>
          ))}
        </ExpandableBlock>
      ))}
    </DetailCard>
  );
}
