import type { CareFormState } from '@/utils/catalogDraft';
import type { NumericRange } from '@/types/database.types';
import { formatSpacing, harvestRangeInYears, isStatedHarvestRange } from '@/utils/growSpecFormat';
import { growingSeasonLabel } from '@/utils/plantLabels';

/**
 * Collapsed-card summary lines. Each section shows a one-line digest of what it
 * holds, falling back to a description of the section when nothing is filled.
 */

export function joinSummary(parts: (string | null | undefined)[]): string | undefined {
  const values = parts.map((part) => part?.trim()).filter((part): part is string => Boolean(part));

  return values.length > 0 ? values.join(' • ') : undefined;
}

export function formatCount(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Display labels resolved by the caller from the label maps. */
export interface SummaryLabels {
  lifecycleLabel?: string;
  waterRequirementLabel?: string;
  sunlightLabel?: string;
  heatToleranceLabel?: string;
  droughtToleranceLabel?: string;
}

export function plantInfoSummary(careForm: CareFormState | null, labels: SummaryLabels): string {
  return (
    joinSummary([careForm?.tamilName, labels.lifecycleLabel, careForm?.scientificName]) ??
    'Name, identity, and description'
  );
}

export function coreCareSummary(careForm: CareFormState | null, labels: SummaryLabels): string {
  return (
    joinSummary([
      labels.waterRequirementLabel,
      careForm?.wateringFrequencyDays
        ? `Water every ${careForm.wateringFrequencyDays} days`
        : undefined,
      labels.sunlightLabel,
    ]) ?? 'Water, sunlight, and soil defaults'
  );
}

export function growingInfoSummary(careForm: CareFormState | null): string {
  return (
    joinSummary([
      growingSeasonLabel(careForm?.growingSeason) || undefined,
      // Same wording as the list row, and in years for a slow tree.
      harvestSummary(careForm),
      careForm?.spacingCm ? `Spacing ${spacingLabel(careForm)}` : undefined,
    ]) ?? 'Harvest timing, spacing, and germination'
  );
}

/** The spacing with its row distance, which a figure of the grower's own drops. */
export function spacingLabel(careForm: CareFormState): string {
  if (!careForm.spacingCm) return '';
  const isBundled = careForm.spacingCm === careForm.bundledSpacingCm;
  return formatSpacing(careForm.spacingCm, isBundled ? careForm.bundledRowSpacingCm : undefined);
}

function harvestSummary(careForm: CareFormState | null): string | undefined {
  if (!careForm) return undefined;
  const min = parseFloat(careForm.daysToHarvestMin);
  const max = parseFloat(careForm.daysToHarvestMax);
  if (Number.isNaN(min) && Number.isNaN(max)) return undefined;
  const days = formatDaysToHarvest({
    min: Number.isNaN(min) ? max : min,
    max: Number.isNaN(max) ? min : max,
  });
  return days ? `Harvest in ${days}` : undefined;
}

export function toleranceSummary(labels: SummaryLabels, petToxicity?: boolean): string {
  return (
    joinSummary([
      labels.heatToleranceLabel ? `Heat ${labels.heatToleranceLabel}` : undefined,
      labels.droughtToleranceLabel ? `Drought ${labels.droughtToleranceLabel}` : undefined,
      petToxicity !== undefined ? (petToxicity ? 'Toxic to pets' : 'Not listed as toxic') : undefined,
    ]) ?? 'Stress tolerance and safety info'
  );
}

export function pruningSummary(careForm: CareFormState | null, tipsCount: number): string {
  return (
    joinSummary([
      careForm?.pruningFrequencyDays ? `Every ${careForm.pruningFrequencyDays} days` : undefined,
      tipsCount > 0 ? formatCount(tipsCount, 'tip') : undefined,
      careForm?.shapePruningTip ? 'Shape pruning' : undefined,
    ]) ?? 'Timing and pruning guidance'
  );
}

export function pestsSummary(count: number): string {
  return count > 0 ? formatCount(count, 'linked pest', 'linked pests') : 'No linked pests';
}

export function diseasesSummary(count: number): string {
  return count > 0 ? formatCount(count, 'linked disease', 'linked diseases') : 'No linked diseases';
}

export function varietiesSummary(count: number): string {
  return count > 0 ? formatCount(count, 'saved variety', 'saved varieties') : 'No saved varieties';
}

/**
 * Sub-line for a catalog browse row.
 *
 * Description first: it has the widest coverage in the bundled catalog and is
 * what actually separates near-duplicates (Brinjal from Long Brinjal). Only
 * about six in ten bundled plants carry a variety list, so leading with the
 * variety count would leave the line blank on a large minority of rows.
 * Returns undefined when a plant has neither — the row keeps its height.
 */
export function buildCatalogSubtitle(
  description: string | undefined,
  varietyCount: number
): string | undefined {
  const trimmed = description?.trim();
  if (trimmed) return trimmed;
  if (varietyCount > 0) return formatCount(varietyCount, 'variety', 'varieties');
  return undefined;
}

export interface CatalogMetaInput {
  daysToHarvest?: NumericRange;
  yearsToFirstHarvest?: number;
  /**
   * Fruit, coconut and timber trees. Their `daysToHarvest` is how long a fruit
   * takes to develop (Mango "90–150 days"), not how long a new sapling takes
   * to bear, so for them the years to first harvest is the figure a grower
   * plans around.
   */
  treeLike: boolean;
  lifecycleLabel?: string;
  /** Shown beside the meta line already; a lifecycle that repeats it is dropped. */
  habitLabel?: string;
  description?: string;
  varietyCount: number;
}

/**
 * Meta line for a catalog browse row, preferred over the description.
 *
 * The row gives this one truncated line, and a description spends it on prose
 * the reader cannot finish. A grower scanning the catalog wants a fact they can
 * compare between rows, so lead with when it gives a harvest — "Harvest in
 * 55–70 days", or "First harvest in 5 years" for a tree — then how long the
 * plant lives, and only then the description.
 *
 * Returns undefined when a plant carries none of them — the row keeps its
 * height either way.
 */
export function buildCatalogMetaLine({
  daysToHarvest,
  yearsToFirstHarvest,
  treeLike,
  lifecycleLabel,
  habitLabel,
  description,
  varietyCount,
}: CatalogMetaInput): string | undefined {
  if (treeLike && yearsToFirstHarvest && yearsToFirstHarvest > 0) {
    return `First harvest in ${formatCount(yearsToFirstHarvest, 'year')}`;
  }
  const days = formatDaysToHarvest(daysToHarvest);
  if (days) return `Harvest in ${days}`;
  // "Annual · Annual" said nothing twice.
  if (lifecycleLabel && lifecycleLabel !== habitLabel) return lifecycleLabel;
  return buildCatalogSubtitle(description, varietyCount);
}

/**
 * "55–70 days", or "55 days" when the range has collapsed to a point. A wait
 * of a year or more reads in years instead: "12–15 years", not "4380–5475 days".
 */
export function formatDaysToHarvest(range: NumericRange | undefined): string | undefined {
  if (!isStatedHarvestRange(range)) return undefined;
  const years = harvestRangeInYears(range);
  const { min, max } = years ?? range;
  const unit = years ? (max === 1 ? 'year' : 'years') : 'days';
  // An en dash, matching how the app writes every other range.
  return min === max ? `${min} ${unit}` : `${min}–${max} ${unit}`;
}
