/* The repository's Jest preset is Node-only, so this test supplies a minimal
 * native host boundary for the notice's text and its Retry target. */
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
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('@/theme', () => ({ useTheme: () => ({}) }));
jest.mock('@/styles/refreshNoticeStyles', () => ({
  createStyles: () => new Proxy({}, { get: (_target, property) => String(property) }),
}));

import React from 'react';
import { RefreshNotice } from '@/components/today/RefreshNotice';

interface RenderedNode {
  type: unknown;
  props: {
    style?: unknown;
    children?: unknown;
    onPress?: () => void;
    accessibilityRole?: string;
    accessibilityLabel?: string;
  };
}

interface RenderedTree {
  root: { findAll: (predicate: (node: RenderedNode) => boolean) => RenderedNode[] };
}

const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => RenderedTree;
  act: (callback: () => void) => void;
};

describe('RefreshNotice', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeAll(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterAll(() => consoleErrorSpy.mockRestore());

  function render(onRetry: jest.Mock) {
    let rendered!: RenderedTree;
    TestRenderer.act(() => {
      rendered = TestRenderer.create(
        <RefreshNotice detail="Showing data from 9:42 am" onRetry={onRetry} />
      );
    });
    return rendered;
  }

  const text = (rendered: RenderedTree, style: string) =>
    rendered.root
      .findAll((node) => node.type === 'Text' && node.props.style === style)
      .map((node) => node.props.children);

  it('states the failure and how old the data is', () => {
    const rendered = render(jest.fn());
    expect(text(rendered, 'title')).toEqual(["Couldn't refresh"]);
    expect(text(rendered, 'detail')).toEqual(['Showing data from 9:42 am']);
  });

  it('is announced as an alert', () => {
    const rendered = render(jest.fn());
    const notice = rendered.root.findAll(
      (node) => node.type === 'View' && node.props.style === 'notice'
    )[0];
    expect(notice?.props.accessibilityRole).toBe('alert');
  });

  it('retries from its button', () => {
    const onRetry = jest.fn();
    const rendered = render(onRetry);
    const retry = rendered.root.findAll(
      (node) => node.type === 'TouchableOpacity' && node.props.style === 'retry'
    )[0];
    expect(retry?.props.accessibilityLabel).toBe('Retry refreshing Today');
    TestRenderer.act(() => retry?.props.onPress?.());
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
