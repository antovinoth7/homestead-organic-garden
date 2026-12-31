import { scaleRecipe, formatQuantity } from '@/utils/recipeQuantityEngine';
import { getRecipeById } from '@/config/organicInputs/recipes';

describe('Recipe Quantity Engine', () => {
  const jeevamrutha = getRecipeById('jeevamrutha')!;

  const amount = (cents: number, name: string): string => {
    const found = scaleRecipe(jeevamrutha, cents).find((i) => i.name === name)!;
    return formatQuantity(found.quantity, found.unit);
  };

  describe('scaleRecipe', () => {
    // MANAGE and NITI Aayog give these for one acre, which is 100 cents.
    it('gives the published amounts for an acre', () => {
      expect(amount(100, 'Desi cow dung')).toBe('10 kg');
      expect(amount(100, 'Desi cow urine')).toBe('10 L');
      expect(amount(100, 'Jaggery')).toBe('2 kg');
      expect(amount(100, 'Pulse flour (besan)')).toBe('2 kg');
      expect(amount(100, 'Water')).toBe('200 L');
    });

    it('scales down in proportion', () => {
      expect(amount(10, 'Desi cow dung')).toBe('1 kg');
      expect(amount(10, 'Water')).toBe('20 L');
    });

    it('never rounds an ingredient away on one cent', () => {
      expect(amount(1, 'Jaggery')).toBe('20 g');
      expect(amount(1, 'Desi cow urine')).toBe('100 mL');
      for (const ing of scaleRecipe(jeevamrutha, 1)) expect(ing.quantity).toBeGreaterThan(0);
    });

    it.each([0, -5])('treats %d cents as no land', (cents) => {
      for (const ing of scaleRecipe(jeevamrutha, cents)) expect(ing.quantity).toBe(0);
    });

    it.each(['beejamrutha', 'panchagavya', 'vermiwash'])('keeps %s as one batch', (id) => {
      const recipe = getRecipeById(id)!;
      expect(scaleRecipe(recipe, 1)).toEqual(scaleRecipe(recipe, 100));
      expect(scaleRecipe(recipe, 100).map((i) => i.quantity)).toEqual(
        recipe.ingredients.map((i) => i.baseQty)
      );
    });
  });

  describe('formatQuantity', () => {
    it('formats integer quantities', () => {
      expect(formatQuantity(10, 'kg')).toBe('10 kg');
    });

    it('formats decimal quantities with one decimal place', () => {
      expect(formatQuantity(2.5, 'L')).toBe('2.5 L');
    });

    it('formats large quantities as rounded integers', () => {
      expect(formatQuantity(150.7, 'L')).toBe('151 L');
    });

    it('uses the smaller unit below 1 kg or 1 L', () => {
      expect(formatQuantity(0.005, 'kg')).toBe('5 g');
      expect(formatQuantity(0.1, 'L')).toBe('100 mL');
    });

    it('drops a trailing zero after rounding', () => {
      expect(formatQuantity(1.02, 'kg')).toBe('1 kg');
    });

    it('formats zero', () => {
      expect(formatQuantity(0, 'kg')).toBe('0 kg');
    });
  });
});
