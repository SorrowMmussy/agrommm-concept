/**
 * "Is it time to apply?": everything that can be decided without a browser.
 * The verdict rules, the check of the weather service's answer, the request
 * address, the place a forecast is for, and the rules of the one-hour cache.
 * The settings live in src/data/apply-rules.ts.
 */
import { round } from './format';
import { roundCoord, withinBounds, COORD_DECIMALS, type Bounds, type NamedPlace } from './geo';

// ---- Verdict rules ----

export const verdicts = ['good', 'wait', 'rain', 'unknown'] as const;
/** `unknown`: the forecast has no soil temperature for that day. */
export type Verdict = (typeof verdicts)[number];

export interface ApplyRules {
  /** A day is "wait" while its mean soil temperature is below this, °C. */
  minSoilTempC: number;
  /** A warm day is "rain risk" when more rain than this falls, mm. */
  heavyRainMm: number;
}

/**
 * The verdict of one day.
 *  - no soil temperature: `unknown`
 *  - soil colder than the minimum: `wait` (whatever the rain: cold soil is the first obstacle)
 *  - warm enough, but more rain than the limit: `rain`
 *  - otherwise: `good`
 * Exactly the minimum temperature is warm enough; exactly the rain limit is not yet heavy rain.
 */
export function dayVerdict(soilMeanC: number | null, rainMm: number | null, rules: ApplyRules): Verdict {
  if (soilMeanC === null || !Number.isFinite(soilMeanC)) return 'unknown';
  if (soilMeanC < rules.minSoilTempC) return 'wait';
  if (rainMm !== null && rainMm > rules.heavyRainMm) return 'rain';
  return 'good';
}

// ---- The forecast, as the site uses it ----

export interface ForecastHour {
  /** Local time of the place, `YYYY-MM-DDTHH:MM`. */
  time: string;
  /** Soil temperature 6 cm deep, °C. `null`: no reading. */
  soilC: number | null;
  /** Precipitation in the hour before this time, mm. */
  rainMm: number | null;
}

export interface ForecastDay {
  /** Local date, `YYYY-MM-DD`. */
  date: string;
  airMinC: number | null;
  airMaxC: number | null;
  /** Precipitation over the day, mm. */
  rainMm: number | null;
}

export interface Forecast {
  hours: ForecastHour[];
  days: ForecastDay[];
}

/** One day as the page shows it: the day's figures and its verdict. */
export interface DayOutlook extends ForecastDay {
  soilMeanC: number | null;
  soilMinC: number | null;
  soilMaxC: number | null;
  verdict: Verdict;
}

// ---- Checking the answer of the weather service ----

const HOUR = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Open-Meteo forecasts at most 16 days. Anything longer is not an answer to our question. */
const MAX_DAYS = 16;
/** Outside these limits a number is a fault, not weather. */
const TEMP_LIMITS_C = { min: -90, max: 90 };
const RAIN_LIMITS_MM = { min: 0, max: 2000 };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A list of time stamps of one shape, in rising order, or null. */
function timeList(value: unknown, shape: RegExp, maxLength: number): string[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > maxLength) return null;
  const list: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !shape.test(item)) return null;
    if (list.length > 0 && item <= list[list.length - 1]) return null;
    list.push(item);
  }
  return list;
}

/** A list of `length` readings, each a number within the limits or null (no reading), or null. */
function readingList(value: unknown, length: number, limits: { min: number; max: number }): (number | null)[] | null {
  if (!Array.isArray(value) || value.length !== length) return null;
  const list: (number | null)[] = [];
  for (const item of value) {
    if (item === null) list.push(null);
    else if (typeof item === 'number' && Number.isFinite(item) && item >= limits.min && item <= limits.max) list.push(item);
    else return null;
  }
  return list;
}

/** A unit the service names must be the one we expect. A missing unit table is accepted. */
const unitIs = (units: unknown, key: string, expected: string): boolean =>
  !isRecord(units) || units[key] === undefined || units[key] === expected;

/**
 * Turns the JSON of an Open-Meteo forecast into a `Forecast`, or returns null
 * when it does not have exactly the shape we asked for. Nothing from the
 * answer is used before it passes this check, the cached copy included.
 */
export function parseForecast(json: unknown): Forecast | null {
  if (!isRecord(json) || !isRecord(json.hourly) || !isRecord(json.daily)) return null;
  const { hourly, daily } = json;
  if (!unitIs(json.hourly_units, 'soil_temperature_6cm', '°C') || !unitIs(json.hourly_units, 'precipitation', 'mm')) return null;
  if (!unitIs(json.daily_units, 'temperature_2m_max', '°C') || !unitIs(json.daily_units, 'precipitation_sum', 'mm')) return null;

  const hourTimes = timeList(hourly.time, HOUR, MAX_DAYS * 24);
  const dates = timeList(daily.time, DATE, MAX_DAYS);
  if (!hourTimes || !dates) return null;

  const soil = readingList(hourly.soil_temperature_6cm, hourTimes.length, TEMP_LIMITS_C);
  const hourRain = readingList(hourly.precipitation, hourTimes.length, RAIN_LIMITS_MM);
  const airMax = readingList(daily.temperature_2m_max, dates.length, TEMP_LIMITS_C);
  const airMin = readingList(daily.temperature_2m_min, dates.length, TEMP_LIMITS_C);
  const dayRain = readingList(daily.precipitation_sum, dates.length, RAIN_LIMITS_MM);
  if (!soil || !hourRain || !airMax || !airMin || !dayRain) return null;

  return {
    hours: hourTimes.map((time, i) => ({ time, soilC: soil[i], rainMm: hourRain[i] })),
    days: dates.map((date, i) => ({ date, airMinC: airMin[i], airMaxC: airMax[i], rainMm: dayRain[i] })),
  };
}

// ---- From hours to days ----

/** A day needs soil readings for at least half its hours before a mean is shown. */
const MIN_HOURS_FOR_MEAN = 12;

const present = (value: number | null): value is number => value !== null;
const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

/**
 * Every day of the forecast with its soil temperature (mean, lowest, highest
 * of the hourly readings), its rain and its verdict. Temperatures and rain are
 * rounded to one decimal first, so the verdict always agrees with the figure shown.
 */
export function outlook(forecast: Forecast, rules: ApplyRules): DayOutlook[] {
  return forecast.days.map((day) => {
    const hours = forecast.hours.filter((hour) => hour.time.startsWith(day.date));
    const soil = hours.map((hour) => hour.soilC).filter(present);
    const enough = soil.length >= MIN_HOURS_FOR_MEAN;
    const soilMeanC = enough ? round(sum(soil) / soil.length, 1) : null;
    const hourRain = hours.map((hour) => hour.rainMm).filter(present);
    const rainMm = day.rainMm !== null ? round(day.rainMm, 1) : hourRain.length > 0 ? round(sum(hourRain), 1) : null;
    return {
      ...day,
      rainMm,
      soilMeanC,
      soilMinC: enough ? round(Math.min(...soil), 1) : null,
      soilMaxC: enough ? round(Math.max(...soil), 1) : null,
      verdict: dayVerdict(soilMeanC, rainMm, rules),
    };
  });
}

/** Index of the first "good" day at or after `from`, or -1. */
export const nextGoodIndex = (days: readonly DayOutlook[], from = 0): number =>
  days.findIndex((day, i) => i >= from && day.verdict === 'good');

/** Index of the day with this date. A forecast that does not hold it (a stale copy) starts at its first day. */
export const dayIndex = (days: readonly { date: string }[], date: string): number =>
  Math.max(0, days.findIndex((day) => day.date === date));

// ---- Local time of the forecast ----

function partsIn(now: Date, timeZone: string): Record<string, string> {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  });
  return Object.fromEntries(format.formatToParts(now).map((part) => [part.type, part.value]));
}

/** The date in a time zone, `YYYY-MM-DD`. */
export function dateIn(now: Date, timeZone: string): string {
  const { year, month, day } = partsIn(now, timeZone);
  return `${year}-${month}-${day}`;
}

/** The running hour in a time zone, in the shape of `ForecastHour.time`: `YYYY-MM-DDTHH:00`. */
export function hourIn(now: Date, timeZone: string): string {
  const { hour } = partsIn(now, timeZone);
  return `${dateIn(now, timeZone)}T${hour}:00`;
}

// ---- The place and the request ----

/** Where a forecast is for: a district centre from the list, or the visitor's own rounded position. */
export type Place = ({ kind: 'district' } & NamedPlace) | { kind: 'geo'; lat: number; lng: number };

export const districtPlace = (district: NamedPlace): Place => ({ kind: 'district', ...district });

/**
 * The visitor's own position as a place: rounded to two decimals (about 1 km)
 * before anything else happens to it, and only inside the box the forecast covers.
 */
export function geoPlace(lat: number, lng: number, bounds: Bounds): Place | null {
  const place = { kind: 'geo' as const, lat: roundCoord(lat), lng: roundCoord(lng) };
  return withinBounds(place.lat, place.lng, bounds) ? place : null;
}

/** A short name of a place for storage keys: `d:alytus`, `g:54.40,24.04`. */
export const placeKey = (place: Place): string =>
  place.kind === 'district'
    ? `d:${place.id}`
    : `g:${place.lat.toFixed(COORD_DECIMALS)},${place.lng.toFixed(COORD_DECIMALS)}`;

const GEO_KEY = /^g:(-?\d{1,2}\.\d{2}),(-?\d{1,3}\.\d{2})$/;

/** The place a stored key names, or null. Browser storage is checked like any other input. */
export function placeFromKey(key: unknown, districts: readonly NamedPlace[], bounds: Bounds): Place | null {
  if (typeof key !== 'string') return null;
  if (key.startsWith('d:')) {
    const district = districts.find((d) => d.id === key.slice(2));
    return district ? districtPlace(district) : null;
  }
  const match = GEO_KEY.exec(key);
  return match ? geoPlace(Number(match[1]), Number(match[2]), bounds) : null;
}

export interface ForecastRequest {
  endpoint: string;
  /** Days asked for, today included. */
  days: number;
  /** IANA time zone the days and hours are returned in. */
  timezone: string;
}

/**
 * Address of the forecast for a place. Coordinates are rounded again here, so
 * no caller can send a more precise position by mistake.
 */
export function forecastUrl(place: { lat: number; lng: number }, request: ForecastRequest): string {
  const params = new URLSearchParams({
    latitude: roundCoord(place.lat).toFixed(COORD_DECIMALS),
    longitude: roundCoord(place.lng).toFixed(COORD_DECIMALS),
    hourly: 'soil_temperature_6cm,precipitation',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
    timezone: request.timezone,
    forecast_days: String(request.days),
  });
  return `${request.endpoint}?${params}`;
}

// ---- The one-hour cache (session storage) ----

export const FORECAST_CACHE_PREFIX = 'agrommm-forecast:';
/** Storage key of the place picked last, so the home page and the full page show the same one. */
export const LAST_PLACE_KEY = 'agrommm-forecast-place';

export const cacheKey = (place: Place): string => `${FORECAST_CACHE_PREFIX}${placeKey(place)}`;

/** What is stored: the service's answer as it came, and when. */
export const cacheEntry = (body: unknown, now: number): string => JSON.stringify({ savedAt: now, body });

export interface CachedForecast {
  forecast: Forecast;
  /** When the answer was fetched, ms since the epoch. */
  savedAt: number;
}

/**
 * Reads a stored entry: null when it is missing, broken, from the future,
 * older than `maxAgeMs`, or no longer passes `parseForecast`.
 */
export function readCacheEntry(raw: string | null, now: number, maxAgeMs: number): CachedForecast | null {
  if (!raw) return null;
  let entry: unknown;
  try {
    entry = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(entry) || typeof entry.savedAt !== 'number' || !Number.isFinite(entry.savedAt)) return null;
  const age = now - entry.savedAt;
  if (age < 0 || age >= maxAgeMs) return null;
  const forecast = parseForecast(entry.body);
  return forecast ? { forecast, savedAt: entry.savedAt } : null;
}
