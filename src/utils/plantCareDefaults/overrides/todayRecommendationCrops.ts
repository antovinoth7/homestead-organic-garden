import type { PlantCareProfile } from '@/types/database.types';
import { buildProfileKey } from '@/utils/plantCareDefaults/profileKey';

/**
 * Source-reviewed corrections for crops eligible for the Today seasonal card.
 * These are applied after the historical Kanyakumari-biased shards so the
 * catalog detail and action-specific Today figures share one Tamil Nadu scope.
 */
export const TODAY_RECOMMENDATION_CROP_OVERRIDES: Record<
  string,
  Partial<PlantCareProfile>
> = {
  [buildProfileKey('spinach', 'Amaranthus')]: {
    daysToHarvest: { min: 25, max: 30 },
    growingSeason: 'February–March and July–August',
    waterloggingTolerance: 'low',
  },
  [buildProfileKey('vegetable', 'Beetroot')]: {
    daysToHarvest: { min: 90, max: 100 },
    growingSeason: 'October–December',
    waterloggingTolerance: 'low',
  },
  [buildProfileKey('vegetable', 'Bitter Gourd')]: {
    daysToHarvest: { min: 55, max: 60 },
    spacingCm: 150,
    growingSeason: 'February–March',
    waterloggingTolerance: 'low',
  },
  [buildProfileKey('vegetable', 'Brinjal')]: {
    daysToHarvest: { min: 45, max: 60 },
    spacingCm: 60,
    growingSeason: 'January–February and July–August',
    waterloggingTolerance: 'low',
  },
  [buildProfileKey('vegetable', 'Chilli')]: {
    daysToHarvest: { min: 50, max: 60 },
    spacingCm: 45,
    growingSeason: 'January–February and July–August',
    waterloggingTolerance: 'low',
  },
  [buildProfileKey('vegetable', 'Cluster Beans')]: {
    daysToHarvest: { min: 45, max: 100 },
    spacingCm: 15,
    growingSeason: 'July–August',
    waterloggingTolerance: 'low',
  },
  [buildProfileKey('vegetable', 'Cowpea')]: {
    daysToHarvest: { min: 40, max: 50 },
    spacingCm: 15,
    growingSeason: 'January–February',
    waterloggingTolerance: 'low',
  },
  [buildProfileKey('vegetable', 'Cucumber')]: {
    daysToHarvest: { min: 45, max: 50 },
    growingSeason: 'February–March',
    description: 'Warm-season climbing vegetable grown for crisp fruits; provide support, even moisture, and free drainage.',
    waterloggingTolerance: 'low',
  },
  [buildProfileKey('spinach', 'Fenugreek')]: {
    daysToHarvest: { min: 20, max: 25 },
    growingSeason: 'September–December',
    waterloggingTolerance: 'low',
  },
  [buildProfileKey('vegetable', 'Ladies Finger')]: {
    daysToHarvest: { min: 45, max: 60 },
    growingSeason: 'June–July',
    waterloggingTolerance: 'low',
  },
  [buildProfileKey('vegetable', 'Onion')]: {
    daysToHarvest: { min: 75, max: 80 },
    spacingCm: 10,
    growingSeason: 'June–July and October–November',
    description: 'Bulb vegetable for sunny, well-drained beds; transplant healthy seedlings without burying the neck.',
    waterloggingTolerance: 'low',
  },
  [buildProfileKey('vegetable', 'Radish')]: {
    daysToHarvest: { min: 45, max: 60 },
    spacingCm: 10,
    growingSeason: 'Year-round in a managed home garden',
    description: 'Fast root vegetable for loose, stone-free soil; steady moisture reduces tough or split roots.',
    waterloggingTolerance: 'low',
  },
  [buildProfileKey('vegetable', 'Tomato')]: {
    daysToHarvest: { min: 60, max: 65 },
    spacingCm: 45,
    growingSeason: 'December–January and June–July',
    waterloggingTolerance: 'low',
  },
  [buildProfileKey('spinach', 'Palak')]: {
    waterRequirement: 'medium',
    wateringFrequencyDays: 2,
    fertilisingFrequencyDays: 21,
    pruningFrequencyDays: 14,
    sunlight: 'partial_sun',
    soilType: 'garden_soil',
    preferredFertiliser: 'compost',
    initialGrowthStage: 'seedling',
    scientificName: 'Beta vulgaris var. bengalensis',
    taxonomicFamily: 'Amaranthaceae',
    lifecycle: 'annual',
    tamilName: 'பாலக் கீரை',
    description: 
      'Leafy beet, a close relative of beetroot rather than true spinach. Cut the first leaves about a month after sowing, then keep picking for up to three months.',
    daysToHarvest: { min: 30, max: 30 },
    heightCm: { min: 20, max: 30 },
    spacingCm: 10,
    rowSpacingCm: 20,
    plantingDepthCm: 1.5,
    growingSeason: 'September–October',
    growthStageDurations: { seedling: 10, vegetative: 20, mature: 60 },
    germinationDays: { min: 7, max: 14 },
    germinationTempC: { min: 10, max: 25 },
    soilPhRange: { min: 6, max: 7.5 },
    heatTolerance: 'low',
    droughtTolerance: 'low',
    waterloggingTolerance: 'low',
    petToxicity: false,
    feedingIntensity: 'medium',
  },
};
