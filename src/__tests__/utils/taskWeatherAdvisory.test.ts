import type { TaskType, WeatherForecast } from '@/types/database.types';
import { groupByPlot } from '@/utils/plotGrouping';
import { getTaskWeatherAdvisory, resolveTaskForecast } from '@/utils/taskWeatherAdvisory';
import { makePlant } from '../fixtures/plant.fixtures';
import { makeTaskTemplate } from '../fixtures/task.fixtures';

const forecast: WeatherForecast = {
  latitude: 8.1,
  longitude: 77.5,
  timezone: 'Asia/Kolkata',
  fetched_at: '2026-08-22T00:00:00.000Z',
  daily: [
    {
      date: '2026-08-23',
      tempMaxC: 31,
      tempMinC: 24,
      precipitationMm: 12,
      weatherCode: 61,
      precipitationProbabilityPct: 80,
    },
  ],
};

const dueAt = new Date('2026-08-23T12:30:00.000Z');
const THE_DAY_BEFORE = new Date('2026-08-22T06:30:00.000Z');
const THAT_MORNING = new Date('2026-08-23T02:30:00.000Z');

describe('getTaskWeatherAdvisory', () => {
  it.each<[TaskType, string]>([
    ['water', 'check soil'],
    ['spray', 'spray window'],
    ['fertilise', 'runoff'],
    ['harvest', 'pick or protect'],
    ['cultivating', 'drainage'],
  ])('gives task-specific advisory text for %s', (taskType, words) => {
    expect(getTaskWeatherAdvisory(taskType, forecast, dueAt, THE_DAY_BEFORE)?.text).toContain(
      words
    );
  });

  it('gives the card a one-word label', () => {
    expect(getTaskWeatherAdvisory('water', forecast, dueAt, THE_DAY_BEFORE)?.label).toBe('Rain');
  });

  it('never treats an unavailable forecast as no rain advice', () => {
    expect(getTaskWeatherAdvisory('water', null, dueAt, THE_DAY_BEFORE)).toBeNull();
  });

  // Late work is done today. Its own due date has left the forecast, so a late
  // watering on a wet day used to get no advice at all.
  it('judges late work by today', () => {
    const threeDaysLate = new Date('2026-08-20T12:30:00.000Z');
    expect(getTaskWeatherAdvisory('water', forecast, threeDaysLate, THAT_MORNING)?.text).toBe(
      'Rain expected — check soil first'
    );
  });

  // A forecast fetched yesterday still holds yesterday.
  it('does not repeat yesterday’s rain on a dry day', () => {
    const wetThenDry: WeatherForecast = {
      ...forecast,
      daily: [
        { ...forecast.daily[0]!, date: '2026-08-22', precipitationMm: 20 },
        { ...forecast.daily[0]!, date: '2026-08-23', precipitationMm: 0 },
      ],
    };
    const dueYesterday = new Date('2026-08-22T12:30:00.000Z');
    expect(getTaskWeatherAdvisory('water', wetThenDry, dueYesterday, THAT_MORNING)).toBeNull();
  });

  it('does not add a warning when the due date is outside available data', () => {
    expect(
      getTaskWeatherAdvisory(
        'water',
        forecast,
        new Date('2026-08-30T12:30:00.000Z'),
        THE_DAY_BEFORE
      )
    ).toBeNull();
  });

  it('warns about strong wind for spraying even when rain is not forecast', () => {
    const windy: WeatherForecast = {
      ...forecast,
      daily: [{ ...forecast.daily[0]!, precipitationMm: 0, windSpeedMaxKph: 25 }],
    };
    expect(getTaskWeatherAdvisory('spray', windy, dueAt, THE_DAY_BEFORE)?.text).toContain(
      'Strong wind'
    );
    expect(getTaskWeatherAdvisory('water', windy, dueAt, THE_DAY_BEFORE)).toBeNull();
  });

  it.each([
    [19.9, undefined],
    [20, 'Wind'],
  ])('at %s km/h gives a spray task the chip %s', (windSpeedMaxKph, label) => {
    const windy: WeatherForecast = {
      ...forecast,
      daily: [{ ...forecast.daily[0]!, precipitationMm: 0, windSpeedMaxKph }],
    };
    expect(getTaskWeatherAdvisory('spray', windy, dueAt, THE_DAY_BEFORE)?.label).toBe(label);
  });

  it('assigns each task only its own plot forecast', () => {
    const homePlant = makePlant({ id: 'home-plant', location: 'Home farm' });
    const fieldPlant = makePlant({ id: 'field-plant', location: 'Paddy land' });
    const homeTask = makeTaskTemplate({ id: 'home-task', plant_id: homePlant.id });
    const fieldTask = makeTaskTemplate({ id: 'field-task', plant_id: fieldPlant.id });
    const grouping = groupByPlot({
      parentLocations: ['Home farm', 'Paddy land'],
      fallbackName: 'Kanyakumari',
      plants: [homePlant, fieldPlant],
      beds: [],
      tasks: [homeTask, fieldTask],
      logs: [],
      alerts: [],
    });
    const dryForecast: WeatherForecast = { ...forecast, latitude: 9.2, daily: [] };
    const byPlot = new Map<string, WeatherForecast | null>([
      ['Home farm', forecast],
      ['Paddy land', dryForecast],
    ]);

    expect(resolveTaskForecast(homeTask, byPlot, grouping.resolveTaskPlotId)).toBe(forecast);
    expect(resolveTaskForecast(fieldTask, byPlot, grouping.resolveTaskPlotId)).toBe(dryForecast);
    expect(
      resolveTaskForecast(
        makeTaskTemplate({ plant_id: null, bed_id: null }),
        byPlot,
        grouping.resolveTaskPlotId
      )
    ).toBeNull();
  });
});
