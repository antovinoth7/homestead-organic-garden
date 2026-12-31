/**
 * Pure functions that work out how much of each ingredient a recipe needs, and
 * how to show it.
 */

import type { OrganicInputRecipe } from '@/config/organicInputs';

export interface ScaledIngredient {
  name: string;
  quantity: number;
  unit: string;
  notes?: string;
}

/**
 * The ingredient quantities to show, to the nearest gram or millilitre.
 *
 * @param recipe - The organic input recipe
 * @param landCents - Farm land area in cents (1 cent = 40.47 sqm). It scales a
 *   `land` recipe only; a `batch` recipe keeps the quantities of one batch.
 */
export function scaleRecipe(recipe: OrganicInputRecipe, landCents: number): ScaledIngredient[] {
  const factor = recipe.basis === 'land' ? Math.max(0, landCents) : 1;

  return recipe.ingredients.map((ing) => ({
    name: ing.name,
    quantity: Math.round(ing.baseQty * factor * 1000) / 1000,
    unit: ing.unit,
    notes: ing.notes,
  }));
}

/** Units with a smaller one to use below 1, so 0.02 kg is shown as 20 g. */
const SMALL_UNIT: Record<string, string> = { kg: 'g', L: 'mL' };

/**
 * Format a scaled quantity for display (e.g., "10.5 L", "2 kg", "20 g").
 */
export function formatQuantity(quantity: number, unit: string): string {
  const smallUnit = SMALL_UNIT[unit];
  if (smallUnit && quantity > 0 && quantity < 1) {
    return `${Math.round(quantity * 1000)} ${smallUnit}`;
  }
  const rounded = quantity >= 100 ? Math.round(quantity) : Math.round(quantity * 10) / 10;
  return `${rounded} ${unit}`;
}
