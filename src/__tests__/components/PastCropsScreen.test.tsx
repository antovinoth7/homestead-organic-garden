/* The repository's Jest preset is Node-only, so this test stubs the native host
 * and the service boundary (never Firestore itself) and drives the screen with
 * its real hooks, rows and labels. */
/* eslint-disable import/first */
jest.mock('react-native', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const host = (name: string) =>
    function Host({ children, ...props }: { children?: React.ReactNode }) {
      return React.createElement(name, props, children);
    };
  interface Section {
    key: string;
    data: readonly { id: string }[];
  }
  interface SectionListProps {
    sections: readonly Section[];
    renderItem: (info: { item: unknown; section: Section }) => React.ReactNode;
    renderSectionHeader: (info: { section: Section }) => React.ReactNode;
    ListEmptyComponent?: React.ReactNode;
  }
  function SectionList(props: SectionListProps): React.ReactElement {
    const { sections, renderItem, renderSectionHeader, ListEmptyComponent } = props;
    const rows =
      sections.length === 0
        ? [React.createElement(React.Fragment, { key: 'empty' }, ListEmptyComponent)]
        : sections.map((section) =>
            React.createElement(
              'Section',
              { key: section.key },
              renderSectionHeader({ section }),
              ...section.data.map((item) =>
                React.createElement(React.Fragment, { key: item.id }, renderItem({ item, section }))
              )
            )
          );
    return React.createElement('SectionList', null, ...rows);
  }
  return {
    Alert: { alert: jest.fn() },
    RefreshControl: host('RefreshControl'),
    SectionList,
    Text: host('Text'),
    TouchableOpacity: host('TouchableOpacity'),
    View: host('View'),
  };
});
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn() };
let mockFocus: (() => void) | undefined;
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useFocusEffect: (callback: () => void) => {
    mockFocus = callback;
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('@/services/plants', () => ({
  getAllPlants: jest.fn(),
  getCachedPlants: jest.fn(() => null),
  archivePlant: jest.fn(),
  snoozeCropFinish: jest.fn(),
  unarchivePlant: jest.fn(),
}));
jest.mock('@/services/journal', () => ({ getHarvestJournalMetadata: jest.fn() }));
jest.mock('@/lib/dataCache', () => ({
  CACHE_KEYS: { ALL_PLANTS: 'allPlants' },
  invalidate: jest.fn(),
}));
jest.mock('@/utils/logger', () => ({
  logger: { warn: jest.fn(), error: jest.fn(), debug: jest.fn(), info: jest.fn() },
}));
jest.mock('@/utils/errorLogging', () => ({
  getErrorMessage: (error: unknown) => (error instanceof Error ? error.message : String(error)),
}));
jest.mock('@expo/vector-icons/Ionicons', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/pastCrops/CropPhoto', () => ({ CropPhoto: () => null }));
jest.mock('@/components/skeleton', () => ({ SkeletonList: () => null }));
function mockStub(name: string) {
  const React = jest.requireActual<typeof import('react')>('react');
  return function Stub(props: Record<string, unknown>) {
    return React.createElement(name, props);
  };
}
jest.mock('@/components/FinishPlantSheet', () => ({ FinishPlantSheet: mockStub('FinishSheet') }));
jest.mock('@/components/header/HeaderIconButton', () => ({
  HeaderIconButton: mockStub('HeaderIconButton'),
}));
jest.mock('@/components/header/HeaderSearchField', () => ({
  HeaderSearchField: mockStub('HeaderSearchField'),
}));
jest.mock('@/theme', () => ({ useTheme: () => ({}) }));
jest.mock('@/styles/pastCropsStyles', () => ({
  createStyles: () => new Proxy({}, { get: (_target, property) => String(property) }),
}));

import React from 'react';
import { Alert } from 'react-native';
import PastCropsScreen from '@/screens/PastCropsScreen';
import { getHarvestJournalMetadata } from '@/services/journal';
import { archivePlant, getAllPlants, snoozeCropFinish } from '@/services/plants';
import type { Plant } from '@/types/database.types';
import { JournalEntryType } from '@/types/database.types';
import { addDaysToDateKey, farmDateKey } from '@/utils/farmDate';
import { makeJournalEntry } from '../fixtures/journal.fixtures';
import { makePlant } from '../fixtures/plant.fixtures';

interface RenderedNode {
  type: unknown;
  props: {
    accessibilityLabel?: string;
    children?: React.ReactNode;
    onPress?: () => void;
    onChangeText?: (text: string) => void;
    onConfirm?: (options: { reason: string; finishedOn: string }) => Promise<void>;
    plant?: Plant;
  };
}
interface RenderedTree {
  root: { findAll: (predicate: (node: RenderedNode) => boolean) => RenderedNode[] };
}
const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => RenderedTree;
  act: (callback: () => void | Promise<void>) => Promise<void>;
};

const mockGetAll = getAllPlants as jest.Mock;
const mockHarvests = getHarvestJournalMetadata as jest.Mock;
const mockFinish = archivePlant as jest.Mock;
const mockSnooze = snoozeCropFinish as jest.Mock;

const TODAY = farmDateKey(new Date())!;
const finished = (id: string, clearedDate: string, extra: Partial<Plant> = {}): Plant =>
  makePlant({
    id,
    name: id,
    plant_variety: id,
    planting_date: '2024-01-10',
    cleared_date: clearedDate,
    archived_at: `${clearedDate}T06:00:00.000Z`,
    ...extra,
  });

const waiting = makePlant({
  id: 'waiting',
  name: 'Keerai',
  plant_variety: 'Amaranthus',
  plant_type: 'spinach',
  lifecycle_type: 'annual',
  planting_date: addDaysToDateKey(TODAY, -120),
});
const growing = makePlant({
  id: 'growing',
  name: 'Young keerai',
  plant_variety: 'Amaranthus',
  plant_type: 'spinach',
  lifecycle_type: 'annual',
  planting_date: addDaysToDateKey(TODAY, -10),
});
const GARDEN = [
  growing,
  waiting,
  finished('Okra', '2024-06-01', { finish_reason: 'died' }),
  finished('Onion', '2025-03-01', { finish_reason: 'harvested' }),
  finished('Brinjal', '2025-09-01'),
];

function textOf(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node))
    return textOf(node.props.children);
  return '';
}

const texts = (tree: RenderedTree): string[] =>
  tree.root.findAll((node) => node.type === 'Text').map((node) => textOf(node.props.children));

function labelled(tree: RenderedTree, label: string): RenderedNode {
  const node = tree.root.findAll(
    (item) =>
      typeof item.type === 'string' && (item.props.accessibilityLabel ?? '').startsWith(label)
  )[0];
  if (!node) throw new Error(`nothing labelled "${label}"`);
  return node;
}

const press = (tree: RenderedTree, label: string): Promise<void> =>
  TestRenderer.act(async () => labelled(tree, label).props.onPress?.());

async function open(): Promise<RenderedTree> {
  let tree!: RenderedTree;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(<PastCropsScreen />);
  });
  await TestRenderer.act(async () => mockFocus?.());
  return tree;
}

describe('PastCropsScreen', () => {
  let consoleErrorSpy: jest.SpyInstance;
  beforeAll(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterAll(() => consoleErrorSpy.mockRestore());
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAll.mockResolvedValue(GARDEN);
    mockHarvests.mockResolvedValue([
      makeJournalEntry({
        id: 'h1',
        plant_id: 'Onion',
        entry_type: JournalEntryType.Harvest,
        harvest_quantity: 3,
        harvest_unit: 'kg',
      }),
      makeJournalEntry({
        id: 'h2',
        plant_id: 'Onion',
        entry_type: JournalEntryType.Harvest,
        harvest_quantity: 500,
        harvest_unit: 'g',
      }),
    ]);
  });

  it('asks first, then lists finished crops by year, newest first', async () => {
    const shown = texts(await open());
    const at = (text: string): number => shown.indexOf(text);
    const order = ['Is it finished?', 'Keerai', '2025', 'Brinjal', 'Onion', '2024', 'Okra'].map(at);
    expect(order.every((index) => index >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(shown).not.toContain('Young keerai');
  });

  it('shows how each crop ended and what it gave', async () => {
    const shown = texts(await open());
    expect(shown).toContain('Died');
    // Closed before reasons were asked for.
    expect(shown).toContain('Finished');
    expect(shown).toContain('Harvested 3.5 kg');
  });

  it('still lists the crops when harvest totals cannot be read', async () => {
    mockHarvests.mockRejectedValue(new Error('offline'));
    const shown = texts(await open());
    expect(shown).toContain('Onion');
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('puts the question off with Still growing', async () => {
    const tree = await open();
    await press(tree, 'Keerai is still growing');
    expect(mockSnooze).toHaveBeenCalledWith('waiting');
    expect(mockGetAll).toHaveBeenCalledTimes(2);
  });

  it('finishes a crop through the sheet and reloads', async () => {
    const tree = await open();
    await press(tree, 'Finish Keerai');
    const sheet = tree.root.findAll((node) => node.type === 'FinishSheet')[0]!;
    expect(sheet.props.plant?.id).toBe('waiting');
    const answer = { reason: 'harvested', finishedOn: TODAY };
    await TestRenderer.act(async () => sheet.props.onConfirm?.(answer));
    expect(mockFinish).toHaveBeenCalledWith('waiting', answer);
    expect(mockGetAll).toHaveBeenCalledTimes(2);
    expect(tree.root.findAll((node) => node.type === 'FinishSheet')).toHaveLength(0);
  });

  it('keeps the sheet open and says so when finishing fails', async () => {
    mockFinish.mockRejectedValue(new Error('no permission'));
    const tree = await open();
    await press(tree, 'Finish Keerai');
    const sheet = tree.root.findAll((node) => node.type === 'FinishSheet')[0]!;
    await TestRenderer.act(async () =>
      sheet.props.onConfirm?.({ reason: 'harvested', finishedOn: TODAY })
    );
    expect(Alert.alert).toHaveBeenCalledWith('Error', 'no permission');
    expect(tree.root.findAll((node) => node.type === 'FinishSheet')).toHaveLength(1);
  });

  it('narrows both parts by the search', async () => {
    const tree = await open();
    await press(tree, 'Search past crops');
    const field = tree.root.findAll((node) => node.type === 'HeaderSearchField')[0]!;
    await TestRenderer.act(async () => field.props.onChangeText?.('oni'));
    const shown = texts(tree);
    expect(shown).toContain('Onion');
    expect(shown).not.toContain('Keerai');
    expect(shown).not.toContain('2024');
  });

  it('opens a crop, and the deleted plants', async () => {
    const tree = await open();
    await press(tree, 'Onion, ');
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('PlantDetail', { plantId: 'Onion' });
    await press(tree, 'Deleted plants');
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('ArchivedPlants');
  });

  it('explains itself while empty', async () => {
    mockGetAll.mockResolvedValue([growing]);
    expect(texts(await open())).toContain('No past crops yet');
  });
});
