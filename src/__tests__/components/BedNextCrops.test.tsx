/* The repository's Jest preset is Node-only, so this test supplies a minimal
 * native host boundary for the bed page's next-crop chips. */
/* eslint-disable import/first */
jest.mock('react-native', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const host = (name: string) =>
    function Host({ children, ...props }: { children?: React.ReactNode }) {
      return React.createElement(name, props, children);
    };
  return {
    Text: host('Text'),
    TouchableOpacity: host('TouchableOpacity'),
    View: host('View'),
  };
});
jest.mock('@expo/vector-icons/Ionicons', () => ({ __esModule: true, default: () => null }));
jest.mock('@/theme', () => ({ useTheme: () => ({}) }));
jest.mock('@/styles/bedDetailStyles', () => ({
  createStyles: () => new Proxy({}, { get: (_target, property) => String(property) }),
}));

import React from 'react';
import { BedNextCrops } from '@/components/BedNextCrops';
import type { UseNextCropsResult } from '@/hooks/useNextCrops';

interface RenderedNode {
  type: unknown;
  props: { accessibilityLabel?: string; children?: React.ReactNode; onPress?: () => void };
}
interface RenderedTree {
  root: { findAll: (predicate: (node: RenderedNode) => boolean) => RenderedNode[] };
}
const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => RenderedTree;
  act: (callback: () => void) => void;
};

let consoleErrorSpy: jest.SpyInstance;
beforeAll(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterAll(() => consoleErrorSpy.mockRestore());

function render(
  nextCrops: Partial<UseNextCropsResult>,
  onSelect: (name: string) => void = jest.fn()
): RenderedTree {
  let tree!: RenderedTree;
  const all = { plantNow: [], alsoSuits: [], restEndsIn: null, ...nextCrops };
  TestRenderer.act(() => {
    tree = TestRenderer.create(<BedNextCrops nextCrops={all} onSelect={onSelect} />);
  });
  return tree;
}

const texts = (tree: RenderedTree): React.ReactNode[] =>
  tree.root.findAll((node) => node.type === 'Text').map((node) => node.props.children);

describe('BedNextCrops', () => {
  it('keeps crops in their planting month apart from those with no month on record', () => {
    const tree = render({ plantNow: ['Radish'], alsoSuits: ['Groundnut'] });
    expect(texts(tree)).toEqual([
      'What to plant next',
      'Plant now',
      'Radish',
      'Also suits this bed',
      'No planting month on record, so check the season first.',
      'Groundnut',
    ]);
  });

  it('names the month a resting bed is free again', () => {
    const tree = render({ plantNow: ['Cowpea'], restEndsIn: 'February' });
    expect(texts(tree)).toContain('When the rest ends, in February');
    expect(texts(tree)).not.toContain('Plant now');
  });

  it('opens the form for the crop tapped', () => {
    const onSelect = jest.fn();
    const tree = render({ plantNow: ['Radish', 'Beetroot'] }, onSelect);
    const chip = tree.root.findAll(
      (node) =>
        node.type === 'TouchableOpacity' &&
        node.props.accessibilityLabel === 'Plant Beetroot in this bed'
    )[0];
    TestRenderer.act(() => chip?.props.onPress?.());
    expect(onSelect).toHaveBeenCalledWith('Beetroot');
  });

  it('shows nothing when no crop suits', () => {
    expect(texts(render({}))).toEqual([]);
  });
});
