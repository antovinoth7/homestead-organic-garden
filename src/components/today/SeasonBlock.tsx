/**
 * SeasonBlock - the Today screen's compact seasonal guide.
 *
 * The crop groups deliberately consume a small, source-reviewed district
 * calendar. They never enumerate the user's whole plant catalogue.
 *
 * The citations behind that calendar are not printed here. They are recorded in
 * `TODAY_AGRONOMY_EVIDENCE` and mirrored in `docs/tamil-nadu-reference-audit.md`,
 * and the catalog entry every tile opens states them in full — four lines of
 * fine print on the daily screen said the same thing a tap away from where it
 * belongs. The review dates still govern this card: guidance is withheld once
 * its source review lapses, which is what `review_expired` says below.
 *
 * Every crop is a tap target into its catalog entry: a name alone is not a
 * decision, and the spacing and days-to-harvest that make it one already live
 * there. The tile is the crop's photo, the fastest way to recognise one, with
 * its name and the two figures that decide whether it fits a bed laid over its
 * foot on a gradient. Each group scrolls sideways as one row, like the
 * suggestion row on the journal's new-entry form. Two things say so: the row
 * always ends part-way through a tile, whatever the screen width, and a group
 * with more crops than fit states how many it holds beside its heading.
 *
 * Two figures and no more. The window the crop opens in is what the card's own
 * header already establishes, month and season both; the harvest month is
 * days-to-harvest counted forward, so the figure says it already; and the
 * growing conditions are a paragraph the catalog entry is better placed to
 * hold. All three are still spoken by the tile's label — losing a line is no
 * reason to lose a fact.
 *
 * The header states the season as the card's subject rather than as a caption:
 * how far through it we are in days, and how many are left. "Day 77 of 122" and
 * "45 days left" are the same fact from both ends, and growers plan against the
 * second one.
 *
 * The one caption under that title names the zone, because the zone is the only
 * thing in the header the rest of the screen does not already say — and it is
 * what selects the advisory printed two lines below. The calendar month and the
 * almanac's headline for it both stood here once and were removed: the month is
 * in the hero date, and the headline was, in every one of the twelve months,
 * either the season name again or the advisory compressed to three words.
 *
 * The badge is keyed to the season for the same reason, having previously been
 * keyed to the calendar month: it would turn over on the 1st under a title that
 * had not changed, and mid-monsoon it drew the watering icon above a note that
 * says to postpone sowing while water is standing.
 *
 * Next month's crops close the planting section as a labelled block rather than
 * as a trailing sentence. They are still context and not work — no photos, no
 * tap targets, one line of names — but set as bare tertiary type under a
 * row of photo tiles they read as debris left over from the row rather than as
 * something the card meant to say. The card already owns a recipe for context
 * that closes a section, the one perennial care uses: a rule, an uppercase
 * label, and a line of body text. This is that recipe, and it names the month
 * rather than saying "next month", because the calendar knows which month it
 * counted and a grower buying seed is working to a name. The label is worded
 * as the "Plant now in …" heading is, so the section reads as the same
 * instruction moved to a later date rather than as a different kind of fact.
 *
 * Trees and slow crops get a third row, "Plant for years ahead". Their two
 * figures take a line each, because "12–15 months · ⇄1.5–2.1 m" does not fit on
 * one, and the row's hint says the wait is to the first harvest. Where the
 * planting months depend on the land or on irrigation the row says so beneath
 * it: a banana planted in March is a different variety from one planted in May,
 * and the catalog entry does not carry that.
 *
 * What the season is doing to the crops already planted is stated after the
 * suggestions rather than buried in them, because it qualifies them.
 *
 * Free bed space is deliberately not stated here: each plot card already counts
 * its ready beds and links to the Beds tab, and saying it twice made the card
 * answer a question it does not own.
 */

import React, { useCallback, useMemo } from 'react';
import {
  ScrollView,
  StyleProp,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import Svg, { Defs, Rect, Stop, LinearGradient as SvgLinearGradient } from 'react-native-svg';
import { GardenIcon } from '@/components/GardenIcon';
import { ReferenceThumb } from '@/components/ReferenceThumb';
import { getPlantImage } from '@/config/referenceAssets';
import { formatSpacingFigure } from '@/utils/growSpecFormat';
import {
  LongCropRecommendation,
  PerennialCareBrief,
  PlantNowRecommendation,
  PlantingRecommendationState,
  PlantType,
  SeasonProgress,
} from '@/types/database.types';
import type { VisualIconKey } from '@/types/visual.types';
import { useTheme } from '@/theme';
import { createStyles, cropTileWidth } from '@/styles/seasonBlockStyles';

interface Props {
  season: SeasonProgress;
  note: string;
  /** The season's own icon, shown in the header badge. See `getSeasonIconKey`. */
  seasonIconKey: VisualIconKey;
  tip: string;
  tipTitle: string;
  district: string | null;
  zoneLabel: string | null;
  plantingState: PlantingRecommendationState;
  recommendations: PlantNowRecommendation[];
  /** Trees and slow crops to plant this month. */
  longCrops: LongCropRecommendation[];
  /** Crop names whose window opens next month — context, not tiles. */
  openingNext: string[];
  /** The month those windows open in, e.g. "September". */
  openingNextLabel: string;
  perennialCare: PerennialCareBrief | null;
  /** The grower's own crops whose yearly harvest season is on. */
  inHarvestSeason: string[];
  onPressCrop: (plantName: string, plantType: PlantType) => void;
  onPressDistrict: () => void;
}

/** The link is text, so it needs the touch area its type size does not give. */
const LINK_HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 };

/** What each action actually asks for. "Transplant" alone assumes a nursery. */
const ACTION_HINT: Record<PlantNowRecommendation['action'], string> = {
  sow: 'Seed straight into the ground',
  transplant: 'Needs seedlings about 4 weeks old',
};

const ACTION_TITLE: Record<PlantNowRecommendation['action'], string> = {
  sow: 'Sow',
  transplant: 'Transplant',
};

const LONG_CROP_TITLE = 'Plant for years ahead';
const LONG_CROP_HINT = 'Trees and slow crops. The time is to the first harvest.';

/**
 * `daysRemaining` counts the days after today, so the last day of a season is 0
 * rather than 1 and has to be named instead of counted.
 */
function daysLeftLabel(daysRemaining: number): string {
  if (daysRemaining <= 0) return 'Last day';
  if (daysRemaining === 1) return '1 day left';
  return `${daysRemaining} days left`;
}

/** What a tile shows and says, whichever row it is in. */
interface TileContent {
  key: string;
  label: string;
  plantType: PlantType;
  /** The figures under the name, one string a line. */
  meta: string[];
  spoken: string;
}

const present = (part: string | null): part is string => part !== null && part.length > 0;

/**
 * The window, the harvest month and the conditions are spoken even though
 * nothing on screen marks them: they left the card for density, not because they
 * stopped being true.
 *
 * The time to yield leads the meta line because it is the figure that decides
 * whether the crop fits the bed and the season that is left; the spacing follows
 * it, marked with an arrow rather than spelled "apart". The word cost six of the
 * eighteen or so characters the card has room for, which is what used to push
 * the line into an ellipsis; the mark says the same thing in one and keeps the
 * figure from being read as a height. `formatSpacingFigure` owns both the mark
 * and the choice of number.
 *
 * Where a crop's spacing is a sentence with two pitches in it, only the first —
 * the distance between plants — reaches the card. The row pitch is still spoken.
 * The whole line is dropped rather than placeheld when both figures are silent,
 * so a profile-less crop is still a name and a photo, and still opens its entry.
 */
function seasonCropTile(item: PlantNowRecommendation): TileContent {
  const line = [item.daysToHarvest, formatSpacingFigure(item.spacingCm, item.spacingLabel)]
    .filter(present)
    .join(' · ');
  return {
    key: item.key,
    label: item.label,
    plantType: item.plantType,
    meta: line ? [line] : [],
    spoken: [
      item.label,
      item.closing ? 'last month to start' : null,
      item.daysToHarvest !== null ? `yield in ${item.daysToHarvest}` : null,
      item.harvestByLabel,
      // The spoken form keeps the catalog's full phrasing — "150 cm apart" is a
      // sentence, where the card's "150 cm" is a column of figures.
      item.spacingLabel,
      item.windowLabel,
      item.conditions.map((condition) => condition.replace(/[.\s]+$/, '')).join('. '),
    ]
      .filter((part): part is string => part !== null)
      .join(', '),
  };
}

function longCropTile(item: LongCropRecommendation): TileContent {
  return {
    key: item.key,
    label: item.label,
    plantType: item.plantType,
    meta: [item.firstHarvest, formatSpacingFigure(null, item.spacingLabel)].filter(present),
    spoken: [
      item.label,
      item.closing ? 'last month to plant' : null,
      item.firstHarvest !== null ? `first harvest in ${item.firstHarvest}` : null,
      item.spacingLabel,
    ]
      .filter(present)
      .join(', '),
  };
}

interface CropTileProps {
  item: TileContent;
  onPress: (plantName: string, plantType: PlantType) => void;
  styles: ReturnType<typeof createStyles>;
  /** The tile's width at this screen width — see `cropTileWidth`. */
  sizeStyle: StyleProp<ViewStyle>;
  scrimColor: string;
}

/**
 * Two tiles fit a row whole, so a third is where the row starts running off
 * screen — and where saying how many there are starts to be news.
 */
const COUNT_FROM = 3;

/**
 * One crop. The photo is decorative — the tile speaks as a single label, so a
 * screen reader hears the crop, its figures and its deadline as one sentence
 * rather than as fragments and an image.
 */
const CropTile = React.memo(function CropTile({
  item,
  onPress,
  styles,
  sizeStyle,
  scrimColor,
}: CropTileProps): React.JSX.Element {
  const handlePress = useCallback(
    () => onPress(item.label, item.plantType),
    [onPress, item.label, item.plantType]
  );

  return (
    <TouchableOpacity
      style={[styles.tile, sizeStyle]}
      onPress={handlePress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${item.spoken}. Opens the catalog entry.`}
    >
      <ReferenceThumb
        source={getPlantImage(item.label)}
        variant="square"
        recyclingKey={item.key}
      />
      <View
        style={item.meta.length > 1 ? styles.tileScrimTall : styles.tileScrim}
        pointerEvents="none"
      >
        <Svg width="100%" height="100%">
          <Defs>
            <SvgLinearGradient id="cropTileScrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={scrimColor} stopOpacity="0" />
              <Stop offset="0.45" stopColor={scrimColor} stopOpacity="0.55" />
              <Stop offset="1" stopColor={scrimColor} stopOpacity="0.9" />
            </SvgLinearGradient>
          </Defs>
          <Rect x={0} y={0} width="100%" height="100%" fill="url(#cropTileScrim)" />
        </Svg>
      </View>
      <View style={styles.tileBody} pointerEvents="none">
        <Text style={styles.tileName} numberOfLines={1}>
          {item.label}
        </Text>
        {item.meta.map((line) => (
          <Text key={line} style={styles.tileMeta} numberOfLines={1}>
            {line}
          </Text>
        ))}
      </View>
    </TouchableOpacity>
  );
});

export const SeasonBlock = React.memo(function SeasonBlock({
  season,
  note,
  seasonIconKey,
  tip,
  tipTitle,
  district,
  zoneLabel,
  plantingState,
  recommendations,
  longCrops,
  openingNext,
  openingNextLabel,
  perennialCare,
  inHarvestSeason,
  onPressCrop,
  onPressDistrict,
}: Props): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { width } = useWindowDimensions();
  const tileSize = useMemo(() => ({ width: cropTileWidth(width) }), [width]);
  const elapsed = season.elapsedFraction;

  const { sown, transplanted } = useMemo(() => {
    const items = plantingState === 'available' ? recommendations : [];
    return {
      sown: items.filter((item) => item.action === 'sow').map(seasonCropTile),
      transplanted: items.filter((item) => item.action === 'transplant').map(seasonCropTile),
    };
  }, [plantingState, recommendations]);

  // Shown in a month with no one-season crop to plant, but not before the
  // district is set: the line asking for it would be lost.
  const { trees, plantingNotes } = useMemo(() => {
    const items =
      plantingState === 'available' || plantingState === 'no_current_window' ? longCrops : [];
    return {
      trees: items.map(longCropTile),
      plantingNotes: items.filter((item) => item.plantingNote !== null),
    };
  }, [plantingState, longCrops]);

  /** Withheld rather than blanked: an unset district leaves no caption to write. */
  const subtitle = zoneLabel ?? '';

  // Echoes the "Plant now in …" heading above it, so the two read as the same
  // instruction at two dates rather than as two different kinds of fact. The
  // fallback is unreachable in practice — no month label means no zone, and no
  // zone means no crops to list — but it keeps the heading off "Plant in ".
  const openingNextTitle = openingNextLabel ? `Plant in ${openingNextLabel}` : 'Plant next month';

  const renderGroup = (title: string, hint: string, items: TileContent[]): React.JSX.Element | null => {
    if (items.length === 0) return null;
    const overflows = items.length >= COUNT_FROM;
    return (
      <View style={styles.plantGroup}>
        {/* One element for the reader: the heading, and — only when some of the
            row is off screen — how many crops it holds and that it scrolls. */}
        <View
          style={styles.plantActionRow}
          accessible
          accessibilityRole="header"
          accessibilityLabel={
            overflows
              ? `${title}, ${items.length} crops. Scrolls sideways.`
              : title
          }
        >
          <Text style={styles.plantAction}>{title}</Text>
          {overflows && <Text style={styles.plantActionCount}>{items.length} crops</Text>}
        </View>
        <Text style={styles.plantActionHint}>{hint}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tileRow}
          contentContainerStyle={styles.tileRowContent}
        >
          {items.map((item) => (
            <CropTile
              key={item.key}
              item={item}
              onPress={onPressCrop}
              styles={styles}
              sizeStyle={tileSize}
              scrimColor={theme.scrim}
            />
          ))}
        </ScrollView>
      </View>
    );
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.iconBadge}>
            <GardenIcon name={seasonIconKey} size={20} color={theme.primary} />
          </View>
          <View style={styles.headerText}>
            <Text style={styles.title} numberOfLines={1}>
              {season.seasonName}
            </Text>
            {subtitle.length > 0 && (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>
          <View style={styles.daysLeftPill}>
            <Text style={styles.daysLeftText}>{daysLeftLabel(season.daysRemaining)}</Text>
          </View>
        </View>

        <View
          style={styles.bar}
          accessibilityRole="progressbar"
          accessibilityLabel={`Day ${season.dayOfSeason} of ${season.totalDays} of ${season.seasonName}, ${daysLeftLabel(season.daysRemaining).toLowerCase()}`}
        >
          <View style={[styles.barElapsed, { flex: Math.max(elapsed, 0.02) }]} />
          <View style={[styles.barRemaining, { flex: Math.max(1 - elapsed, 0.02) }]} />
        </View>

        <View style={styles.barLabels}>
          <Text style={styles.barLabel}>
            Day {season.dayOfSeason} of {season.totalDays}
          </Text>
          <Text style={styles.barLabel}>
            Week {season.week} of {season.totalWeeks}
          </Text>
        </View>
      </View>

      {/* The header band closes with a hairline of its own, so the rule is only
          earned once there is a note between the two. */}
      {note.length > 0 && (
        <>
          <Text style={styles.note}>{note}</Text>
          <View style={styles.sectionRule} />
        </>
      )}

      {sown.length + transplanted.length + trees.length > 0 ? (
        <>
          <Text style={styles.sowTitle}>
            {district ? `Plant now in ${district}` : 'Plant now'}
          </Text>

          {renderGroup(ACTION_TITLE.sow, ACTION_HINT.sow, sown)}
          {renderGroup(ACTION_TITLE.transplant, ACTION_HINT.transplant, transplanted)}
          {renderGroup(LONG_CROP_TITLE, LONG_CROP_HINT, trees)}
          {plantingNotes.map((item) => (
            <Text key={item.key} style={styles.plantingNote}>
              {item.label}: {item.plantingNote}
            </Text>
          ))}

          {openingNext.length > 0 && (
            <View
              style={styles.openingNext}
              accessible
              accessibilityLabel={`${openingNextTitle}: ${openingNext.join(', ')}`}
            >
              <Text style={styles.openingNextTitle}>{openingNextTitle}</Text>
              <Text style={styles.openingNextCrops}>{openingNext.join(' · ')}</Text>
            </View>
          )}
        </>
      ) : (
        <>
          <Text style={styles.sowTitle}>Plant now</Text>
          <Text style={styles.emptyText}>
            {plantingState === 'missing_district'
              ? 'Planting suggestions need to know which Tamil Nadu district this farm is in.'
              : plantingState === 'unsupported_district'
                ? `${district ?? 'This location'} is not in the reviewed Tamil Nadu district registry.`
                : plantingState === 'review_expired'
                  ? 'Planting guidance is hidden until its TNAU source review is renewed.'
                  : `No reviewed home-garden crop window is open in ${district ?? 'this district'} this month.`}
          </Text>
          {(plantingState === 'missing_district' || plantingState === 'unsupported_district') && (
            <TouchableOpacity
              onPress={onPressDistrict}
              activeOpacity={0.7}
              hitSlop={LINK_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Set your district. Opens my farm."
            >
              <Text style={styles.emptyLink}>Set your district ›</Text>
            </TouchableOpacity>
          )}
        </>
      )}

      {/* Promoted above perennial care: this is the only line that names
          something already going wrong. */}
      {tip.length > 0 && (
        <View style={styles.riskStrip}>
          <GardenIcon name="general.warning" size={16} color={theme.warningDark} />
          <View style={styles.riskBody}>
            {tipTitle.length > 0 && <Text style={styles.riskTitle}>{tipTitle}</Text>}
            <Text style={styles.riskText}>{tip}</Text>
          </View>
        </View>
      )}

      {inHarvestSeason.length > 0 && (
        <View style={styles.perennialCare}>
          <Text style={styles.perennialTitle}>In harvest season</Text>
          <Text style={styles.perennialText}>{inHarvestSeason.join(', ')}</Text>
        </View>
      )}

      {perennialCare !== null && (
        <View style={styles.perennialCare}>
          <Text style={styles.perennialTitle}>Perennial care</Text>
          <Text style={styles.perennialText}>{perennialCare.message}</Text>
        </View>
      )}
    </View>
  );
});
