import { LONG_CROP_RULES } from '@/config/longCropCalendar';
import type { AgroClimaticZoneId } from '@/config/zones';
import type { LongCropRecommendation } from '@/types/database.types';
import { formatSpacingFigure } from '@/utils/growSpecFormat';
import { getLongCropTiles } from '@/utils/longCropTiles';

const tile = (
  name: string,
  date: Date,
  zoneId: AgroClimaticZoneId = 'high_rainfall'
): LongCropRecommendation | undefined =>
  getLongCropTiles(zoneId, date).find((item) => item.label === name);

describe('getLongCropTiles', () => {
  const july = new Date(2027, 6, 10);
  const may = new Date(2027, 4, 10);

  it('states the wait in years for a tree and in months for a crop lifted once', () => {
    expect(tile('Guava', july)?.firstHarvest).toBe('2–3 years');
    expect(tile('Cashew', july)?.firstHarvest).toBe('3 years');
    expect(tile('Ginger', may)?.firstHarvest).toBe('8–9 months');
    expect(tile('Turmeric', may)?.firstHarvest).toBe('9 months');
    expect(tile('Pineapple', july)?.firstHarvest).toBe('18–24 months');
  });

  it('says nothing about a first harvest no source dates', () => {
    expect(tile('Mango', july)).toMatchObject({ firstHarvest: null, spacingLabel: '7–10 m apart' });
  });

  it('marks the last month to plant', () => {
    expect(tile('Mangosteen', july)?.closing).toBe(true);
    expect(tile('Guava', july)?.closing).toBe(false);
    // Garden-land banana runs from November to May.
    expect(tile('Banana', new Date(2027, 0, 10))?.closing).toBe(false);
    expect(tile('Banana', may)?.closing).toBe(true);
  });

  it('carries what the planting months depend on', () => {
    expect(tile('Tapioca', new Date(2027, 3, 10))?.plantingNote).toContain('rain-fed');
    expect(tile('Guava', july)?.plantingNote).toBeNull();
  });

  it('offers nothing once the source is due a review', () => {
    expect(getLongCropTiles('high_rainfall', new Date(2029, 6, 10))).toEqual([]);
  });

  it('has a spacing a tile can shorten for every crop it can suggest', () => {
    for (const rule of LONG_CROP_RULES.filter((item) => item.plantingSpans)) {
      expect([rule.plantName, formatSpacingFigure(null, rule.spacing ?? null)]).toEqual([
        rule.plantName,
        expect.stringMatching(/^⇄[\d.–]+ c?m$/),
      ]);
    }
  });
});
