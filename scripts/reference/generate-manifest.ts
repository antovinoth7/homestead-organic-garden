/**
 * Generates the reference-image prompt manifest from the app's config data.
 *
 * Writes:
 *   assets-src/manifest.json — machine-readable id registry + prompts,
 *     consumed by scripts/reference/ingest-images.js to validate filenames.
 *   assets-src/PROMPTS.md — human-readable, ready-to-paste image-generation
 *     prompts, grouped by kind, with missing/done status.
 *
 * Usage: npm run reference:manifest                    (re-run any time; idempotent)
 *        npm run reference:manifest -- --missing-only  (PROMPTS.md lists only what is missing)
 */

import * as fs from 'fs';
import * as path from 'path';

import { getAllDiseases } from '../../src/config/diseases';
import { getAllOrganicInputs } from '../../src/config/organicInputs';
import { getAllPests } from '../../src/config/pests';
import {
  getKnownReferencePlantNames,
  PLANT_IMAGE_ALIASES,
  slugifyReferenceKey,
} from '../../src/config/referenceKeys';
import type {
  DiseaseEntry,
  OrganicInputEntry,
  PestEntry,
  PlantType,
} from '../../src/types/database.types';
import { getPlantCareProfile } from '../../src/utils/plantCareDefaults';
import { PLANT_VARIETIES_BY_TYPE } from '../../src/utils/plantCareDefaults/varieties';
import { getKnownPlantNames } from '../../src/utils/plantHelpers';

/** `--missing-only`: emit prompts for entries with no bundled WebP yet. */
const MISSING_ONLY = process.argv.includes('--missing-only');

const ROOT = path.resolve(__dirname, '..', '..');
const STAGING_DIR = path.join(ROOT, 'assets-src');
const OUTPUT_DIR = path.join(ROOT, 'assets', 'reference');

type ManifestKind = 'pest' | 'disease' | 'plant' | 'organicInput';

interface ManifestEntry {
  kind: ManifestKind;
  id: string;
  file: string;
  name: string;
  tamilName?: string;
  scientificName?: string;
  category?: string;
  aliasFor?: string[];
  prompt: string;
  status: 'missing' | 'done';
}

const KIND_DIRS: Record<ManifestKind, string> = {
  pest: 'pests',
  disease: 'diseases',
  plant: 'plants',
  organicInput: 'organic-inputs',
};

const STYLE_SUFFIX =
  'natural daylight, photorealistic, 4:3 landscape aspect ratio, no text, no watermark, no people';

/** First ~180 chars of the identification text, cut at a word boundary. */
function excerpt(text: string, max = 180): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

/**
 * Entries the shared pest wording gets wrong, by record id: a grub that lives
 * in the soil, a rat, or a pest whose photo would look like another entry's.
 * The scene replaces everything but the style suffix. Visual details follow
 * the record's own sources; do not add traits that no source describes.
 */
const PEST_PROMPT_SCENE: Record<string, string> = {
  // Wing bands set it apart from the Spiralling Whitefly photo (UF/IFAS IN1015).
  rugose_spiralling_whitefly:
    'macro field photograph of the underside of green coconut leaflets with a group of large white whiteflies ' +
    '(Aleurodicus rugioperculatus), each with faint irregular light brown bands across the wings, among spirals of ' +
    'white waxy eggs and fluffy white wax; the upper side of a leaflet below is coated in black sooty mould',
  white_grub:
    'close-up photograph of freshly dug sandy soil at the base of a coconut tree, with three fat, wrinkled, creamy ' +
    'white C-shaped grubs with brown heads (Leucopholis coneophora) among chewed coconut roots, and one plain brown ' +
    'beetle on the soil beside them',
  coreid_bug:
    'macro field photograph of one slender reddish-brown bug about 2 cm long (Paradasynus rostratus) with long legs ' +
    'and antennae, on a small young green coconut still on its flower bunch; the husk just below the cap has narrow ' +
    'cracks with beads of gum oozing out',
  rats:
    'photograph of a slim brown-black rat (Rattus rattus) on a bunch of tender green coconuts in the crown of a ' +
    'coconut tree, beside a nut with one neat round hole gnawed through the husk near the stalk; the hole is ' +
    'clearly visible',
};

/** Same as {@link PEST_PROMPT_SCENE}, for coconut diseases that would otherwise look alike. */
const DISEASE_PROMPT_SCENE: Record<string, string> = {
  leaf_rot:
    'photograph of the centre of a coconut tree crown where the youngest leaf has just opened, its leaflet ends ' +
    'rotted dark brown and broken away so the leaf is left as a short ragged fan, with wet brown spots on the ' +
    'unopened spear leaf beside it and greener older fronds around',
  coconut_leaf_blight:
    'close-up photograph of an outer coconut frond whose long narrow leaflets are dried from the tip down, the tip ' +
    'halves dark brown to black and charred as if burnt, the halves nearest the midrib still green',
  grey_leaf_spot:
    'close-up photograph of mature green coconut leaflets with many small separate spots, the young ones yellow ' +
    'specks with a greyish band and the older ones greyish white with a yellow halo, a few joining into dry patches; ' +
    'most of each leaflet is still green',
  // Nuts still on the bunch: fallen nuts are already the Nut Fall photo.
  fruit_rot_mahali:
    'close-up photograph of a bunch of small young green coconuts still hanging on a coconut tree in wet monsoon ' +
    'weather, several with sunken, wet, dark brown rotting patches spreading from the stalk end, and gaps on the ' +
    'stalk where nuts have dropped',
};

/** A renamed record would otherwise fall back to the shared wording unnoticed. */
function assertScenesMatchRecords(
  mapName: string,
  scenes: Record<string, string>,
  records: readonly { id: string }[]
): void {
  const ids = new Set(records.map((record) => record.id));
  const unknown = Object.keys(scenes).filter((id) => !ids.has(id));
  if (unknown.length > 0) {
    throw new Error(`${mapName} has ids that match no record: ${unknown.join(', ')}`);
  }
}

function pestPrompt(p: PestEntry): string {
  const scene = PEST_PROMPT_SCENE[p.id];
  if (scene) return `Photorealistic ${scene}, ${STYLE_SUFFIX}`;

  const host = p.plantsAffected[0] ?? 'vegetable';
  const sci = p.scientificName ? ` (${p.scientificName})` : '';
  return (
    `Photorealistic macro field photograph of ${p.name}${sci} on a ${host} plant in an organic garden. ` +
    `Identification cues: ${excerpt(p.identification)} ` +
    `Show the pest clearly with visible feeding damage, shallow depth of field, ${STYLE_SUFFIX}`
  );
}

function diseasePrompt(d: DiseaseEntry): string {
  const scene = DISEASE_PROMPT_SCENE[d.id];
  if (scene) return `Photorealistic ${scene}, ${STYLE_SUFFIX}`;

  const host = d.plantsAffected[0] ?? 'vegetable';
  const sci = d.scientificName ? ` (caused by ${d.scientificName})` : '';
  return (
    `Photorealistic close-up photograph of a ${host} plant showing ${d.name} symptoms${sci}. ` +
    `Symptoms: ${excerpt(d.identification)} ` +
    `Fill the frame with the affected leaves/stem/fruit, ${STYLE_SUFFIX}`
  );
}

/**
 * How each category should be framed. Without this every entry asked for
 * "characteristic foliage and produce, whole plant in frame", which is the
 * wrong shot for a timber tree, an orchid, or a trellised vine alike.
 */
const HABIT_BY_TYPE: Record<PlantType, string> = {
  vegetable: 'whole plant in a garden bed with ripe produce on it',
  spinach: 'a dense stand of leafy greens at harvest size',
  herb: 'a leafy clump at harvest size, close enough to read the leaf shape',
  flower: 'the whole plant in full bloom',
  shrub: 'the whole shrub in frame, bushy habit in full bloom',
  fruit_tree: 'a mature bearing tree, full canopy with fruit visible',
  timber_tree: 'a mature standing tree, clear trunk and full canopy',
  coconut_tree: 'a bearing palm with nut bunches under the crown',
};

/** Used for reference-only names that are not catalog rows and have no type. */
const DEFAULT_HABIT = 'the whole plant in frame, showing its characteristic foliage and produce';

/**
 * Plants whose growth habit their category alone gets wrong — a climbing vine
 * photographed as a free-standing bush is the wrong reference image.
 */
const PLANT_PROMPT_HABIT: Record<string, string> = {
  'Betel Leaf': 'a climbing vine trained up a support post, glossy heart-shaped leaves',
  'Black Pepper': 'a vine trained up a living standard, hanging berry spikes',
  Bougainvillea: 'a thorny shrub-vine trained over a wall or arch, smothered in papery bracts',
  Thoothuvalai: 'a scrambling prickly climber sprawling over a low support',
  // Filed under `herb` for its medicinal use, but grown for the flowers, so
  // the herb framing would ask for the wrong picture.
  Nithyakalyani: 'a low bushy plant covered in five-petalled flowers',
  // Leaf shrubs — the category framing would ask for blooms they are not grown for.
  Maruthani: 'a clipped boundary hedge in dense leaf',
  Adathodai: 'a leafy medicinal bush, dense foliage at cutting height',
  Nochi: 'a tall aromatic bush in leaf, showing the five-lobed palmate leaves',
  Karpooravalli: 'a compact potted bush of thick fleshy aromatic leaves',
  'Passion Fruit': 'a vine on a trellis with fruit hanging',
  'Lotus Stem': 'an aquatic plant in shallow water, leaves held above the surface',
  // A vegetable-bed framing alone reads as chilli; ask for the bell pepper.
  Capsicum: 'a bushy plant in a garden bed with blocky bell-shaped fruits hanging, green and ripening red',
  // Filed as `fruit_tree`, but a palm: a spreading canopy is the wrong shape.
  'Palm Tree':
    'a tall single-trunked palmyra palm with a crown of stiff fan-shaped leaves and clusters of dark round fruit',
  'Ivy Gourd': 'a vine on a trellis or fence with slender green and red-ripe gourds hanging',
  'Madras Pea Pumpkin':
    'a slender trailing vine over low support, small lobed leaves and tiny round fruits',
  'Adamant Creeper': 'a climbing succulent vine of four-angled jointed green stems over a support',
  'Turkey Berry': 'a prickly shrub with clusters of small green pea-sized berries',
  Sesame: 'a stand of upright plants in a garden bed with tubular flowers and green seed pods',
  // Filed under `spinach` for the sour leaves, but known by its red calyces.
  Roselle: 'a bushy plant with red stems and fleshy deep-red calyces',
  'False Daisy': 'a low sprawling herb with lance-shaped leaves and small white daisy-like flowers',
  'Mango Ginger': 'a clump of broad upright leaves with fresh rhizomes lifted beside it',
  // Spice trees filed under `herb` — the leafy-clump framing would shrink them.
  Cinnamon: 'a young bushy evergreen tree with glossy red-flushed new leaves',
  Clove: 'a conical evergreen tree with clusters of pink-red flower buds',
  // Flacourtia inermis, from the NParks Flora & Fauna Web description. The
  // generic fruit-tree framing produced a mango-like tree with loose purple
  // plums; these are the traits that tell it apart.
  'Batoko Plum':
    'a small thornless evergreen tree with an oval crown and a smooth trunk mottled light brown and grey; ' +
    'glossy leathery oval leaves with finely toothed edges hanging from the branches, new leaves flushed orange-red; ' +
    'small clusters of shiny round cherry-sized fruits borne along the twigs at the leaf bases, ripening from green ' +
    'to bright red and deep reddish-purple, each tipped with a tiny ring of black dots; framed close enough that ' +
    'the fruit clusters on the twigs read clearly',
  // Pandal gourds — trailed overhead, never grown as free-standing plants.
  'Bottle Gourd': 'a vine on an overhead pandal with fruit hanging below',
  'Snake Gourd': 'a vine on an overhead pandal with fruit hanging below',
  'Bitter Gourd': 'a vine on an overhead pandal with fruit hanging below',
};

/** Catalog plant name → its category, for prompt framing and profile lookup. */
const PLANT_TYPE_BY_NAME = new Map<string, PlantType>();
for (const [type, names] of Object.entries(PLANT_VARIETIES_BY_TYPE)) {
  for (const name of names) PLANT_TYPE_BY_NAME.set(name, type as PlantType);
}

function plantPrompt(names: string[], scientificName?: string): string {
  const display = names.join(' / ');
  const sci = scientificName ? ` (${scientificName})` : '';
  const named = names.find((name) => PLANT_PROMPT_HABIT[name]);
  const typed = names.find((name) => PLANT_TYPE_BY_NAME.has(name));
  const habit =
    (named && PLANT_PROMPT_HABIT[named]) ??
    (typed && HABIT_BY_TYPE[PLANT_TYPE_BY_NAME.get(typed) as PlantType]) ??
    DEFAULT_HABIT;

  return (
    `Photorealistic photograph of a healthy mature ${display}${sci} growing in an organic home ` +
    `garden in Tamil Nadu, India — ${habit}, ${STYLE_SUFFIX}`
  );
}

function organicInputPrompt(input: OrganicInputEntry): string {
  const ingredients = input.ingredients?.join(', ');
  const material = ingredients
    ? `Visible preparation materials: ${ingredients}. `
    : 'Show the input in its typical prepared form. ';

  return (
    `Photorealistic editorial photograph of ${input.name}, an organic farm input used in a home garden in Tamil Nadu, India. ` +
    `Show the material clearly in a practical, unbranded garden setting. ${material}` +
    `Context: ${input.description}. Natural daylight, realistic textures, 4:3 landscape aspect ratio, no text, no watermark, no people.`
  );
}

function isDone(kind: ManifestKind, id: string): boolean {
  return fs.existsSync(path.join(OUTPUT_DIR, KIND_DIRS[kind], `${id}.webp`));
}

function buildEntries(): ManifestEntry[] {
  assertScenesMatchRecords('PEST_PROMPT_SCENE', PEST_PROMPT_SCENE, getAllPests());
  assertScenesMatchRecords('DISEASE_PROMPT_SCENE', DISEASE_PROMPT_SCENE, getAllDiseases());

  const entries: ManifestEntry[] = [];

  for (const p of getAllPests()) {
    entries.push({
      kind: 'pest',
      id: p.id,
      file: `${p.id}.webp`,
      name: p.name,
      tamilName: p.tamilName,
      scientificName: p.scientificName,
      category: p.category,
      prompt: pestPrompt(p),
      status: isDone('pest', p.id) ? 'done' : 'missing',
    });
  }

  for (const d of getAllDiseases()) {
    entries.push({
      kind: 'disease',
      id: d.id,
      file: `${d.id}.webp`,
      name: d.name,
      tamilName: d.tamilName,
      scientificName: d.scientificName,
      category: d.category,
      prompt: diseasePrompt(d),
      status: isDone('disease', d.id) ? 'done' : 'missing',
    });
  }

  for (const input of getAllOrganicInputs()) {
    entries.push({
      kind: 'organicInput',
      id: input.imageAsset ?? input.id,
      file: `${input.imageAsset ?? input.id}.webp`,
      name: input.name,
      tamilName: input.tamilName,
      category: input.category,
      prompt: organicInputPrompt(input),
      status: isDone('organicInput', input.imageAsset ?? input.id) ? 'done' : 'missing',
    });
  }

  // Plants: dedupe alias names onto their canonical slug so only one image
  // is requested per crop.
  const byCanonical = new Map<string, string[]>();
  for (const name of getKnownReferencePlantNames(getKnownPlantNames())) {
    const slug = slugifyReferenceKey(name);
    const canonical = PLANT_IMAGE_ALIASES[slug] ?? slug;
    const names = byCanonical.get(canonical) ?? [];
    names.push(name);
    byCanonical.set(canonical, names);
  }
  for (const [slug, names] of [...byCanonical.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    // Reference-only names (the `EXTRA_REFERENCE_PLANT_NAMES` image slots) are
    // not catalog rows, so they have neither a type nor a care profile — both
    // stay undefined for them.
    const typedName = names.find((name) => PLANT_TYPE_BY_NAME.has(name));
    const plantType = typedName ? PLANT_TYPE_BY_NAME.get(typedName) : undefined;
    const profile = typedName && plantType ? getPlantCareProfile(typedName, plantType) : null;

    entries.push({
      kind: 'plant',
      id: slug,
      file: `${slug}.webp`,
      name: names[0] ?? slug,
      tamilName: profile?.tamilName,
      scientificName: profile?.scientificName,
      category: plantType,
      aliasFor: names.length > 1 ? names : undefined,
      prompt: plantPrompt(names, profile?.scientificName),
      status: isDone('plant', slug) ? 'done' : 'missing',
    });
  }

  return entries;
}

function writePromptsMarkdown(entries: ManifestEntry[]): void {
  const missing = entries.filter((e) => e.status === 'missing');
  const lines: string[] = [
    '# Reference Image Prompts',
    '',
    '_Generated by `npm run reference:manifest` — do not edit by hand._',
    '',
    'Feed each prompt to an image model, save the output as the listed filename',
    'into `assets-src/pests|diseases|plants|organic-inputs/`, then run `npm run reference:ingest`.',
    '',
  ];

  // A coverage push only cares about what is still missing, and hunting ⬜
  // through 1300 lines of already-done prompts is the slow way to find it.
  lines.push(`## Missing (${missing.length})`, '');
  if (missing.length === 0) {
    lines.push('Every entry has a bundled image.', '');
  } else {
    for (const e of missing) {
      lines.push(`- [ ] \`${KIND_DIRS[e.kind]}/${e.file}\` — ${e.name}`);
    }
    lines.push('');
  }

  if (MISSING_ONLY) {
    lines.push('_Listing missing entries only (`--missing-only`)._', '');
  }

  for (const kind of ['pest', 'disease', 'plant', 'organicInput'] as ManifestKind[]) {
    const group = entries.filter((e) => e.kind === kind);
    const done = group.filter((e) => e.status === 'done').length;
    lines.push(`## ${KIND_DIRS[kind]} (${done}/${group.length} done)`, '');
    for (const e of MISSING_ONLY ? group.filter((e) => e.status === 'missing') : group) {
      const status = e.status === 'done' ? '✅' : '⬜';
      const sci = e.scientificName ? ` — _${e.scientificName}_` : '';
      lines.push(`### ${status} \`${e.file}\` — ${e.name}${sci}`, '', '```', e.prompt, '```', '');
    }
  }

  fs.writeFileSync(path.join(STAGING_DIR, 'PROMPTS.md'), lines.join('\n'), 'utf8');
}

function main(): void {
  for (const dir of Object.values(KIND_DIRS)) {
    fs.mkdirSync(path.join(STAGING_DIR, dir), { recursive: true });
  }

  const entries = buildEntries();
  fs.writeFileSync(
    path.join(STAGING_DIR, 'manifest.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), entries }, null, 2),
    'utf8'
  );
  writePromptsMarkdown(entries);

  const missing = entries.filter((e) => e.status === 'missing').length;
  console.log(
    `Manifest written: ${entries.length} entries (${missing} missing) → assets-src/manifest.json + PROMPTS.md`
  );
}

main();
