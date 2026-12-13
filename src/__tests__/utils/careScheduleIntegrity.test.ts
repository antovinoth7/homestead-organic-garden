/**
 * Data integrity of every built-in watering and pruning schedule.
 *
 * These are the numbers a new plant's recurring water and prune tasks are
 * created from, so a typo here is a wrong task on every farm that adds the
 * plant. The checks are structural — ranges, internal consistency, parseable
 * months — not agronomic: whether 3 days is right for a crop is judged against
 * TNAU/ICAR sources in `docs/tamil-nadu-reference-audit.md`. What this catches
 * is the value no source could justify, and the tip that contradicts its own
 * schedule.
 */
import {
  getPlantingCandidates,
  getPlantCareProfile,
  getStaticPruningDefaults,
} from '@/utils/plantCareDefaults';

const plants = getPlantingCandidates().map(({ plantType, variety }) => ({
  label: `${plantType}:${variety}`,
  profile: getPlantCareProfile(variety, plantType),
  pruning: getStaticPruningDefaults(plantType, variety),
}));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Capitalised three-letter words — the shape of a month abbreviation. */
const monthLikeTokens = (text: string): string[] => text.match(/\b[A-Z][a-z]{2}\b/g) ?? [];

it('covers the whole catalog', () => {
  // Guards the walk itself: an empty list would pass every check below.
  expect(plants.length).toBeGreaterThan(100);
});

describe.each(plants)('$label', ({ profile, pruning }) => {
  it('resolves a care profile', () => {
    expect(profile).not.toBeNull();
  });

  it('waters every 1–30 days, in whole days', () => {
    const days = profile?.wateringFrequencyDays;
    expect(Number.isInteger(days)).toBe(true);
    expect(days).toBeGreaterThanOrEqual(1);
    expect(days).toBeLessThanOrEqual(30);
  });

  it('gives a young-tree watering schedule whole, and more often than the bearing one', () => {
    // Both fields or neither: `wateringBaseForAge` ignores half a schedule, so a
    // lone field would be a silent no-op.
    const days = profile?.establishmentWateringFrequencyDays;
    const years = profile?.establishmentYears;
    expect(days === undefined).toBe(years === undefined);
    if (days === undefined || years === undefined) return;
    expect(Number.isInteger(days)).toBe(true);
    expect(days).toBeGreaterThanOrEqual(1);
    expect(days).toBeLessThan(profile?.wateringFrequencyDays ?? 0);
    expect(years).toBeGreaterThan(0);
    expect(years).toBeLessThanOrEqual(10);
  });

  it('prunes on a whole-day interval of 7–365 days, or not at all', () => {
    const days = profile?.pruningFrequencyDays;
    if (days === undefined) return;
    expect(Number.isInteger(days)).toBe(true);
    expect(days).toBeGreaterThanOrEqual(7);
    expect(days).toBeLessThanOrEqual(365);
  });

  it('schedules no prune task when its own tips say not to prune', () => {
    // A tip that opens "No pruning" with a recurring prune task beside it tells
    // the farmer two opposite things on the same screen.
    const saysNoPruning = pruning.tips.some((tip) => /^no pruning\b/i.test(tip));
    if (saysNoPruning) expect(profile?.pruningFrequencyDays).toBeUndefined();
  });

  it('names only real months in its pruning windows', () => {
    for (const window of [pruning.shapePruning, pruning.flowerPruning]) {
      if (!window) continue;
      expect(window.tip.trim()).not.toBe('');
      expect(window.months.trim()).not.toBe('');
      for (const token of monthLikeTokens(window.months)) {
        // "Year-round" and "When" never match; a three-letter capitalised
        // word that does must be a real month, which catches a "Jnu" or "Mai".
        expect(MONTHS).toContain(token);
      }
    }
  });

  it('has at least one pruning tip', () => {
    expect(pruning.tips.length).toBeGreaterThan(0);
  });
});
