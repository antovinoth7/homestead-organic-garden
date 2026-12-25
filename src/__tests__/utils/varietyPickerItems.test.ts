import { COCONUT_TREE_ENTRIES } from '@/config/plantCatalog/entries/coconutTrees';
import { buildVarietyPickerItems, CUSTOM_VARIETY_VALUE } from '@/utils/varietyPickerItems';

describe('buildVarietyPickerItems', () => {
  it('keeps the blank row first and the type-it-yourself row last', () => {
    const items = buildVarietyPickerItems(['PKM 1'], 'vegetable');
    expect(items).toEqual([
      { label: 'Select variety (optional)', value: '' },
      { label: 'PKM 1', value: 'PKM 1' },
      { label: 'Other (enter manually)', value: CUSTOM_VARIETY_VALUE },
    ]);
  });

  it('says where each coconut variety comes from', () => {
    const varieties = COCONUT_TREE_ENTRIES.flatMap((entry) => entry.varieties ?? []);
    const rows = buildVarietyPickerItems(varieties, 'coconut_tree').slice(1, -1);
    expect(rows.map((row) => row.value)).toEqual(varieties);
    expect(rows.every((row) => !!row.description)).toBe(true);

    const fromTamilNadu = rows.filter((row) => row.description?.startsWith('Tamil Nadu'));
    expect(fromTamilNadu.map((row) => row.value)).toEqual([
      'Arasampatti Tall',
      'ALR 2',
      'ALR 4',
      'VPM 3',
      'VPM 4',
      'VPM 6',
      'ALR 3',
      'VHC 1',
      'VHC 2',
      'VHC 3',
      'VPM 5',
    ]);
  });

  it('leaves a coconut variety it does not know without a line', () => {
    const [, own] = buildVarietyPickerItems(['Grandfather’s palm'], 'coconut_tree');
    expect(own).toEqual({ label: 'Grandfather’s palm', value: 'Grandfather’s palm' });
  });
});
