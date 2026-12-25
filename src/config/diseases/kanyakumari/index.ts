/**
 * Disease reference data for the Kanyakumari / High Rainfall agro-climatic zone.
 *
 * The only copy of this data: the reference screens show these records and the
 * journal's suggested treatments are read from them. Which of them a plant's
 * guide lists comes from TAMIL_NADU_COMMON_PESTS_DISEASES and
 * TAMIL_NADU_CROP_SPECIFIC_ISSUES in plantHelpers.ts.
 */

import type { DiseaseEntry } from '@/types/database.types';

import { BACTERIAL_DISEASES } from './bacterial';
import { FUNGAL_DISEASES_1 } from './fungal1';
import { FUNGAL_DISEASES_2 } from './fungal2';
import { PHYSIOLOGICAL_DISEASES } from './physiological';
import { VIRAL_DISEASES } from './viral';

export const KANYAKUMARI_DISEASES: DiseaseEntry[] = [
  ...FUNGAL_DISEASES_1,
  ...FUNGAL_DISEASES_2,
  ...BACTERIAL_DISEASES,
  ...VIRAL_DISEASES,
  ...PHYSIOLOGICAL_DISEASES,
];
