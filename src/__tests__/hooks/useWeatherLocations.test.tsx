/* The repository's Jest preset is Node-only, so this test stubs the service
 * boundaries (never Firestore itself) and drives the hook through a probe. */
/* eslint-disable import/first */
jest.mock('@/services/locations', () => ({
  getLocationConfig: jest.fn(),
  getStoredLocationConfig: jest.fn(),
}));
jest.mock('@/services/farmCapacity', () => ({
  getFarmConfig: jest.fn(),
}));
/** Brings the screen back. The first focus is the mount, so that one runs by itself. */
let mockReturn: (() => void) | undefined;
jest.mock('@/hooks/useOnReturn', () => ({
  useOnReturn: (callback: () => void) => {
    mockReturn = callback;
    const { useEffect } = jest.requireActual('react') as typeof import('react');
    useEffect(() => callback(), [callback]);
  },
}));
jest.mock('@/services/weather', () => ({
  resolveWeatherCoords: (
    profile: { latitude?: number | null; longitude?: number | null } | undefined
  ) =>
    profile?.latitude != null && profile.longitude != null
      ? { lat: profile.latitude, lng: profile.longitude, source: 'plot' }
      : { lat: 8.08, lng: 77.54, source: 'default' },
}));

import React from 'react';
import { useWeatherLocations } from '@/hooks/useWeatherLocations';
import type { UseWeatherLocationsResult } from '@/hooks/useWeatherLocations';
import { getLocationConfig, getStoredLocationConfig } from '@/services/locations';
import { getFarmConfig } from '@/services/farmCapacity';
import type { LocationConfig } from '@/types/database.types';

const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => { unmount: () => void };
  act: (callback: () => void | Promise<void>) => Promise<void>;
};

const mockStored = getStoredLocationConfig as jest.Mock;
const mockRemote = getLocationConfig as jest.Mock;
const mockFarm = getFarmConfig as jest.Mock;

let latest: UseWeatherLocationsResult;

function Probe(): null {
  const value = useWeatherLocations();
  // Captured in an effect rather than during render (react-hooks/globals).
  React.useEffect(() => {
    latest = value;
  });
  return null;
}

async function mount(): Promise<{ unmount: () => void }> {
  let tree!: { unmount: () => void };
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(<Probe />);
  });
  return tree;
}

const config = (parents: string[]): LocationConfig => ({
  parentLocations: parents,
  childLocations: [],
  parentLocationProfiles: Object.fromEntries(
    parents.map((name, i) => [name, { latitude: 8 + i, longitude: 77 + i }])
  ),
});

describe('useWeatherLocations', () => {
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
    mockFarm.mockResolvedValue({ families_count: 1, goals: [], district: 'Kanyakumari' });
  });

  // getLocationConfig is a Firestore round trip on a cold start, and every
  // forecast request used to wait for it before it could begin.
  it('builds the plots from the stored config before the server answers', async () => {
    mockStored.mockResolvedValue(config(['Home', 'River']));
    mockRemote.mockReturnValue(new Promise<LocationConfig>(() => undefined));

    const tree = await mount();

    expect(latest.loading).toBe(false);
    expect(latest.plots.map((plot) => plot.name)).toEqual(['Home', 'River']);
    tree.unmount();
  });

  it('adopts the server config when it differs', async () => {
    mockStored.mockResolvedValue(config(['Home']));
    mockRemote.mockResolvedValue(config(['Home', 'River']));

    const tree = await mount();

    expect(latest.plots.map((plot) => plot.name)).toEqual(['Home', 'River']);
    tree.unmount();
  });

  it('keeps the same plots array when the server agrees with the stored copy', async () => {
    let resolveRemote!: (value: LocationConfig) => void;
    mockStored.mockResolvedValue(config(['Home', 'River']));
    mockRemote.mockReturnValue(new Promise<LocationConfig>((resolve) => (resolveRemote = resolve)));

    const tree = await mount();
    const fromStore = latest.plots;
    await TestRenderer.act(async () => resolveRemote(config(['Home', 'River'])));

    expect(latest.plots).toBe(fromStore);
    tree.unmount();
  });

  // Both weather tabs stay mounted behind My Farm, so an edit there went unseen
  // until the app was restarted.
  it('uses a moved pin and a new plot once the screen comes back', async () => {
    mockStored.mockResolvedValue(config(['Home']));
    mockRemote.mockResolvedValue(config(['Home']));
    const tree = await mount();

    const edited = config(['Home', 'River']);
    edited.parentLocationProfiles!.Home = { latitude: 10.79, longitude: 78.7 };
    mockStored.mockResolvedValue(edited);
    mockRemote.mockClear();
    await TestRenderer.act(async () => mockReturn?.());

    expect(latest.plots).toEqual([
      { name: 'Home', lat: 10.79, lng: 78.7, source: 'plot' },
      { name: 'River', lat: 9, lng: 78, source: 'plot' },
    ]);
    expect(mockRemote).not.toHaveBeenCalled(); // the device copy already has the edit
    tree.unmount();
  });

  it('keeps the same plots array when nothing was edited', async () => {
    mockStored.mockResolvedValue(config(['Home', 'River']));
    mockRemote.mockResolvedValue(config(['Home', 'River']));
    const tree = await mount();
    const before = latest.plots;
    mockStored.mockResolvedValue(config(['Home', 'River']));

    await TestRenderer.act(async () => mockReturn?.());

    expect(latest.plots).toBe(before);
    tree.unmount();
  });

  it('keeps its plots when the device copy cannot be read', async () => {
    mockStored.mockResolvedValue(config(['Home']));
    mockRemote.mockResolvedValue(config(['Home']));
    const tree = await mount();
    mockStored.mockRejectedValue(new Error('storage'));

    await TestRenderer.act(async () => mockReturn?.());

    expect(latest.plots.map((plot) => plot.name)).toEqual(['Home']);
    tree.unmount();
  });

  it('reads the device copy once on opening, not again for the first focus', async () => {
    mockStored.mockResolvedValue(config(['Home']));
    mockRemote.mockResolvedValue(config(['Home']));

    const tree = await mount();

    expect(mockStored).toHaveBeenCalledTimes(1);
    tree.unmount();
  });

  it('falls back to the district plot when nothing is configured', async () => {
    mockStored.mockResolvedValue(config([]));
    mockRemote.mockResolvedValue(config([]));

    const tree = await mount();

    expect(latest.plots).toEqual([
      { name: 'Kanyakumari', lat: 8.08, lng: 77.54, source: 'default' },
    ]);
    tree.unmount();
  });

  it('falls back to a default plot when the stored reads fail', async () => {
    mockStored.mockRejectedValue(new Error('storage'));

    const tree = await mount();

    expect(latest.loading).toBe(false);
    expect(latest.plots.map((plot) => plot.name)).toEqual(['My Farm']);
    tree.unmount();
  });
});
