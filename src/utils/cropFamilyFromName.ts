import { PLANT_CATALOG_ENTRIES } from '@/config/plantCatalog';
import { RENAMED_TEMPLATE_ROWS } from '@/config/beds/guildTemplates';
import { getCanonicalPlantKey, toLookupKey } from '@/utils/plantAliases';
import type { CropFamily } from '@/types/database.types';

/**
 * Crop family for a plant name, used for rotation tracking and for the family
 * stamped onto a `Plant` when a wizard placeholder is persisted.
 *
 * This used to scan guild templates only, which meant a family existed solely
 * for the handful of plants some template happened to mention — 101 of the 128
 * catalog rows answered null, including Onion, Garlic, Cabbage, Potato and
 * Cucumber. The rotation filter in `bedPlantCatalog.ts` therefore did nothing
 * for them, silently.
 *
 * The catalog record is now the source. Plants saved from a bed template before
 * its rows took catalog names are looked up under the new name.
 */
const CATALOG_FAMILIES = new Map<string, CropFamily>();
for (const entry of PLANT_CATALOG_ENTRIES) {
  if (entry.cropFamily) CATALOG_FAMILIES.set(toLookupKey(entry.name), entry.cropFamily);
}

const RENAMED_ROWS = new Map<string, string>(
  Object.entries(RENAMED_TEMPLATE_ROWS).map(([old, name]) => [toLookupKey(old), toLookupKey(name)])
);

export function cropFamilyFromName(name: string): CropFamily | null {
  const target = toLookupKey(name);
  if (!target) return null;

  const direct = CATALOG_FAMILIES.get(target);
  if (direct !== undefined) return direct;

  // Resolves alternative spellings onto the row that owns the family, so a
  // plant stored as "Okra" answers the same as "Ladies Finger".
  const canonical = getCanonicalPlantKey(name);
  if (canonical) {
    const viaAlias = CATALOG_FAMILIES.get(canonical);
    if (viaAlias !== undefined) return viaAlias;
  }

  const renamed = RENAMED_ROWS.get(target);
  return renamed ? (CATALOG_FAMILIES.get(renamed) ?? null) : null;
}
