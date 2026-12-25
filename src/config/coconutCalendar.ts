/**
 * Coconut work, month by month, for a Tamil Nadu garden.
 *
 * Months follow TNAU's organic package of practices for coconut
 *   https://agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf
 * except two from its crop protection pages: the rhinoceros beetle peak
 *   https://agritech.tnau.ac.in/crop_protection/coconut/crop_prot_crop_insect_oil_coconut_1.html
 * and the month to start releasing *Goniozus*
 *   https://agritech.tnau.ac.in/crop_protection/coconut/crop_prot_crop_insect_oil_coconut_4.html
 *
 * The palm page lists only the jobs that apply to the palm on screen, so a job
 * says when it is for bearing, irrigated or rainfed palms alone.
 */
export interface CoconutMonthlyJob {
  /** Calendar months, 1 = January. */
  months: readonly number[];
  text: string;
  bearingOnly?: boolean;
  /** Omitted when the job is the same with or without irrigation. */
  water?: 'irrigated' | 'rainfed';
}

export const COCONUT_MONTHLY_JOBS: readonly CoconutMonthlyJob[] = [
  // ── Manure ────────────────────────────────────────────────────────────────
  {
    months: [2, 3, 4, 5, 8, 9, 12],
    text: 'Give one of the 3–4 equal rounds of manure.',
    water: 'irrigated',
  },
  {
    months: [4, 5, 6],
    text: 'Give the first third of the year’s manure as the early rains start.',
    water: 'rainfed',
  },
  {
    months: [9, 10],
    text: 'Give the other two thirds of the year’s manure.',
    water: 'rainfed',
  },
  {
    months: [4, 5],
    text: 'Spread 1 kg of dolomite or lime in the basin of a grown tree.',
  },
  {
    months: [8, 9],
    text: 'If you used lime, not dolomite, give a grown tree 500 g of magnesium sulphate.',
  },
  {
    months: [4, 5],
    text: 'Sow sunn hemp or cowpea in the basin as green manure.',
  },
  {
    months: [8, 9],
    text: 'Cut the green manure and dig it into the basin.',
  },

  // ── Water and soil ────────────────────────────────────────────────────────
  {
    months: [2, 3],
    text: 'Paint the trunk, once there is one, with lime solution up to 2–3 m to cut heat stress.',
  },
  {
    months: [2, 3, 4, 5],
    text: 'Keep summer watering regular. Stopping part-way sets the tree back.',
    water: 'irrigated',
  },
  {
    months: [6],
    text: 'Once the monsoon sets in, open a basin 10 cm deep, reaching 2 m out from a grown tree.',
  },
  {
    months: [6, 7, 8, 9],
    text: 'Drain standing water, and look for a pale or loose spear leaf, the first sign of bud rot.',
  },
  {
    months: [10, 11],
    text: 'Mulch the basin with green or dry leaves as the rains end.',
  },
  {
    months: [10, 11],
    text: 'Bury husks, hollow side up, in a trench 2 m from the trunk. They help hold water for 5–7 years.',
  },

  // ── Crown and pests ───────────────────────────────────────────────────────
  {
    months: [4, 5, 9, 10],
    text: 'Fill the top 2–3 leaf axils with 250 g neem cake and an equal amount of sand, against rhinoceros beetle.',
  },
  {
    months: [5, 11],
    text: 'Clean the crown, once before the rains and once after them.',
  },
  {
    months: [6, 7, 8, 9],
    text: 'Hook out rhinoceros beetles. Their numbers peak now.',
  },
  {
    months: [1, 3, 4, 8, 9, 12],
    text: 'If nuts show brown scars from eriophyid mite, spray the young bunches once with neem.',
    bearingOnly: true,
  },
  {
    months: [1, 2, 3],
    text: 'If leaf-eating caterpillars were seen, release Goniozus wasps from January, and burn the first affected leaves as summer starts.',
  },
];

/** Jobs due in `month` (1-12) for a palm of this age and water supply. */
export function coconutJobsForMonth(
  month: number,
  palm: { bearing: boolean; irrigated: boolean }
): string[] {
  const water = palm.irrigated ? 'irrigated' : 'rainfed';
  return COCONUT_MONTHLY_JOBS.filter(
    (job) =>
      job.months.includes(month) &&
      (!job.bearingOnly || palm.bearing) &&
      (job.water === undefined || job.water === water)
  ).map((job) => job.text);
}
