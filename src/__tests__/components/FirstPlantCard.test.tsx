/* The repository's Jest preset is Node-only, so this test supplies a minimal
 * native host boundary for the card's two press targets. */
/* eslint-disable import/first, @typescript-eslint/explicit-function-return-type */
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
jest.mock('@/theme', () => ({ useTheme: () => ({}) }));
jest.mock('@/styles/firstPlantCardStyles', () => ({
  createStyles: () => new Proxy({}, { get: (_target, property) => String(property) }),
}));

import React from 'react';
import { FirstPlantCard } from '@/components/today/FirstPlantCard';

interface RenderedNode {
  type: unknown;
  props: { style?: unknown; onPress?: () => void; accessibilityLabel?: string };
}

interface RenderedTree {
  root: { findAll: (predicate: (node: RenderedNode) => boolean) => RenderedNode[] };
}

const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => RenderedTree;
  act: (callback: () => void) => void;
};

describe('FirstPlantCard', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeAll(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterAll(() => consoleErrorSpy.mockRestore());

  function render(onPressAddPlant: jest.Mock, onPressAddBed: jest.Mock) {
    let rendered!: RenderedTree;
    TestRenderer.act(() => {
      rendered = TestRenderer.create(
        <FirstPlantCard onPressAddPlant={onPressAddPlant} onPressAddBed={onPressAddBed} />
      );
    });
    return rendered;
  }

  const target = (rendered: RenderedTree, style: string) =>
    rendered.root.findAll(
      (node) => node.type === 'TouchableOpacity' && node.props.style === style
    )[0];

  it('opens the plant form from the button, and only that', () => {
    const onPressAddPlant = jest.fn();
    const onPressAddBed = jest.fn();
    const rendered = render(onPressAddPlant, onPressAddBed);

    TestRenderer.act(() => target(rendered, 'button')?.props.onPress?.());
    expect(onPressAddPlant).toHaveBeenCalledTimes(1);
    expect(onPressAddBed).not.toHaveBeenCalled();
  });

  it('offers beds as the other way in', () => {
    const onPressAddPlant = jest.fn();
    const onPressAddBed = jest.fn();
    const rendered = render(onPressAddPlant, onPressAddBed);

    TestRenderer.act(() => target(rendered, 'link')?.props.onPress?.());
    expect(onPressAddBed).toHaveBeenCalledTimes(1);
    expect(onPressAddPlant).not.toHaveBeenCalled();
  });

  it('says where each target goes', () => {
    const rendered = render(jest.fn(), jest.fn());
    expect(target(rendered, 'button')?.props.accessibilityLabel).toBe(
      'Add a plant. Opens the plant form.'
    );
    expect(target(rendered, 'link')?.props.accessibilityLabel).toBe(
      'Add a bed. Opens the beds tab.'
    );
  });
});
