/**
 * Pest reference data for the Kanyakumari / High Rainfall agro-climatic zone.
 *
 * The only copy of this data: the reference screens show these records and the
 * journal's suggested treatments are read from them. Which of them a plant's
 * guide lists comes from TAMIL_NADU_COMMON_PESTS_DISEASES and
 * TAMIL_NADU_CROP_SPECIFIC_ISSUES in plantHelpers.ts.
 */

import type { PestEntry } from '@/types/database.types';

import { BEETLE_WEEVIL_PESTS } from './beetlesWeevils';
import { BORER_LARVAE_PESTS } from './borersLarvae';
import { MITE_PESTS } from './mites';
import { OTHER_PESTS } from './other';
import { SAP_SUCKING_PESTS } from './sapSucking';

export const KANYAKUMARI_PESTS: PestEntry[] = [
  ...SAP_SUCKING_PESTS,
  ...MITE_PESTS,
  ...BORER_LARVAE_PESTS,
  ...BEETLE_WEEVIL_PESTS,
  ...OTHER_PESTS,
];
