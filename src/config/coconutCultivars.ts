import type { NumericRange } from '@/types/database.types';

/**
 * When each coconut variety starts to flower, and how many nuts it gives.
 *
 * One figure for every palm is wrong by years: a Chowghat Orange Dwarf flowers
 * at three, a West Coast Tall at six. Growth stages, harvest reminders and the
 * yield line on the palm page all read their timing from this table.
 *
 * Every row carries the page its figures came from. Where a source gives a
 * range, `floweringMonths` is the early end, so a reminder is never late.
 * Where sources disagree or are silent on yield, `nutsPerYear` is left out and
 * the page shows no figure rather than an unsupported one.
 *
 * Pure data, no imports beyond types: the reference scripts load it under tsx.
 */

export type CoconutPalmType = 'tall' | 'dwarf' | 'hybrid';

/** Published timing and yield, shared by a named variety and a palm type. */
export interface CoconutFigures {
  /** Months from planting to the first flower bunch. */
  floweringMonths: number;
  /** Nuts per palm per year. Omitted when no source settles it. */
  nutsPerYear?: NumericRange;
  /** The conditions `nutsPerYear` was measured under. */
  yieldBasis?: string;
}

export interface CoconutCultivar extends CoconutFigures {
  /** Spelled as in the plant catalog. */
  name: string;
  palmType: CoconutPalmType;
  /**
   * Where the variety comes from, place first: who released it, when, and from
   * which palms. Shown under the name in the variety picker, whose search reads
   * it, so "Tamil Nadu" finds the state's own varieties.
   */
  origin: string;
  /** Replaces the palm type's label where the type alone would mislead. */
  typeLabel?: string;
  /** Other names a grower may type: abbreviations and selection names. */
  aliases?: string[];
  /** What to know before planting or caring for this variety. */
  note?: string;
  sourceUrl: string;
}

const CPCRI_BULLETIN_87 =
  'https://cpcri.gov.in/filemgr/webfs/publication/CPCRI_Tech_Bull_No_87.pdf';
const CPCRI_VARIETIES = 'https://cpcri.gov.in/page/article/Coconut_Varieties';
const TNAU_COCONUT = 'https://agritech.tnau.ac.in/agriculture/oilseeds_coconut.html';
const TNAU_VARIETY_PAGES = 'https://agritech.tnau.ac.in/horticulture/coconut_varieties/';
const TNAU_VEPPANKULAM = 'https://tnau.ac.in/site/research-crs-veppankulam/?p=15';
const TNAU_ALIYAR_NAGAR = 'https://tnau.ac.in/site/crs-aliyarnagar/varieties-released/';
const ALR_3_PAPER = 'https://doi.org/10.29321/MAJ.10.000484';
const TNAU_RELEASES_2024 =
  'https://agritech.tnau.ac.in/pdf/TNAU-SVRC%202024-Salient%20Features%20of%20Crop%20Varieties%20(ENGLISH)-03.02.2024.pdf';

/** A palm type's own figures, for a palm whose variety is not in the table. */
export interface CoconutPalmTypeInfo extends CoconutFigures {
  label: string;
}

/**
 * Yields are TNAU's per-type averages, from its harvest page
 * (agritech.tnau.ac.in/expert_system/coconut/coconut/coconut_harvest_postharvest.html).
 * Flowering ages are CPCRI Bulletin 87's: West Coast Tall "6-7 years", Chowghat
 * Orange Dwarf "3-4 years", Kera Sankara "by the fourth year".
 */
export const COCONUT_PALM_TYPES: Record<CoconutPalmType, CoconutPalmTypeInfo> = {
  tall: {
    label: 'Tall coconut tree',
    floweringMonths: 72,
    nutsPerYear: { min: 80, max: 100 },
    yieldBasis: 'tall types in general',
  },
  dwarf: {
    label: 'Dwarf coconut tree',
    floweringMonths: 36,
    nutsPerYear: { min: 70, max: 80 },
    yieldBasis: 'dwarf types in general',
  },
  hybrid: {
    label: 'Hybrid coconut tree',
    floweringMonths: 48,
    nutsPerYear: { min: 100, max: 130 },
    yieldBasis: 'hybrid types in general',
  },
};

export const COCONUT_CULTIVARS: readonly CoconutCultivar[] = [
  // ── Tall ──────────────────────────────────────────────────────────────────
  {
    name: 'West Coast Tall',
    palmType: 'tall',
    origin: 'West coast of India',
    aliases: ['WCT', 'Kera Keralam'],
    // "normally come to bearing in about 6-7 years, under rainfed conditions";
    // within four years has been recorded with irrigation and full sun.
    floweringMonths: 72,
    nutsPerYear: { min: 80, max: 80 },
    yieldBasis: 'rainfed',
    note: 'Fairly drought tolerant. With irrigation and full sun it can flower within four years.',
    sourceUrl: CPCRI_BULLETIN_87,
  },
  {
    // The flowering age is from TNAU's VPM 4 page: "58 months, against 72
    // months in ECT". Bearing at "6 to 8 years" on this one agrees.
    name: 'East Coast Tall',
    palmType: 'tall',
    origin: 'Coastal Tamil Nadu and Andhra Pradesh',
    aliases: ['ECT'],
    floweringMonths: 72,
    nutsPerYear: { min: 70, max: 70 },
    sourceUrl: `${TNAU_VARIETY_PAGES}coconut_tall_eastcoast.html`,
  },
  {
    // Figures are for Kalpatharu, CPCRI's selection from this variety.
    name: 'Tiptur Tall',
    palmType: 'tall',
    origin: 'Karnataka',
    aliases: ['TPT', 'Kalpatharu'],
    floweringMonths: 72,
    nutsPerYear: { min: 117, max: 117 },
    yieldBasis: 'rainfed, Kalpatharu selection',
    note: 'Fairly drought tolerant. Well suited to ball copra.',
    sourceUrl: CPCRI_BULLETIN_87,
  },
  {
    // Figures are for ALR (CN) 1, TNAU's selection from this variety.
    name: 'Arasampatti Tall',
    palmType: 'tall',
    origin: 'Tamil Nadu (Dharmapuri district)',
    aliases: ['ALR 1', 'ALR (CN) 1', 'Aliyar Nagar 1'],
    floweringMonths: 48,
    nutsPerYear: { min: 126, max: 126 },
    yieldBasis: 'ALR (CN) 1 selection',
    sourceUrl: TNAU_COCONUT,
  },
  {
    // Nuts are the Aliyar Nagar station's own figure; TNAU's plantation crops
    // page says 140. That page is the one with an age: "Nut bearing in 5½
    // years", which is flowers at 4½, as its five years is for ALR 1.
    name: 'ALR 2',
    palmType: 'tall',
    origin: 'Tamil Nadu (TNAU Aliyar Nagar, 2010), selected from Tiptur Tall',
    aliases: ['ALR (CN) 2', 'Aliyar Nagar 2'],
    floweringMonths: 54,
    nutsPerYear: { min: 109, max: 109 },
    note: 'Drought tolerant, so growers choose it where water is short.',
    sourceUrl: TNAU_ALIYAR_NAGAR,
  },
  {
    // The station gives "flowering in 56 months and harvest in 67 months".
    name: 'ALR 4',
    palmType: 'tall',
    origin: 'Tamil Nadu (TNAU Aliyar Nagar, 2025), selected at Madhusudhanapuram, Kanyakumari',
    aliases: ['ALR (CN) 4', 'Aliyar Nagar 4'],
    floweringMonths: 56,
    nutsPerYear: { min: 137, max: 137 },
    note: 'Suits tender coconuts and copra. TNAU found few rhinoceros beetles, rugose whiteflies or eriophyid mites on it.',
    sourceUrl: TNAU_ALIYAR_NAGAR,
  },
  {
    // Collected at Kulasekharam, Kanyakumari district. Sold as a green dwarf
    // there, but CPCRI describes the selection as a tall palm.
    name: 'Kalpa Haritha',
    palmType: 'tall',
    origin: 'Kerala (CPCRI), selected from coconut trees of Kulasekharam, Kanyakumari',
    aliases: ['Kulasekharam Green'],
    floweringMonths: 45,
    nutsPerYear: { min: 118, max: 118 },
    yieldBasis: 'rainfed',
    note: 'Takes less damage from eriophyid mite.',
    sourceUrl: CPCRI_BULLETIN_87,
  },
  {
    name: 'VPM 3',
    palmType: 'tall',
    origin: 'Tamil Nadu (TNAU Veppankulam, 1994), selected from an Andaman tall',
    aliases: ['Andaman Ordinary'],
    floweringMonths: 63,
    nutsPerYear: { min: 92, max: 92 },
    sourceUrl: TNAU_COCONUT,
  },
  {
    // Flowering is from TNAU's VPM 4 page. Nuts are the Veppankulam station's
    // 140; that page has 152, and the lower one promises less.
    name: 'VPM 4',
    palmType: 'tall',
    origin: 'Tamil Nadu (TNAU Veppankulam, 2009), selected from West Coast Tall',
    aliases: ['VPM 4 (WCT)'],
    floweringMonths: 58,
    nutsPerYear: { min: 140, max: 140 },
    note: 'Suits both rainfed and irrigated land.',
    sourceUrl: TNAU_VEPPANKULAM,
  },
  {
    // TNAU gives no flowering age, so this carries the tall palms' one.
    name: 'VPM 6',
    palmType: 'tall',
    origin: 'Tamil Nadu (TNAU Veppankulam, 2023), selected from Adirampattinam coconut trees',
    floweringMonths: 72,
    nutsPerYear: { min: 120, max: 173 },
    note: 'Moderately resistant to Thanjavur wilt and leaf spot. TNAU gives no flowering age, so the dates here are for tall types in general.',
    sourceUrl: TNAU_RELEASES_2024,
  },
  {
    name: 'Kalparaksha',
    palmType: 'tall',
    origin: 'Kerala (CPCRI Kayamkulam), selected from Malayan Green Dwarf',
    typeLabel: 'Semi-tall coconut tree',
    floweringMonths: 55,
    nutsPerYear: { min: 88, max: 88 },
    yieldBasis: 'in root wilt areas',
    note: 'Resists root wilt. Watch closely for red palm weevil.',
    sourceUrl: CPCRI_BULLETIN_87,
  },
  {
    // The only flowering age found is a Sri Lankan review's 5-6 years. No
    // Indian source gives a yield, so none is shown.
    name: 'King Coconut',
    palmType: 'tall',
    origin: 'Sri Lanka',
    typeLabel: 'King coconut',
    aliases: ['Thembili'],
    floweringMonths: 60,
    note: 'A tender-coconut type that flowers in seasons, not all year.',
    sourceUrl: 'https://core.ac.uk/download/52173943.pdf',
  },

  // ── Dwarf ─────────────────────────────────────────────────────────────────
  {
    name: 'Chowghat Orange Dwarf',
    palmType: 'dwarf',
    origin: 'Kerala (Chavakkad, Thrissur district)',
    aliases: ['COD'],
    floweringMonths: 36,
    nutsPerYear: { min: 63, max: 112 },
    yieldBasis: '63 with average care, 112 irrigated and well kept',
    note: 'Grown for tender coconuts. Suffers in dry soil and tends to bear well in alternate years.',
    sourceUrl: CPCRI_BULLETIN_87,
  },
  {
    // Flowering age is Kalpasree's, CPCRI's selection from this variety. The
    // yield is the dwarf average, as no source gives this one its own.
    name: 'Chowghat Green Dwarf',
    palmType: 'dwarf',
    origin: 'Kerala (named after Chowghat, now Chavakkad)',
    aliases: ['CGD'],
    floweringMonths: 30,
    nutsPerYear: { min: 70, max: 80 },
    yieldBasis: 'dwarf types in general',
    sourceUrl: CPCRI_BULLETIN_87,
  },
  {
    // Figures are for Kalpa Jyothi, CPCRI's selection from this variety.
    name: 'Malayan Yellow Dwarf',
    palmType: 'dwarf',
    origin: 'Malaysia',
    aliases: ['MYD', 'Kalpa Jyothi'],
    floweringMonths: 38,
    nutsPerYear: { min: 114, max: 114 },
    yieldBasis: 'Kalpa Jyothi selection',
    note: 'Needs irrigation in the dry months.',
    sourceUrl: CPCRI_BULLETIN_87,
  },
  {
    // Table 1 of the release paper: "Age at first flowering (months): 29". Its
    // yield is once bearing has settled, and matches the station's page.
    name: 'ALR 3',
    palmType: 'dwarf',
    origin: 'Tamil Nadu (TNAU Aliyar Nagar, 2012), selected from Kenthali Dwarf',
    aliases: ['ALR (CN) 3', 'Aliyar Nagar 3'],
    floweringMonths: 29,
    nutsPerYear: { min: 86, max: 86 },
    note: 'Orange nuts, for tender coconuts only. Tolerates eriophyid mite. Recommended for irrigated land.',
    sourceUrl: ALR_3_PAPER,
  },
  {
    // CPCRI's own publications disagree on the yield, both in root wilt areas:
    // Bulletin 91 has 55 nuts and the variety page 90–107. So none is shown.
    name: 'Kalpasree',
    palmType: 'dwarf',
    origin: 'Kerala (CPCRI Kayamkulam), selected from Chowghat Green Dwarf',
    floweringMonths: 30,
    note: 'Resists root wilt. Watch closely for red palm weevil.',
    sourceUrl: CPCRI_BULLETIN_87,
  },

  // ── Hybrid ────────────────────────────────────────────────────────────────
  // VHC yields are TNAU's variety-page averages. Its oilseeds page gives higher
  // ones (VHC 2 at 142, VHC 3 at 156); the lower set promises less.
  {
    name: 'VHC 1',
    palmType: 'hybrid',
    origin: 'Tamil Nadu (TNAU Veppankulam, 1982), East Coast Tall × Malayan Green Dwarf',
    aliases: ['ECT x MGD'],
    floweringMonths: 48,
    nutsPerYear: { min: 98, max: 98 },
    note: 'Heavy bunches can buckle, so prop them up.',
    sourceUrl: `${TNAU_VARIETY_PAGES}coconut_hybrid_VHC1.html`,
  },
  {
    // 43 and 46 months are from TNAU's oilseeds page; the variety pages round
    // both to four years.
    name: 'VHC 2',
    palmType: 'hybrid',
    origin: 'Tamil Nadu (TNAU Veppankulam, 1988), East Coast Tall × Malayan Yellow Dwarf',
    aliases: ['ECT x MYD'],
    floweringMonths: 43,
    nutsPerYear: { min: 107, max: 107 },
    sourceUrl: `${TNAU_VARIETY_PAGES}coconut_hybrid_VHC2.html`,
  },
  {
    name: 'VHC 3',
    palmType: 'hybrid',
    origin: 'Tamil Nadu (TNAU Veppankulam, 2000), East Coast Tall × Malayan Orange Dwarf',
    aliases: ['ECT x MOD'],
    floweringMonths: 46,
    nutsPerYear: { min: 127, max: 127 },
    note: 'Drought tolerant.',
    sourceUrl: `${TNAU_VARIETY_PAGES}coconut_hybrid_VHC3.html`,
  },
  {
    // Two tall parents, unlike the rest, but TNAU lists it with its hybrids.
    name: 'VPM 5',
    palmType: 'hybrid',
    origin: 'Tamil Nadu (TNAU Veppankulam, 2015), Laccadive Ordinary Tall × Cochin China Tall',
    aliases: ['LCT x CCNT'],
    floweringMonths: 45,
    nutsPerYear: { min: 161, max: 161 },
    note: 'Moderately tolerant to drought.',
    sourceUrl: TNAU_VEPPANKULAM,
  },
  {
    name: 'Kerasankara',
    palmType: 'hybrid',
    origin: 'Kerala (CPCRI), West Coast Tall × Chowghat Orange Dwarf',
    aliases: ['Kera Sankara', 'WCT x COD'],
    floweringMonths: 48,
    nutsPerYear: { min: 108, max: 108 },
    note: 'Does well with or without irrigation.',
    sourceUrl: CPCRI_BULLETIN_87,
  },
  {
    name: 'Chandrasankara',
    palmType: 'hybrid',
    origin: 'Kerala (CPCRI, 1985), Chowghat Orange Dwarf × West Coast Tall',
    aliases: ['Chandra Sankara', 'COD x WCT'],
    floweringMonths: 36,
    nutsPerYear: { min: 110, max: 123 },
    yieldBasis: 'irrigated',
    note: 'Needs irrigation through summer. Not for rainfed land.',
    sourceUrl: CPCRI_BULLETIN_87,
  },
  {
    name: 'Kalpa Sankara',
    palmType: 'hybrid',
    origin: 'Kerala (CPCRI), Chowghat Green Dwarf × West Coast Tall',
    aliases: ['CGD x WCT'],
    floweringMonths: 36,
    nutsPerYear: { min: 84, max: 112 },
    yieldBasis: 'in root wilt areas',
    note: 'Tolerates root wilt and short dry spells. Watch closely for red palm weevil.',
    sourceUrl: CPCRI_VARIETIES,
  },
];
