/**
 * TodayScreen — the daily operations brief.
 *
 * Four blocks: what today weighs (the sentence header), how each plot stands,
 * what needs a decision, and where the season has got to. Anything that belongs
 * to another tab lives in that tab; this screen answers "what do I do today, and
 * where" and then gets out of the way.
 *
 * The plot cards and the needs-action list divide the work between them and do
 * not overlap: the cards state *how much* scheduled work each plot owes, and the
 * list names the exceptions no count can express — a sick crop, a rotation
 * conflict, a harvest window — each with the plot it is on. Routine overdue work
 * is a number here and a list in the Care Plan, never both.
 *
 * All the joining and counting happens in `useTodayBrief` — this file composes
 * blocks, owns navigation, and owns whether the forecast overlay is open.
 *
 * The list is a FlatList because the needs-action list is unbounded: a farm
 * with enough plants routinely produces more rows than a ScrollView should
 * hold. The plot cards ride in the header — as a swipeable rail once there is
 * more than one of them, see `PlotCarousel` — which must stay a memoized
 * element or it remounts every time an alert changes, taking the rail's scroll
 * position with it.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  FlatList,
  LayoutChangeEvent,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NeedsActionItem, PlantType, PlotBrief } from '@/types/database.types';
import { BedLifecycle } from '@/utils/bedStatus';
import { TodayScreenNavigationProp, TodayScreenRouteProp } from '@/types/navigation.types';
import { useTheme } from '@/theme';
import { createStyles } from '@/styles/todayScreenStyles';
import { useTodayBrief } from '@/hooks/useTodayBrief';
import { useTabBarScroll, TAB_BAR_HEIGHT } from '@/components/FloatingTabBar';
import { TodayHeader } from '@/components/today/TodayHeader';
import { PlotHealthFilter } from '@/components/today/PlotCard';
import { PlotCarousel } from '@/components/today/PlotCarousel';
import { FirstPlantCard } from '@/components/today/FirstPlantCard';
import { RefreshNotice } from '@/components/today/RefreshNotice';
import { useOfflineStatus } from '@/hooks/useOfflineStatus';
import { refreshNoticeDetail } from '@/utils/refreshNoticeDetail';
import { NeedsActionRow } from '@/components/today/NeedsActionRow';
import { SeasonBlock } from '@/components/today/SeasonBlock';
import { ForecastOverlay } from '@/components/today/ForecastOverlay';
import { WeatherAttribution } from '@/components/WeatherAttribution';
import {
  Skeleton,
  SkeletonCards,
  SkeletonList,
  SkeletonTiles,
  type SkeletonCardSize,
} from '@/components/skeleton';

/** First-launch placeholder: one plot card's worth of block. */
const TODAY_SKELETON_CARDS: readonly SkeletonCardSize[] = ['tall'];

const needsActionKey = (item: NeedsActionItem): string => item.alert.id;

export default function TodayScreen(): React.JSX.Element {
  const navigation = useNavigation<TodayScreenNavigationProp>();
  const route = useRoute<TodayScreenRouteProp>();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<NeedsActionItem>>(null);
  const { onScroll: onTabBarScroll, resetTabBar } = useTabBarScroll();

  const {
    brief,
    loading,
    hydrated,
    refreshFailedAt,
    lastSyncedAt,
    reload,
    refreshWeatherFor,
    jobsByDateFor,
  } = useTodayBrief();
  const { isOnline } = useOfflineStatus();

  // Offline is the global banner's to say; this is a failure the phone did not
  // see coming — a timeout on a weak signal, or a server error. Dated against
  // the moment it failed, so render never reads the clock.
  const refreshNotice =
    refreshFailedAt !== null && isOnline
      ? refreshNoticeDetail(lastSyncedAt, refreshFailedAt)
      : null;
  const [forecastPlotId, setForecastPlotId] = useState<string | null>(null);

  const openPlot = useMemo<PlotBrief | null>(
    () => brief.plots.find((plot) => plot.id === forecastPlotId) ?? null,
    [brief.plots, forecastPlotId]
  );

  // Refresh param, e.g. after completing work in another tab.
  useEffect(() => {
    if (route.params?.refresh) {
      void reload();
      navigation.setParams({ refresh: undefined });
    }
  }, [route.params, navigation, reload]);

  // The scroll position is deliberately left alone here. Working down the
  // needs-action list means opening a row and coming back, and returning to the
  // top each time made the grower find their place again for every item.
  //
  // The first focus is the mount, which `useTodayBrief` already loads for — so
  // only later focuses revalidate. Reloading here too ran a second full read of
  // every source on each cold start.
  const hasFocusedRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      resetTabBar();
      if (hasFocusedRef.current) void reload({ silent: true });
      hasFocusedRef.current = true;
      // Leaving the tab with the overlay open would strand the user on a
      // forecast when they came back.
      return () => setForecastPlotId(null);
    }, [reload, resetTabBar])
  );

  // Pressing the tab is what asks for the top of the brief — from another tab
  // or from further down this one.
  useEffect(
    () =>
      navigation.addListener('tabPress', () => {
        listRef.current?.scrollToOffset({ offset: 0, animated: navigation.isFocused() });
      }),
    [navigation]
  );

  // The tab stays mounted while the app is in the background, and coming back
  // to the foreground is not a focus event — so without this the phone picked
  // up in the morning still shows last night's brief. Only while this tab is
  // the one showing: any other tab reloads through the focus effect on return.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && navigation.isFocused()) void reload({ silent: true });
    });
    return () => subscription.remove();
  }, [navigation, reload]);

  // ─── Navigation ────────────────────────────────────────────────────────────

  const goToCarePlan = useCallback(
    () => navigation.navigate('Care Plan', { resetFilters: true }),
    [navigation]
  );

  // The header flag counts exceptions, not overdue tasks — sending it to the
  // Care Plan's overdue filter would open a list that does not contain them.
  // Reveal the section it counts instead.
  //
  // Scrolls by measured offset rather than `scrollToIndex`: the first row sits
  // below a tall header, so it is often not laid out yet and the index call
  // would fail. `onLayout` on the section heading is measured either way.
  //
  // `layout.y` is relative to the parent, so the heading has to stay a direct
  // child of the list header's root view for this to be a list offset.
  const sectionYRef = useRef(0);
  const handleSectionLayout = useCallback((e: LayoutChangeEvent) => {
    sectionYRef.current = e.nativeEvent.layout.y;
  }, []);

  const goToNeedsAction = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: sectionYRef.current, animated: true });
  }, []);

  const handleAlertPress = useCallback(
    ({ alert }: NeedsActionItem) => {
      if (alert.plantId) {
        navigation.navigate('Plants', {
          screen: 'PlantDetail',
          params: { plantId: alert.plantId },
        });
      } else if (alert.bedId) {
        navigation.navigate('Beds', { screen: 'BedDetail', params: { bedId: alert.bedId } });
      } else {
        // Farm-level alert — the bed list is where it can be acted on.
        navigation.navigate('Beds', { screen: 'BedList', pop: true });
      }
    },
    [navigation]
  );

  // With no plots configured there is one card, and it is named after the district
  // rather than after anything a task or bed is filed under — scoping by its id
  // would open an empty list, so the whole list is the honest answer there.
  // Configured plots and the unassigned bucket both resolve the same way on the
  // other side: the Care Plan through `groupByPlot`, the bed list against
  // `Bed.parent_location`.
  const plotsAreConfigured = useMemo(
    () => brief.plots.some((plot) => plot.isConfigured),
    [brief.plots]
  );

  // The card's counts are this plot's, so the plan opens narrowed to it — the
  // list has to hold the work the figure just named. The plot lands in the
  // plan's own filter sheet, where it is visible and clearable. The hero's task
  // figure is the farm's, and still opens the plan whole.
  const handlePressPlot = useCallback(
    (plotId: string) =>
      navigation.navigate('Care Plan', {
        resetFilters: true,
        ...(plotsAreConfigured && { plotFilter: plotId }),
      }),
    [navigation, plotsAreConfigured]
  );

  // The overdue figure also names a section the Care Plan already renders, so it
  // opens the plan *there* rather than at the top.
  const handlePressOverdue = useCallback(
    (plotId: string) =>
      navigation.navigate('Care Plan', {
        resetFilters: true,
        scrollTo: 'overdue',
        ...(plotsAreConfigured && { plotFilter: plotId }),
      }),
    [navigation, plotsAreConfigured]
  );
  const handlePressWeather = useCallback((plotId: string) => setForecastPlotId(plotId), []);
  const closeForecast = useCallback(() => setForecastPlotId(null), []);
  const retryForecast = useCallback(() => {
    if (forecastPlotId) void refreshWeatherFor(forecastPlotId);
  }, [forecastPlotId, refreshWeatherFor]);
  const handleRefresh = useCallback(() => {
    void reload({ forceWeather: true, fresh: true });
  }, [reload]);

  // The no-beds tile's "Add a bed" link — the one place a card opens the Beds tab
  // without saying which beds it means.
  const goToBeds = useCallback(
    () => navigation.navigate('Beds', { screen: 'BedList', pop: true }),
    [navigation]
  );

  // The empty farm's way in. `initial: false` puts the plant list under the form:
  // without it the form would be the Plants stack's only screen, and Back would
  // have no list to return to.
  const goToAddPlant = useCallback(
    () => navigation.navigate('Plants', { screen: 'PlantForm', initial: false }),
    [navigation]
  );

  // A season suggestion is a crop the farm does not have yet, so it has no
  // plant record to open — the catalog entry is where its spacing, depth and
  // days to harvest are, which is what the tile's figures are quoting from.
  const goToCatalogEntry = useCallback(
    (plantName: string, plantType: PlantType) => {
      navigation.navigate('More', {
        screen: 'CatalogPlantDetail',
        params: { plantName, plantType },
      });
    },
    [navigation]
  );

  const goToMyFarm = useCallback(
    () => navigation.navigate('More', { screen: 'MyFarm' }),
    [navigation]
  );

  // The health counts open the plant list filtered to that status *and* scoped
  // to the plot that was tapped, so the list holds exactly the plants the count
  // named. Both land in the list's own filter sheet, where they are visible and
  // clearable. The card counts pots and ground because that is the segment the
  // list opens on.
  const handlePressHealth = useCallback(
    (plotId: string, healthFilter: PlotHealthFilter) => {
      // pop: back to the existing list rather than pushing a second one over
      // whatever detail screen the Plants stack was left on.
      navigation.navigate('Plants', {
        screen: 'PlantsList',
        params: { healthFilter, plotFilter: plotId },
        pop: true,
      });
    },
    [navigation]
  );

  // The bed counts do the same into the Beds tab: the lifecycle tapped, scoped to
  // the plot that was tapped — on the same `plotsAreConfigured` terms as the plan.
  const handlePressBedStatus = useCallback(
    (plotId: string, lifecycleFilter: BedLifecycle) => {
      navigation.navigate('Beds', {
        screen: 'BedList',
        params: { lifecycleFilter, ...(plotsAreConfigured && { plotFilter: plotId }) },
        pop: true,
      });
    },
    [navigation, plotsAreConfigured]
  );

  // ─── List parts ────────────────────────────────────────────────────────────

  // The cards' weather pills are Open-Meteo's figures once a forecast is in.
  const showsForecast =
    !brief.isEmptyFarm && brief.plots.some((plot) => plot.weather.forecast !== null);

  const listHeader = useMemo(
    () => (
      <View>
        <TodayHeader
          dateLabel={brief.dateLabel}
          taskCount={brief.remainingTasks}
          completedCount={brief.completedTasks}
          needActionCount={brief.needActionCount}
          topInset={insets.top}
          onPressTasks={goToCarePlan}
          onPressNeedAction={goToNeedsAction}
        />

        {refreshNotice !== null && (
          <RefreshNotice detail={refreshNotice} onRetry={handleRefresh} />
        )}

        {/* The card rides up onto the green. Suppressed while the notice is
            showing, so the card cannot pull up over it. */}
        <View style={refreshNotice === null ? styles.plotsLift : null}>
          {/* Nothing planted and no beds: the cards would be a column of
              noughts, so the way to start stands in their place. */}
          {brief.isEmptyFarm ? (
            <FirstPlantCard onPressAddPlant={goToAddPlant} onPressAddBed={goToBeds} />
          ) : (
            <PlotCarousel
              plots={brief.plots}
              onPressPlot={handlePressPlot}
              onPressOverdue={handlePressOverdue}
              onPressWeather={handlePressWeather}
              onPressHealth={handlePressHealth}
              onPressBedStatus={handlePressBedStatus}
              onPressBeds={goToBeds}
            />
          )}
          {showsForecast && <WeatherAttribution style={styles.weatherCredit} />}
        </View>

        {/* Withheld on an all-clear day: no heading, no empty row. */}
        {brief.needActionCount > 0 && (
          <View style={styles.sectionHeader} onLayout={handleSectionLayout}>
            <Text style={styles.sectionTitle}>Needs action</Text>
            <Text style={styles.sectionCount}>{brief.needActionCount}</Text>
          </View>
        )}
      </View>
    ),
    [
      brief,
      insets.top,
      refreshNotice,
      showsForecast,
      handleRefresh,
      styles,
      goToCarePlan,
      goToNeedsAction,
      handleSectionLayout,
      handlePressPlot,
      handlePressOverdue,
      handlePressWeather,
      handlePressHealth,
      handlePressBedStatus,
      goToBeds,
      goToAddPlant,
    ]
  );

  const listFooter = useMemo(
    () => (
      <SeasonBlock
        season={brief.season}
        note={brief.seasonNote}
        seasonIconKey={brief.seasonIconKey}
        tip={brief.seasonTip}
        tipTitle={brief.seasonTipTitle}
        district={brief.district}
        zoneLabel={brief.zoneLabel}
        plantingState={brief.plantingState}
        recommendations={brief.plantNow}
        openingNext={brief.openingNext}
        openingNextLabel={brief.openingNextLabel}
        perennialCare={brief.perennialCare}
        onPressCrop={goToCatalogEntry}
        onPressDistrict={goToMyFarm}
      />
    ),
    [brief, goToCatalogEntry, goToMyFarm]
  );

  const renderItem = useCallback(
    ({ item }: { item: NeedsActionItem }) => (
      <NeedsActionRow item={item} onPress={handleAlertPress} />
    ),
    [handleAlertPress]
  );

  const separator = useCallback(() => <View style={styles.divider} />, [styles]);

  // Stable props, so a re-render of this screen (a sync time, an alert count)
  // does not re-render the list itself. FlatList is a PureComponent.
  const listContentStyle = useMemo(
    () => ({ paddingBottom: TAB_BAR_HEIGHT + Math.max(insets.bottom, 48) + 16 }),
    [insets.bottom]
  );
  const refreshControl = useMemo(
    () => (
      <RefreshControl
        refreshing={loading}
        onRefresh={handleRefresh}
        progressViewOffset={insets.top}
      />
    ),
    [loading, handleRefresh, insets.top]
  );

  // True first-ever launch: nothing cached, so there is genuinely nothing to paint.
  // Asked of the hook rather than of the brief — with no plots configured the
  // brief always carries its one fallback card, so it never looks empty.
  if (!hydrated) {
    return (
      <View style={styles.container}>
        <TodayHeader
          dateLabel={brief.dateLabel}
          taskCount={0}
          completedCount={0}
          needActionCount={0}
          topInset={insets.top}
          onPressTasks={goToCarePlan}
          onPressNeedAction={goToNeedsAction}
        />
        <Skeleton label="Loading your farm" style={styles.loadingState}>
          <SkeletonCards label="Loading plots" cards={TODAY_SKELETON_CARDS} />
          <SkeletonList label="Loading jobs" count={3} thumb="none" />
          <SkeletonTiles label="Loading season" count={2} tall style={styles.loadingTiles} />
        </Skeleton>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        ref={listRef}
        style={styles.list}
        data={brief.needsAction}
        keyExtractor={needsActionKey}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        ItemSeparatorComponent={separator}
        contentContainerStyle={listContentStyle}
        onScroll={onTabBarScroll}
        scrollEventThrottle={16}
        refreshControl={refreshControl}
      />

      {openPlot !== null && (
        <ForecastOverlay
          plotName={openPlot.name}
          district={openPlot.district}
          source={openPlot.weather.source}
          forecast={openPlot.weather.forecast}
          stale={openPlot.weather.stale}
          loading={openPlot.weather.loading}
          jobsByDate={jobsByDateFor(openPlot.id)}
          onRetry={retryForecast}
          onClose={closeForecast}
        />
      )}
    </View>
  );
}
