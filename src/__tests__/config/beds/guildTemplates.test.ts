import { GUILD_TEMPLATES, RENAMED_TEMPLATE_ROWS } from '@/config/beds/guildTemplates';
import { PLANT_CATALOG_ENTRIES } from '@/config/plantCatalog';
import type { PlantCatalogEntry } from '@/config/plantCatalog';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';

const rows = Object.values(GUILD_TEMPLATES).flatMap((template) =>
  template.plant_rows.map((row) => [`${template.type}: ${row.name}`, row] as const)
);
const entryFor = (name: string): PlantCatalogEntry | undefined =>
  PLANT_CATALOG_ENTRIES.find((entry) => entry.name === name);

// A plant added from a template is saved under the row's name, and its watering,
// feeding and harvest are looked up by that name.
describe('bed template rows', () => {
  it.each(rows)('%s is a catalog plant with a care profile', (_label, row) => {
    const entry = entryFor(row.name);
    expect(entry).toBeDefined();
    expect(getPlantCareProfile(row.name, entry?.plantType)).not.toBeNull();
    expect(row.crop_family).toBe(entry?.cropFamily);
  });

  it.each(rows)('%s names only catalog plants as companions', (_label, row) => {
    expect(row.companion_plants.filter((name) => !entryFor(name))).toEqual([]);
  });

  it.each(rows.filter(([, row]) => row.days_to_harvest !== undefined))(
    '%s is ready when its catalog page says',
    (_label, row) => {
      const range = getPlantCareProfile(row.name, entryFor(row.name)?.plantType)?.daysToHarvest;
      expect(range).toBeDefined();
      expect(row.days_to_harvest).toBeGreaterThanOrEqual(range?.min ?? Infinity);
      expect(row.days_to_harvest).toBeLessThanOrEqual(range?.max ?? 0);
    }
  );

  it('points every old row name at a catalog plant', () => {
    for (const [old, name] of Object.entries(RENAMED_TEMPLATE_ROWS)) {
      expect(entryFor(old)).toBeUndefined();
      expect(entryFor(name)).toBeDefined();
    }
  });
});
