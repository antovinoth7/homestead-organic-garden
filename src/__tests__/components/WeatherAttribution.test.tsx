/* The repository's Jest preset is Node-only, so this test supplies the minimal
 * native host boundary needed to render the component and press its links. */
/* eslint-disable import/first */
jest.mock('react-native', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const host = (name: string) =>
    function Host({ children, ...props }: { children?: React.ReactNode }) {
      return React.createElement(name, props, children);
    };
  return {
    Text: host('Text'),
    View: host('View'),
    Linking: { openURL: jest.fn() },
  };
});
jest.mock('@/theme', () => ({ useTheme: () => ({}) }));
jest.mock('@/styles/weatherAttributionStyles', () => ({ createStyles: () => ({}) }));

import React from 'react';
import { Linking } from 'react-native';
import { WeatherAttribution } from '@/components/WeatherAttribution';

interface Rendered {
  root: { findByProps: (props: Record<string, unknown>) => { props: { onPress: () => void } } };
}

const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => Rendered;
  act: (callback: () => void) => void;
};

const mockOpen = Linking.openURL as jest.Mock;

describe('WeatherAttribution', () => {
  let consoleErrorSpy: jest.SpyInstance;
  let rendered: Rendered;

  beforeAll(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterAll(() => consoleErrorSpy.mockRestore());

  beforeEach(() => {
    mockOpen.mockReset().mockResolvedValue(undefined);
    TestRenderer.act(() => {
      rendered = TestRenderer.create(<WeatherAttribution />);
    });
  });

  // Open-Meteo's free terms ask for both, wherever its figures are shown.
  it.each([
    ['Weather data by Open-Meteo', 'https://open-meteo.com/'],
    ['Licence: CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
  ])('opens the right page from "%s"', (accessibilityLabel, url) => {
    rendered.root.findByProps({ accessibilityLabel }).props.onPress();
    expect(mockOpen).toHaveBeenCalledTimes(1);
    expect(mockOpen).toHaveBeenCalledWith(url);
  });

  it('stays quiet when the phone cannot open a link', async () => {
    mockOpen.mockRejectedValue(new Error('no browser'));
    const press = rendered.root.findByProps({ accessibilityLabel: 'Licence: CC BY 4.0' }).props;
    expect(() => press.onPress()).not.toThrow();
    await Promise.resolve();
  });
});
