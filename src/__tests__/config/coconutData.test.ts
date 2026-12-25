import { COCONUT_CULTIVARS, COCONUT_PALM_TYPES } from '@/config/coconutCultivars';
import { COCONUT_MONTHLY_JOBS, coconutJobsForMonth } from '@/config/coconutCalendar';
import { COCONUT_NUTRIENT_DEFICIENCIES } from '@/config/coconutNutrients';
import { getAllDiseases, getDiseaseByName } from '@/config/diseases';
import { getAllPests, getPestByName } from '@/config/pests';
import { COCONUT_TREE_ENTRIES } from '@/config/plantCatalog/entries/coconutTrees';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';
import { DEFAULT_PROFILES_BY_TYPE } from '@/utils/plantCareDefaults/typeDefaults';
import { getCommonDiseases, getCommonPests, getGroupedTreatments } from '@/utils/plantHelpers';

describe('coconut cultivars', () => {
  const catalogVarieties = COCONUT_TREE_ENTRIES.flatMap((entry) => entry.varieties ?? []);

  // A variety without a row silently falls back to tall-palm ages.
  it('has one row for every variety the catalog offers, and no others', () => {
    expect(COCONUT_CULTIVARS.map((c) => c.name).sort()).toEqual([...catalogVarieties].sort());
  });

  it('cites a source and gives sane figures on every row', () => {
    for (const cultivar of COCONUT_CULTIVARS) {
      expect(cultivar.sourceUrl).toMatch(/^https:\/\//);
      expect(cultivar.floweringMonths).toBeGreaterThanOrEqual(29);
      expect(cultivar.floweringMonths).toBeLessThanOrEqual(72);
      if (cultivar.nutsPerYear) {
        expect(cultivar.nutsPerYear.min).toBeLessThanOrEqual(cultivar.nutsPerYear.max);
      }
    }
  });

  // The picker shows two lines of it, and its search finds "Tamil Nadu" in it.
  it('says where every variety comes from, briefly and place first', () => {
    for (const { name, origin } of COCONUT_CULTIVARS) {
      expect(origin.length).toBeGreaterThan(0);
      expect(origin.length).toBeLessThanOrEqual(90);
      if (/^(VPM|VHC|ALR) /.test(name)) expect(origin).toMatch(/^Tamil Nadu \(TNAU /);
      if (/^Kalpa/.test(name)) expect(origin).toMatch(/^Kerala \(CPCRI/);
    }
  });

  it('gives no two cultivars the same name or alias', () => {
    const names = COCONUT_CULTIVARS.flatMap((c) => [c.name, ...(c.aliases ?? [])]).map((name) =>
      name.toLowerCase()
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it('orders the palm types by how soon they flower', () => {
    const { dwarf, hybrid, tall } = COCONUT_PALM_TYPES;
    expect(dwarf.floweringMonths).toBeLessThan(hybrid.floweringMonths);
    expect(hybrid.floweringMonths).toBeLessThan(tall.floweringMonths);
  });
});

describe('coconut care figures', () => {
  // Two different sets used to compete for the same form fields.
  it('are the same in the Coconut profile and the type default', () => {
    const profile = getPlantCareProfile('Coconut', 'coconut_tree');
    const fallback = DEFAULT_PROFILES_BY_TYPE.coconut_tree;
    for (const figures of [profile, fallback]) {
      expect(figures).toMatchObject({
        wateringFrequencyDays: 8,
        establishmentWateringFrequencyDays: 7,
        establishmentYears: 2,
        fertilisingFrequencyDays: 90,
        pruningFrequencyDays: 180,
      });
    }
  });
});

describe('coconut pests and diseases', () => {
  const namesHitting = (entries: { name: string; plantsAffected: string[] }[]): string[] =>
    entries.filter((e) => e.plantsAffected.includes('Coconut')).map((e) => e.name);

  it('lists every record that names coconut in the coconut guide, and nothing else', () => {
    expect([...getCommonPests('coconut_tree', 'Coconut')].sort()).toEqual(
      namesHitting(getAllPests()).sort()
    );
    expect([...getCommonDiseases('coconut_tree', 'Coconut')].sort()).toEqual(
      namesHitting(getAllDiseases()).sort()
    );
  });

  it('offers treatments for every one of them', () => {
    for (const name of getCommonPests('coconut_tree', 'Coconut')) {
      expect(getGroupedTreatments(name, 'pest').length).toBeGreaterThan(0);
    }
    for (const name of getCommonDiseases('coconut_tree', 'Coconut')) {
      expect(getGroupedTreatments(name, 'disease').length).toBeGreaterThan(0);
    }
  });

  it('still opens the mite entry for old journal records of "Coconut Mite"', () => {
    expect(getPestByName('Coconut Mite')?.id).toBe('eriophyid_mite');
    expect(getGroupedTreatments('Coconut Mite', 'pest')).toEqual(
      getGroupedTreatments('Eriophyid Mite', 'pest')
    );
  });

  // Trunk wounds let red palm weevil in, so no entry may ask for one.
  it('never advises drilling or injecting the trunk', () => {
    const records = [...getAllPests(), ...getAllDiseases()].filter((e) =>
      e.plantsAffected.includes('Coconut')
    );
    for (const record of records) {
      const steps = record.organicTreatments.map((t) => `${t.name} ${t.howToApply}`).join(' ');
      expect(steps).not.toMatch(/\bdrill|\binject|\bauger/i);
    }
  });

  it('mixes Bordeaux at 1%, and the paste at 10%', () => {
    const steps =
      getDiseaseByName('Bud Rot')?.organicTreatments.map((t) => t.howToApply ?? '') ?? [];
    expect(steps.some((s) => /For 10 litres of 1% mixture: dissolve 100 g/.test(s))).toBe(true);
    expect(steps.some((s) => /For 1 litre of paste: dissolve 100 g/.test(s))).toBe(true);
  });
});

describe('coconut calendar', () => {
  const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  it('uses real months and has work for an irrigated bearing palm in each', () => {
    for (const job of COCONUT_MONTHLY_JOBS) {
      expect(job.months.every((month) => MONTHS.includes(month))).toBe(true);
    }
    for (const month of MONTHS) {
      expect(coconutJobsForMonth(month, { bearing: true, irrigated: true })).not.toEqual([]);
    }
  });

  it('gives irrigated and rainfed palms their own manure rounds', () => {
    const manure = (irrigated: boolean): number[] =>
      MONTHS.filter((month) =>
        coconutJobsForMonth(month, { bearing: true, irrigated }).some((job) =>
          /year’s manure|rounds of manure/.test(job)
        )
      );
    expect(manure(true)).toEqual([2, 3, 4, 5, 8, 9, 12]);
    expect(manure(false)).toEqual([4, 5, 6, 9, 10]);
  });
});

describe('coconut nutrient guide', () => {
  it('has symptoms and a correction for each nutrient', () => {
    for (const deficiency of COCONUT_NUTRIENT_DEFICIENCIES) {
      expect(deficiency.symptoms.length).toBeGreaterThan(0);
      expect(deficiency.organicCorrection.length).toBeGreaterThan(0);
    }
  });
});
