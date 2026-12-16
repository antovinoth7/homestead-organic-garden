import { SPRAY_WIND_KPH } from '@/config/weatherThresholds';
import { isRainPredictedOnDate } from '@/services/weatherLogic';
import type { TaskType, WeatherForecast } from '@/types/database.types';
import type { VisualIconKey } from '@/types/visual.types';
import { locationKey } from '@/utils/locationHelpers';
import type { PlotAssignable } from '@/utils/plotGrouping';
import { forecastDateKey } from '@/utils/weatherWords';

export interface TaskWeatherAdvisory {
  iconKey: VisualIconKey;
  /** The full advice, for the task detail sheet. */
  text: string;
  /** One word for the card chip — the plot banner and the sheet carry the rest. */
  label: 'Rain' | 'Wind';
}

/** Joins forecasts to tasks through the shared plot resolver—never by list order. */
export function resolveTaskForecast(
  task: PlotAssignable,
  byPlotName: ReadonlyMap<string, WeatherForecast | null>,
  resolveTaskPlotId: (value: PlotAssignable) => string
): WeatherForecast | null {
  const taskPlotKey = locationKey(resolveTaskPlotId(task));
  for (const [plotName, forecast] of byPlotName) {
    if (locationKey(plotName) === taskPlotKey) return forecast;
  }
  return null;
}

/**
 * Weather is advisory only: missing or out-of-range data produces no claim.
 *
 * Late work is done today, so an overdue task is judged by today's weather.
 * Its own due date has already left the forecast, which used to leave an
 * overdue watering on a rainy day with no advice at all.
 */
export function getTaskWeatherAdvisory(
  taskType: TaskType,
  forecast: WeatherForecast | null,
  dueAt: Date,
  now: Date = new Date()
): TaskWeatherAdvisory | null {
  const workDay = dueAt.getTime() < now.getTime() ? now : dueAt;
  const rainExpected = isRainPredictedOnDate(forecast, workDay);
  const dueKey = forecast ? forecastDateKey(workDay, forecast.timezone) : null;
  const windSpeed = dueKey
    ? forecast?.daily.find((day) => day.date === dueKey)?.windSpeedMaxKph
    : null;
  const strongWindExpected =
    taskType === 'spray' && windSpeed != null && windSpeed >= SPRAY_WIND_KPH;
  if (!rainExpected && !strongWindExpected) return null;

  if (strongWindExpected && !rainExpected) {
    return {
      iconKey: 'general.warning',
      text: 'Strong wind expected — review spraying',
      label: 'Wind',
    };
  }

  const textByType: Partial<Record<TaskType, string>> = {
    water: 'Rain expected — check soil first',
    spray: 'Rain expected — review the spray window',
    fertilise: 'Rain expected — check runoff and timing',
    harvest: 'Rain expected — pick or protect produce',
    harvest_leaves: 'Rain expected — pick or protect produce',
    cultivating: 'Rain expected — check drainage and waterlogging',
    transplanting: 'Rain expected — check drainage and waterlogging',
    weeding: 'Rain expected — check field conditions',
  };

  const text = textByType[taskType];
  return text ? { iconKey: 'weather.rain', text, label: 'Rain' } : null;
}
