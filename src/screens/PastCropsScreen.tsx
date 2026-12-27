import React, { useCallback, useMemo, useState } from 'react';
import { RefreshControl, SectionList, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FinishPlantSheet } from '@/components/FinishPlantSheet';
import { HeaderIconButton } from '@/components/header/HeaderIconButton';
import { HeaderSearchField } from '@/components/header/HeaderSearchField';
import { AwaitingCropRow } from '@/components/pastCrops/AwaitingCropRow';
import { PastCropRow } from '@/components/pastCrops/PastCropRow';
import { SkeletonList } from '@/components/skeleton';
import { useCropFinish } from '@/hooks/useCropFinish';
import { usePastCrops } from '@/hooks/usePastCrops';
import { createStyles } from '@/styles/pastCropsStyles';
import { useTheme } from '@/theme';
import type { Plant } from '@/types/database.types';
import type { PastCropsScreenNavigationProp } from '@/types/navigation.types';

interface CropSection {
  key: string;
  title: string;
  /** Growing crops waiting for an answer, rather than finished ones. */
  awaiting: boolean;
  data: Plant[];
}

const AWAITING_KEY = 'awaiting';
const keyExtractor = (plant: Plant): string => plant.id;

/**
 * Every crop that is over, by the year it ended, with the ones past their
 * season and still waiting for an answer on top. Records stay here for good.
 */
export default function PastCropsScreen(): React.JSX.Element {
  const navigation = useNavigation<PastCropsScreenNavigationProp>();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchActive, setSearchActive] = useState(false);

  const { awaiting, years, harvestLabels, loading, refreshing, refresh, reload } =
    usePastCrops(searchQuery);
  const { finishing, busyPlantId, openFinish, closeFinish, confirmFinish, stillGrowing } =
    useCropFinish(reload);

  const sections = useMemo<CropSection[]>(() => {
    const list = years.map(
      ({ year, plants }): CropSection => ({
        key: year,
        title: year,
        awaiting: false,
        data: plants,
      })
    );
    if (awaiting.length > 0) {
      list.unshift({
        key: AWAITING_KEY,
        title: 'Is it finished?',
        awaiting: true,
        data: awaiting,
      });
    }
    return list;
  }, [awaiting, years]);

  const goBack = useCallback(() => navigation.goBack(), [navigation]);
  const openDeleted = useCallback(() => navigation.navigate('ArchivedPlants'), [navigation]);
  const openPlant = useCallback(
    (plantId: string) => navigation.navigate('PlantDetail', { plantId }),
    [navigation]
  );
  const openSearch = useCallback(() => setSearchActive(true), []);
  const clearSearch = useCallback(() => setSearchQuery(''), []);
  // Collapsing keeps the query in force; the magnifier's dot says so.
  const closeSearch = useCallback(() => setSearchActive(false), []);

  const renderItem = useCallback(
    ({ item, section }: { item: Plant; section: CropSection }) =>
      section.awaiting ? (
        <AwaitingCropRow
          plant={item}
          busy={busyPlantId !== null}
          onPress={openPlant}
          onFinish={openFinish}
          onStillGrowing={stillGrowing}
        />
      ) : (
        <PastCropRow plant={item} harvestLabel={harvestLabels.get(item.id)} onPress={openPlant} />
      ),
    [busyPlantId, harvestLabels, openFinish, openPlant, stillGrowing]
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: CropSection }) => (
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {section.title}
        </Text>
        <Text style={styles.sectionCount}>
          {section.data.length} crop{section.data.length === 1 ? '' : 's'}
        </Text>
      </View>
    ),
    [styles]
  );

  const searching = searchQuery.trim() !== '';
  const listContentStyle = useMemo(
    () => [styles.listContent, { paddingBottom: Math.max(insets.bottom, 48) + 16 }],
    [styles.listContent, insets.bottom]
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        {searchActive ? (
          <HeaderSearchField
            value={searchQuery}
            onChangeText={setSearchQuery}
            onClear={clearSearch}
            onClose={closeSearch}
            placeholder="Search past crops..."
            accessibilityLabel="Search past crops"
          />
        ) : (
          <>
            <HeaderIconButton icon="chevron-back" onPress={goBack} accessibilityLabel="Go back" />
            <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
              Past Crops
            </Text>
            <HeaderIconButton
              icon="search"
              onPress={openSearch}
              accessibilityLabel="Search past crops"
              showDot={searching}
            />
            <HeaderIconButton
              icon="trash"
              onPress={openDeleted}
              accessibilityLabel="Deleted plants"
            />
          </>
        )}
      </View>

      {loading ? (
        <SkeletonList label="Loading past crops" count={6} thumb="square" />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          renderSectionHeader={renderSectionHeader}
          stickySectionHeadersEnabled={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={listContentStyle}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons
                name={searching ? 'search-outline' : 'archive-outline'}
                size={64}
                color={theme.border}
              />
              <Text style={styles.emptyTitle}>
                {searching ? 'No crops match' : 'No past crops yet'}
              </Text>
              <Text style={styles.emptyText}>
                {searching
                  ? 'Try another name, variety or place.'
                  : 'When a crop is over, finish it from its page or by swiping it in Plants. Its record is kept here.'}
              </Text>
              {searching && (
                <TouchableOpacity onPress={clearSearch} accessibilityRole="button">
                  <Text style={styles.emptyLink}>Clear search</Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}

      {finishing && (
        <FinishPlantSheet
          key={finishing.id}
          plant={finishing}
          busy={busyPlantId !== null}
          onClose={closeFinish}
          onConfirm={confirmFinish}
        />
      )}
    </View>
  );
}
