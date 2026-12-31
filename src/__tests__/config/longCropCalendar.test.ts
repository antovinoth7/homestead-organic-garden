import {
  LONG_CROP_RULES,
  PICKING_INTERVALS,
  climateSuitsZone,
  getLongCropPlantingWindows,
  getLongCropRule,
  monthInSpan,
  usualHarvestSpans,
} from '@/config/longCropCalendar';
import { TAMIL_NADU_PLANTING_RULES, TODAY_AGRONOMY_EVIDENCE } from '@/config/tamilNaduPlantingCalendar';
import type { AgroClimaticZoneId } from '@/config/zones';
import type { PlantType } from '@/types/database.types';
import { monthSpansText } from '@/utils/monthNames';
import { PLANT_CATALOG_ENTRIES } from '@/config/plantCatalog';
import { getPlantCareProfile, hasVarietyCareProfile } from '@/utils/plantCareDefaults';

const rows = LONG_CROP_RULES.map((rule) => [rule.plantName, rule] as const);

describe('long crop rules', () => {
  it.each(rows)('%s is in the catalog under that name and type', (name, rule) => {
    expect(hasVarietyCareProfile(name, rule.plantType)).toBe(true);
    expect(getLongCropRule({ plant_type: rule.plantType, plant_variety: name })).toBe(rule);
  });

  it.each(rows)('%s cites evidence and states at least one figure', (_name, rule) => {
    expect(rule.evidenceIds.length).toBeGreaterThan(0);
    for (const id of rule.evidenceIds) expect(TODAY_AGRONOMY_EVIDENCE[id]).toBeDefined();
    expect(
      rule.plantingSpans ??
        rule.harvestSpans ??
        rule.firstHarvestMonths ??
        rule.cropMonths ??
        rule.lifeMonths
    ).toBeDefined();
  });

  it.each(rows)('%s has months from 1 to 12 and ranges in order', (_name, rule) => {
    const spans = [
      ...(rule.plantingSpans ?? []),
      ...(rule.harvestSpans ?? []),
      ...Object.values(rule.harvestSpansByVariety ?? {}).flat(),
    ];
    for (const month of spans.flat()) {
      expect(month).toBeGreaterThanOrEqual(1);
      expect(month).toBeLessThanOrEqual(12);
    }
    for (const range of [rule.firstHarvestMonths, rule.cropMonths, rule.lifeMonths]) {
      if (range) expect(range.min).toBeLessThanOrEqual(range.max);
    }
  });

  it('holds each crop once, and none the one-season calendar already covers', () => {
    const keys = LONG_CROP_RULES.map((rule) => `${rule.plantType}:${rule.plantName}`);
    expect(new Set(keys).size).toBe(keys.length);
    const oneSeason = new Set(TAMIL_NADU_PLANTING_RULES.map((rule) => rule.plantName));
    expect(LONG_CROP_RULES.filter((rule) => oneSeason.has(rule.plantName))).toEqual([]);
  });

  it('names varieties the catalog has', () => {
    for (const rule of LONG_CROP_RULES) {
      const named = [
        ...(rule.ratoon?.varieties ?? []),
        ...Object.keys(rule.ratoon?.maxByVariety ?? {}),
        ...Object.keys(rule.harvestSpansByVariety ?? {}),
      ];
      const entry = PLANT_CATALOG_ENTRIES.find(
        (row) => row.plantType === rule.plantType && row.name === rule.plantName
      );
      const missing = named.filter((name) => !entry?.varieties?.includes(name));
      expect([rule.plantName, missing]).toEqual([rule.plantName, []]);
    }
  });

  it('cites evidence for every picking interval', () => {
    for (const { evidenceIds, days } of PICKING_INTERVALS) {
      expect(days).toBeGreaterThan(0);
      for (const id of evidenceIds) expect(TODAY_AGRONOMY_EVIDENCE[id]).toBeDefined();
    }
  });
});

describe('getLongCropRule', () => {
  it('finds a crop by its plant name when it has no variety field', () => {
    expect(getLongCropRule({ plant_type: 'fruit_tree', name: 'Mango' })?.plantName).toBe('Mango');
  });

  it('knows nothing of a crop no source covers, or of the wrong plant type', () => {
    expect(getLongCropRule({ plant_type: 'fruit_tree', plant_variety: 'Lemon' })).toBeNull();
    expect(getLongCropRule({ plant_type: 'vegetable', plant_variety: 'Mango' })).toBeNull();
    expect(getLongCropRule({ plant_type: 'vegetable' })).toBeNull();
  });
});

describe('monthInSpan', () => {
  it('reads a span that crosses the new year', () => {
    expect([10, 11, 12, 1, 3, 4].map((month) => monthInSpan(month, [11, 3]))).toEqual([
      false,
      true,
      true,
      true,
      true,
      false,
    ]);
  });
});

describe('long crop spacing', () => {
  const withSpacing = LONG_CROP_RULES.filter((rule) => rule.spacing).map(
    (rule) => [rule.plantName, rule] as const
  );
  /** "1.5–2.1 m apart" or "30 cm apart in rows 60 cm apart", in centimetres. */
  const parse = (text: string): { min: number; max: number; row: number | undefined } => {
    const match = /^([\d.]+)(?:–([\d.]+))? (c?m) apart(?: in rows (\d+) cm apart)?$/.exec(text);
    if (!match) throw new Error(`Unreadable spacing: ${text}`);
    const scale = match[3] === 'm' ? 100 : 1;
    return {
      min: Number(match[1]) * scale,
      max: Number(match[2] ?? match[1]) * scale,
      row: match[4] ? Number(match[4]) : undefined,
    };
  };

  // Today's tile shows the guide's figure and opens the catalog page, so the two must agree.
  it.each(withSpacing)('%s has the same spacing on its catalog page', (name, rule) => {
    const profile = getPlantCareProfile(name, rule.plantType);
    const { min, max, row } = parse(rule.spacing ?? '');
    expect(profile?.spacingCm).toBeGreaterThanOrEqual(min);
    expect(profile?.spacingCm).toBeLessThanOrEqual(max);
    expect(profile?.rowSpacingCm).toBe(row);
  });
});

describe('long crop figures on the catalog page', () => {
  it.each(rows.filter(([, rule]) => rule.plantingSpans))(
    '%s has the same planting months',
    (name, rule) => {
      const profile = getPlantCareProfile(name, rule.plantType);
      expect(profile?.growingSeason).toBe(monthSpansText(rule.plantingSpans ?? []));
    }
  );

  it.each(rows.filter(([, rule]) => rule.cropMonths))(
    '%s has the same time to harvest',
    (name, rule) => {
      const days = getPlantCareProfile(name, rule.plantType)?.daysToHarvest;
      const { min = 0, max = 0 } = rule.cropMonths ?? {};
      // A week of rounding: nine months may read as 270 or 275 days.
      expect(Math.abs((days?.min ?? 0) - min * 30.4)).toBeLessThanOrEqual(8);
      expect(Math.abs((days?.max ?? 0) - max * 30.4)).toBeLessThanOrEqual(8);
    }
  );

  it.each(rows.filter(([, rule]) => rule.firstHarvestMonths))(
    '%s has a first harvest within the sourced ages',
    (name, rule) => {
      const years = getPlantCareProfile(name, rule.plantType)?.yearsToFirstHarvest;
      if (years === undefined) return;
      expect(years * 12).toBeGreaterThanOrEqual(rule.firstHarvestMonths?.min ?? 0);
      expect(years * 12).toBeLessThanOrEqual(rule.firstHarvestMonths?.max ?? 0);
    }
  );
});

describe('usualHarvestSpans', () => {
  const spansOf = (plant_type: PlantType, plant_variety: string): unknown => {
    const rule = getLongCropRule({ plant_type, plant_variety });
    return rule && usualHarvestSpans(rule);
  };

  it('gives the sourced season of a tree', () => {
    expect(spansOf('fruit_tree', 'Mango')).toEqual([[3, 6]]);
  });

  it('counts on from the planting months of a crop lifted once', () => {
    // Planted May-June, lifted 8 to 9 months later.
    expect(spansOf('herb', 'Ginger')).toEqual([[1, 3]]);
    expect(spansOf('vegetable', 'Taro')).toEqual([[10, 2]]);
  });

  it('is null when no source supports one', () => {
    expect(spansOf('fruit_tree', 'Arecanut')).toBeNull();
  });
});

describe('getLongCropPlantingWindows', () => {
  const names = (zoneId: AgroClimaticZoneId, date: Date): string[] =>
    getLongCropPlantingWindows(zoneId, date).map((rule) => rule.plantName);

  it('lists the crops planted this month, soonest to close first', () => {
    // Amla closes with August; mango and guava run to December.
    const august = names('southern', new Date(2026, 7, 10));
    expect(august.indexOf('Amla')).toBeLessThan(august.indexOf('Mango'));
    expect(august).not.toContain('Ginger');
    // Banana, on garden land, runs across the new year.
    expect(names('southern', new Date(2027, 0, 10))).toContain('Banana');
  });

  it('leaves out crops the zone is too dry, too wet or too low for', () => {
    const july = new Date(2026, 6, 10);
    expect(names('southern', july)).not.toContain('Black Pepper');
    expect(names('high_rainfall', july)).toContain('Black Pepper');
    expect(names('high_rainfall', july)).not.toContain('Cardamom');
    expect(names('hilly', july)).toContain('Cardamom');
  });

  it('gives no advice once a source is due a review', () => {
    expect(names('southern', new Date(2029, 7, 10))).toEqual([]);
  });
});

describe('climateSuitsZone', () => {
  it('keeps hill, wet and dry crops to their zones', () => {
    expect(climateSuitsZone('hills', 'hilly')).toBe(true);
    expect(climateSuitsZone('hills', 'high_rainfall')).toBe(false);
    expect(climateSuitsZone('humid', 'high_rainfall')).toBe(true);
    expect(climateSuitsZone('humid', 'southern')).toBe(false);
    expect(climateSuitsZone('dry', 'high_rainfall')).toBe(false);
    expect(climateSuitsZone('dry', 'southern')).toBe(true);
    expect(climateSuitsZone(undefined, 'southern')).toBe(true);
  });
});
