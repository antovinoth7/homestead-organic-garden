/* The repository's Jest preset is Node-only, so this test supplies a minimal
 * native host boundary for the Finish sheet, and for the card and banner that
 * open it on plant detail. */
/* eslint-disable import/first */
const mockPlatform = { OS: 'android' };
jest.mock('react-native', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const host = (name: string) =>
    function Host({ children, ...props }: { children?: React.ReactNode }) {
      return React.createElement(name, props, children);
    };
  return {
    Platform: mockPlatform,
    ScrollView: host('ScrollView'),
    Text: host('Text'),
    TouchableOpacity: host('TouchableOpacity'),
    View: host('View'),
    useWindowDimensions: () => ({ width: 400, height: 800 }),
  };
});
interface MockPickerOptions {
  value: Date;
  minimumDate?: Date;
  maximumDate?: Date;
  onValueChange: (event: { nativeEvent: { timestamp: number } }, date: Date) => void;
  onChange?: unknown;
}
const mockOpenPicker = jest.fn<void, [MockPickerOptions]>();
jest.mock('@react-native-community/datetimepicker', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  return {
    __esModule: true,
    default: (props: Record<string, unknown>) => React.createElement('DateTimePicker', props),
    DateTimePickerAndroid: { open: (options: MockPickerOptions) => mockOpenPicker(options) },
  };
});
jest.mock('@expo/vector-icons/Ionicons', () => ({ __esModule: true, default: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('@/components/BottomSheetModal', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  return {
    BottomSheetModal: ({ children, ...props }: { children?: React.ReactNode }) =>
      React.createElement('BottomSheetModal', props, children),
  };
});
jest.mock('@/components/SheetHandle', () => ({ SheetHandle: () => null }));
jest.mock('@/components/plantDetail/DetailCard', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  return {
    DetailCard: ({ title, children }: { title: string; children?: React.ReactNode }) =>
      React.createElement('DetailCard', { title }, children),
  };
});
jest.mock('@/theme', () => ({ useTheme: () => ({}) }));
jest.mock('@/styles/finishPlantStyles', () => ({
  createStyles: () => new Proxy({}, { get: (_target, property) => String(property) }),
}));

import React from 'react';
import { FinishPlantSheet } from '@/components/FinishPlantSheet';
import { FinishPlantCard } from '@/components/plantDetail/FinishPlantCard';
import { FinishedPlantBanner } from '@/components/plantDetail/FinishedPlantBanner';
import { LongCropEndCard } from '@/components/plantDetail/LongCropEndCard';
import {
  addDaysToDateKey,
  calendarDateFromKey,
  calendarDateKey,
  farmDateKey,
} from '@/utils/farmDate';
import { makePlant } from '../fixtures/plant.fixtures';

interface RenderedNode {
  type: unknown;
  props: {
    title?: string;
    disabled?: boolean;
    accessibilityRole?: string;
    accessibilityLabel?: string;
    accessibilityState?: { checked?: boolean };
    children?: React.ReactNode;
    onPress?: () => void;
  };
}
interface RenderedTree {
  root: { findAll: (predicate: (node: RenderedNode) => boolean) => RenderedNode[] };
}
const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => RenderedTree;
  act: (callback: () => void) => void;
};

const TODAY = farmDateKey(new Date())!;

function textOf(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node))
    return textOf(node.props.children);
  return '';
}

function render(element: React.ReactElement): RenderedTree {
  let tree!: RenderedTree;
  TestRenderer.act(() => {
    tree = TestRenderer.create(element);
  });
  return tree;
}

const allText = (tree: RenderedTree): string[] =>
  tree.root.findAll((node) => node.type === 'Text').map((node) => textOf(node.props.children));

function button(tree: RenderedTree, label: string): RenderedNode {
  const node = tree.root.findAll(
    (item) =>
      item.type === 'TouchableOpacity' &&
      (item.props.accessibilityLabel ?? textOf(item.props.children)).startsWith(label)
  )[0];
  if (!node) throw new Error(`no button "${label}"`);
  return node;
}

const press = (tree: RenderedTree, label: string): void =>
  TestRenderer.act(() => button(tree, label).props.onPress?.());

const checkedReason = (tree: RenderedTree): string | undefined =>
  tree.root.findAll(
    (node) => node.type === 'TouchableOpacity' && node.props.accessibilityState?.checked === true
  )[0]?.props.accessibilityLabel;

let consoleErrorSpy: jest.SpyInstance;
beforeAll(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterAll(() => consoleErrorSpy.mockRestore());
beforeEach(() => {
  mockPlatform.OS = 'android';
  mockOpenPicker.mockClear();
});

describe('FinishPlantSheet', () => {
  const tomato = makePlant({
    id: 't',
    name: 'Tomato #2',
    plant_variety: 'Tomato',
    lifecycle_type: 'annual',
    planting_date: addDaysToDateKey(TODAY, -200),
  });
  const mango = makePlant({
    id: 'm',
    name: 'Mango',
    plant_variety: 'Mango',
    plant_type: 'fruit_tree',
    lifecycle_type: 'permanent',
  });

  function open(
    plant = tomato,
    busy = false
  ): { tree: RenderedTree; onConfirm: jest.Mock; onClose: jest.Mock } {
    const onConfirm = jest.fn();
    const onClose = jest.fn();
    const tree = render(
      <FinishPlantSheet plant={plant} busy={busy} onClose={onClose} onConfirm={onConfirm} />
    );
    return { tree, onConfirm, onClose };
  }

  it('starts a seasonal crop on Harvested, today', () => {
    const { tree, onConfirm } = open();
    press(tree, 'Finish plant');
    expect(onConfirm).toHaveBeenCalledWith({ reason: 'harvested', finishedOn: TODAY });
  });

  it('presumes nothing for a tree, and waits for a reason', () => {
    const { tree, onConfirm } = open(mango);
    expect(checkedReason(tree)).toBeUndefined();
    expect(button(tree, 'Finish plant').props.disabled).toBe(true);
    press(tree, 'Finish plant');
    expect(onConfirm).not.toHaveBeenCalled();

    press(tree, 'Died');
    press(tree, 'Finish plant');
    expect(onConfirm).toHaveBeenCalledWith({ reason: 'died', finishedOn: TODAY });
  });

  it('starts on Replaced when it is opened to put another plant in', () => {
    const onConfirm = jest.fn();
    const tree = render(
      <FinishPlantSheet
        plant={mango}
        busy={false}
        initialReason="replaced"
        onClose={jest.fn()}
        onConfirm={onConfirm}
      />
    );
    press(tree, 'Finish plant');
    expect(onConfirm).toHaveBeenCalledWith({ reason: 'replaced', finishedOn: TODAY });
  });

  it('takes a past date, between planting and today', () => {
    const { tree, onConfirm } = open();
    press(tree, 'Finished on Today');
    const picker = mockOpenPicker.mock.calls[0]![0];
    expect(calendarDateKey(picker.minimumDate!)).toBe(addDaysToDateKey(TODAY, -200));
    expect(calendarDateKey(picker.maximumDate!)).toBe(TODAY);

    const lastMonth = addDaysToDateKey(TODAY, -30)!;
    const picked = calendarDateFromKey(lastMonth)!;
    TestRenderer.act(() =>
      picker.onValueChange({ nativeEvent: { timestamp: picked.getTime() } }, picked)
    );
    press(tree, 'Finish plant');
    expect(onConfirm).toHaveBeenCalledWith({ reason: 'harvested', finishedOn: lastMonth });
  });

  it('keeps the date when the picker is dismissed', () => {
    const { tree, onConfirm } = open();
    press(tree, 'Finished on Today');
    // The older `onChange` gets a date even from a dismissed picker, so the
    // sheet must not pass one.
    expect(mockOpenPicker.mock.calls[0]![0].onChange).toBeUndefined();
    press(tree, 'Finish plant');
    expect(onConfirm).toHaveBeenCalledWith({ reason: 'harvested', finishedOn: TODAY });
  });

  it('shows the calendar in the sheet on iOS', () => {
    mockPlatform.OS = 'ios';
    const { tree } = open();
    press(tree, 'Finished on Today');
    expect(mockOpenPicker).not.toHaveBeenCalled();
    expect(tree.root.findAll((node) => node.type === 'DateTimePicker')).toHaveLength(1);
  });

  it('cannot be sent twice while saving', () => {
    const { tree, onConfirm } = open(tomato, true);
    press(tree, 'Finishing…');
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe('FinishPlantCard', () => {
  const handlers = { onFinish: jest.fn(), onStillGrowing: jest.fn() };
  beforeEach(() => jest.clearAllMocks());

  it('asks about a crop past its season, with both answers', () => {
    const due = { daysSincePlanting: 210, daysPastSeason: 60 };
    const tree = render(<FinishPlantCard due={due} busy={false} {...handlers} />);
    expect(tree.root.findAll((n) => n.type === 'DetailCard')[0]?.props.title).toBe(
      'Is this crop finished?'
    );
    expect(allText(tree).some((text) => text.includes('210 days ago'))).toBe(true);
    press(tree, 'Finish');
    press(tree, 'Still growing');
    expect(handlers.onFinish).toHaveBeenCalledTimes(1);
    expect(handlers.onStillGrowing).toHaveBeenCalledTimes(1);
  });

  it('is one quiet button for every other plant', () => {
    const tree = render(<FinishPlantCard due={null} busy={false} {...handlers} />);
    expect(tree.root.findAll((n) => n.type === 'TouchableOpacity')).toHaveLength(1);
    press(tree, 'Finish this plant');
    expect(handlers.onFinish).toHaveBeenCalledTimes(1);
  });

  it('adds a quiet ratoon button for a harvested crop that can be kept', () => {
    const onKeepRatoon = jest.fn();
    const tree = render(
      <FinishPlantCard
        due={null}
        busy={false}
        canRatoon
        onKeepRatoon={onKeepRatoon}
        {...handlers}
      />
    );
    press(tree, 'Keep as a ratoon');
    expect(onKeepRatoon).toHaveBeenCalledTimes(1);
    expect(handlers.onFinish).not.toHaveBeenCalled();
  });
});

describe('LongCropEndCard', () => {
  const handlers = { onKeepRatoon: jest.fn(), onReplace: jest.fn(), onStillGrowing: jest.fn() };
  beforeEach(() => jest.clearAllMocks());
  const titleOf = (tree: RenderedTree): string | undefined =>
    tree.root.findAll((n) => n.type === 'DetailCard')[0]?.props.title;

  it('offers a ratoon, a new plant, or to wait', () => {
    const end = { question: 'ratoon', waitingDays: 3, message: 'Keep one sucker.' } as const;
    const tree = render(<LongCropEndCard end={end} busy={false} {...handlers} />);
    expect(titleOf(tree)).toBe('Keep it as a ratoon?');
    expect(allText(tree)).toContain('Keep one sucker.');
    press(tree, 'Keep as ratoon');
    press(tree, 'Replace');
    press(tree, 'Still growing');
    for (const handler of Object.values(handlers)) expect(handler).toHaveBeenCalledTimes(1);
  });

  it('offers no ratoon once it is time to replace the plant', () => {
    const end = { question: 'replace', waitingDays: 3, message: 'It is 5 years old.' } as const;
    const tree = render(<LongCropEndCard end={end} busy={false} {...handlers} />);
    expect(titleOf(tree)).toBe('Time to replace it?');
    expect(() => button(tree, 'Keep as ratoon')).toThrow();
  });
});

describe('FinishedPlantBanner', () => {
  const over = { archived_at: '2026-06-04T06:00:00.000Z', cleared_date: '2026-06-04' };

  it('says how and when the crop ended, and offers what can follow', () => {
    const onBringBack = jest.fn();
    const onPlantAgain = jest.fn();
    const plant = makePlant({ ...over, finish_reason: 'died' });
    const tree = render(
      <FinishedPlantBanner
        plant={plant}
        busy={false}
        onBringBack={onBringBack}
        onPlantAgain={onPlantAgain}
      />
    );
    expect(allText(tree)[0]).toBe('Died on Jun 4, 2026');
    press(tree, 'Bring back');
    press(tree, 'Plant again');
    expect(onBringBack).toHaveBeenCalledTimes(1);
    expect(onPlantAgain).toHaveBeenCalledTimes(1);
  });

  it('links to the bed for the next crop, only when there is a bed to open', () => {
    const banner = (onPlanNext?: () => void): RenderedTree =>
      render(
        <FinishedPlantBanner
          plant={makePlant(over)}
          busy={false}
          onBringBack={jest.fn()}
          onPlantAgain={jest.fn()}
          onPlanNext={onPlanNext}
        />
      );
    const onPlanNext = jest.fn();
    press(banner(onPlanNext), 'What to plant next');
    expect(onPlanNext).toHaveBeenCalledTimes(1);
    expect(() => button(banner(), 'What to plant next')).toThrow();
  });

  it('reads "Finished" for a crop closed before reasons existed', () => {
    const tree = render(
      <FinishedPlantBanner
        plant={makePlant(over)}
        busy={false}
        onBringBack={jest.fn()}
        onPlantAgain={jest.fn()}
      />
    );
    expect(allText(tree)[0]).toBe('Finished on Jun 4, 2026');
  });
});
