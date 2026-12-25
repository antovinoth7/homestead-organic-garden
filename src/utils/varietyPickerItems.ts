import type { PlantType } from '@/types/database.types';
import { resolveCoconutPalm } from '@/utils/coconutCare';

/** The picker value that switches the form to typing a variety by hand. */
export const CUSTOM_VARIETY_VALUE = '__custom__';

export interface VarietyPickerItem {
  label: string;
  value: string;
  /** Second line in the picker; its search reads this too. */
  description?: string;
}

/**
 * Rows for the variety dropdown on the add and edit forms. Coconut varieties
 * say where they come from, which is what a grower choosing between a Tamil
 * Nadu and a Kerala release needs. A variety the grower added has no such line.
 */
export function buildVarietyPickerItems(
  varieties: readonly string[],
  plantType: PlantType
): VarietyPickerItem[] {
  return [
    { label: 'Select variety (optional)', value: '' },
    ...varieties.map((name) => {
      const origin = plantType === 'coconut_tree' ? resolveCoconutPalm(name).origin : null;
      return origin
        ? { label: name, value: name, description: origin }
        : { label: name, value: name };
    }),
    { label: 'Other (enter manually)', value: CUSTOM_VARIETY_VALUE },
  ];
}
