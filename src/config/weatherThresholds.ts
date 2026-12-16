/**
 * Every number the app judges a forecast by, in one place.
 *
 * Each value says where it comes from. Most are the app's own working rules,
 * tuned for a Kanyakumari kitchen garden rather than taken from a published
 * standard; where an official figure exists (India Meteorological Department),
 * it is quoted beside the rule so the two can be compared, and the one label
 * that names an official category uses the official value.
 *
 * Pure constants: no imports, so any layer can read them.
 */

/**
 * A day counts as wet — rain advisories, rain markers, the brief's rain line —
 * from this much forecast rain.
 *
 * App rule. For comparison, IMD counts a "rainy day" from 2.5 mm.
 */
export const SHOWERS_MM = 2;

/**
 * Below this a day reads as dry ("<1 mm" in the forecast rows), and the
 * brief's "rain before you can do it" line only speaks on a day drier than it.
 *
 * App rule: under a millimetre does not wet the root zone.
 */
export const DRY_DAY_MM = 1;

/**
 * The "Heavy rain" label for a day the provider gave no weather code for (an
 * old cached entry), judged by rainfall alone.
 *
 * IMD's category: heavy rainfall is 64.5–115.5 mm in a day (15.6–64.4 mm is
 * moderate, 2.5–15.5 mm is light). Days with a weather code use the provider's
 * own WMO intensity instead, which describes how hard it rains, not how much.
 */
export const HEAVY_RAIN_MM = 64.5;

/**
 * A clear or partly cloudy day at or above this maximum reads as "Hot".
 *
 * App rule: a plain-language warning for watering and transplanting, not a
 * heat-wave call. For comparison, IMD's heat-wave criterion for coastal
 * stations starts at 37 °C (40 °C in the plains).
 */
export const HOT_C = 35;

/**
 * Forecast rain at or above this soaks the root zone enough to stand in for a
 * watering, so the Care Plan offers to move that day's watering past it.
 *
 * App rule.
 */
export const RAIN_MOVE_MIN_MM = 10;

/**
 * A spray task on a day whose peak 10 m wind reaches this gets a wind chip.
 *
 * App rule. It compares the day's peak, which usually falls in the afternoon,
 * while spraying is done at dawn or dusk — so it errs towards warning.
 */
export const SPRAY_WIND_KPH = 20;

/**
 * A forecast younger than this is served without asking the provider again;
 * an older one is shown as stale.
 *
 * App rule: Open-Meteo refreshes its models every few hours.
 */
export const WEATHER_FRESH_MS = 3 * 60 * 60 * 1000;

/**
 * A forecast older than this can still describe the coming days, but it no
 * longer offers to move waterings: the rain it promised may have changed.
 *
 * App rule.
 */
export const RAIN_MOVE_MAX_FORECAST_AGE_MS = 24 * 60 * 60 * 1000;
