import { describe, expect, it } from 'vitest';
import { applyRules, forecastRequest, FORECAST_CACHE_MINUTES, soilScaleC } from '../../src/data/apply-rules';
import { districts, LITHUANIA_BOUNDS } from '../../src/data/districts';
import {
  cacheEntry, cacheKey, dateIn, dayIndex, dayVerdict, districtPlace, forecastUrl, geoPlace, hourIn, nextGoodIndex,
  outlook, parseForecast, placeFromKey, placeKey, readCacheEntry, type Forecast,
} from '../../src/lib/apply-timing';

const rules = { minSoilTempC: 8, heavyRainMm: 10 };

/** An Open-Meteo answer for `days` days: one soil temperature and one rain total per day, spread over its hours. */
function answer(days: { soil: number | null; rain: number; airMin?: number; airMax?: number }[], start = '2027-04-12') {
  const first = new Date(`${start}T00:00:00Z`);
  const dates = days.map((_, i) => new Date(first.getTime() + i * 86_400_000).toISOString().slice(0, 10));
  const hours = dates.flatMap((date) => Array.from({ length: 24 }, (_, h) => `${date}T${String(h).padStart(2, '0')}:00`));
  return {
    latitude: 54.4,
    longitude: 24.04,
    timezone: 'Europe/Vilnius',
    hourly_units: { time: 'iso8601', soil_temperature_6cm: '°C', precipitation: 'mm' },
    hourly: {
      time: hours,
      // A day's hours swing ±1 °C around its mean.
      soil_temperature_6cm: days.flatMap((day) => Array.from({ length: 24 }, (_, h) => (day.soil === null ? null : day.soil + (h < 12 ? -1 : 1)))),
      precipitation: days.flatMap((day) => Array.from({ length: 24 }, (_, h) => (h === 6 ? day.rain : 0))),
    },
    daily_units: { time: 'iso8601', temperature_2m_max: '°C', temperature_2m_min: '°C', precipitation_sum: 'mm' },
    daily: {
      time: dates,
      temperature_2m_max: days.map((day) => day.airMax ?? 14),
      temperature_2m_min: days.map((day) => day.airMin ?? 3),
      precipitation_sum: days.map((day) => day.rain),
    },
  };
}
const week = [
  { soil: 6.2, rain: 0 }, { soil: 7.9, rain: 14 }, { soil: 8, rain: 10 }, { soil: 9.4, rain: 10.1 },
  { soil: 10.2, rain: 0.4 }, { soil: null, rain: 2 }, { soil: 11, rain: 0 },
];
const parsed = (json: unknown): Forecast => {
  const forecast = parseForecast(json);
  if (!forecast) throw new Error('the fixture did not parse');
  return forecast;
};

describe('the settings', () => {
  it('are the thresholds of the brief', () => {
    expect(applyRules).toEqual({ minSoilTempC: 8, heavyRainMm: 10 });
    expect(forecastRequest).toEqual({ endpoint: 'https://api.open-meteo.com/v1/forecast', days: 7, timezone: 'Europe/Vilnius' });
    expect(FORECAST_CACHE_MINUTES).toBe(60);
  });
  it('draw the soil scale around the temperature rule', () => {
    expect(soilScaleC.min).toBeLessThan(applyRules.minSoilTempC);
    expect(soilScaleC.max).toBeGreaterThan(applyRules.minSoilTempC);
  });
});

describe('dayVerdict', () => {
  it('says wait while the soil is colder than the minimum', () => {
    expect(dayVerdict(7.9, 0, rules)).toBe('wait');
    expect(dayVerdict(-2, 0, rules)).toBe('wait');
  });
  it('says good from exactly the minimum, with rain up to exactly the limit', () => {
    expect(dayVerdict(8, 0, rules)).toBe('good');
    expect(dayVerdict(8, 10, rules)).toBe('good');
    expect(dayVerdict(15.5, 3.2, rules)).toBe('good');
  });
  it('says rain risk on a warm day with more rain than the limit', () => {
    expect(dayVerdict(8, 10.1, rules)).toBe('rain');
    expect(dayVerdict(12, 30, rules)).toBe('rain');
  });
  it('puts cold soil before rain: a cold, wet day is "wait"', () => {
    expect(dayVerdict(4, 25, rules)).toBe('wait');
  });
  it('has no verdict without a soil temperature', () => {
    expect(dayVerdict(null, 0, rules)).toBe('unknown');
    expect(dayVerdict(Number.NaN, 0, rules)).toBe('unknown');
  });
  it('judges by the soil alone when the rain is unknown', () => {
    expect(dayVerdict(9, null, rules)).toBe('good');
    expect(dayVerdict(5, null, rules)).toBe('wait');
  });
  it('follows the rules it is given', () => {
    expect(dayVerdict(9, 6, { minSoilTempC: 10, heavyRainMm: 5 })).toBe('wait');
    expect(dayVerdict(10, 6, { minSoilTempC: 10, heavyRainMm: 5 })).toBe('rain');
  });
});

describe('parseForecast', () => {
  it('accepts the answer of the weather service', () => {
    const forecast = parsed(answer(week));
    expect(forecast.days).toHaveLength(7);
    expect(forecast.hours).toHaveLength(168);
    expect(forecast.hours[0]).toEqual({ time: '2027-04-12T00:00', soilC: 5.2, rainMm: 0 });
    expect(forecast.days[1]).toEqual({ date: '2027-04-13', airMinC: 3, airMaxC: 14, rainMm: 14 });
  });
  it('keeps a missing reading as null', () => {
    expect(parsed(answer(week)).hours[5 * 24].soilC).toBeNull();
  });
  it('accepts an answer without unit tables', () => {
    const json = answer(week) as Record<string, unknown>;
    delete json.hourly_units;
    delete json.daily_units;
    expect(parseForecast(json)).not.toBeNull();
  });

  const broken: [string, (json: ReturnType<typeof answer>) => unknown][] = [
    ['not an object', () => 'forecast'],
    ['null', () => null],
    ['an array', () => []],
    ['an error answer', () => ({ error: true, reason: 'Invalid value' })],
    ['no hourly block', (json) => ({ ...json, hourly: undefined })],
    ['no daily block', (json) => ({ ...json, daily: null })],
    ['hourly lists of different lengths', (json) => ({ ...json, hourly: { ...json.hourly, precipitation: json.hourly.precipitation.slice(1) } })],
    ['daily lists of different lengths', (json) => ({ ...json, daily: { ...json.daily, temperature_2m_min: [] } })],
    ['a missing variable', (json) => ({ ...json, hourly: { time: json.hourly.time, precipitation: json.hourly.precipitation } })],
    ['a temperature that is text', (json) => ({ ...json, hourly: { ...json.hourly, soil_temperature_6cm: json.hourly.soil_temperature_6cm.map(String) } })],
    ['a temperature no soil can have', (json) => ({ ...json, hourly: { ...json.hourly, soil_temperature_6cm: json.hourly.soil_temperature_6cm.map(() => 400) } })],
    ['negative rain', (json) => ({ ...json, daily: { ...json.daily, precipitation_sum: json.daily.precipitation_sum.map(() => -1) } })],
    ['a time in another shape', (json) => ({ ...json, hourly: { ...json.hourly, time: json.hourly.time.map((t) => `${t}:00Z`) } })],
    ['times that go backwards', (json) => ({ ...json, hourly: { ...json.hourly, time: [...json.hourly.time].reverse() } })],
    ['markup instead of a date', (json) => ({ ...json, daily: { ...json.daily, time: json.daily.time.map(() => '<img src=x onerror=alert(1)>') } })],
    ['no days at all', (json) => ({ ...json, daily: { time: [], temperature_2m_max: [], temperature_2m_min: [], precipitation_sum: [] } })],
    ['another unit', (json) => ({ ...json, hourly_units: { ...json.hourly_units, soil_temperature_6cm: '°F' } })],
    ['more days than the service forecasts', () => answer(Array.from({ length: 17 }, () => ({ soil: 9, rain: 0 })))],
  ];
  it.each(broken)('rejects %s', (_name, breakIt) => {
    expect(parseForecast(breakIt(answer(week)))).toBeNull();
  });
});

describe('outlook', () => {
  const days = outlook(parsed(answer(week)), rules);

  it('gives every day its mean, lowest and highest soil temperature', () => {
    expect(days[0]).toMatchObject({ date: '2027-04-12', soilMeanC: 6.2, soilMinC: 5.2, soilMaxC: 7.2, rainMm: 0, airMinC: 3, airMaxC: 14 });
  });
  it('gives every day its verdict', () => {
    expect(days.map((day) => day.verdict)).toEqual(['wait', 'wait', 'good', 'rain', 'good', 'unknown', 'good']);
  });
  it('rounds before it judges, so the verdict agrees with the figure shown', () => {
    const [almost] = outlook(parsed(answer([{ soil: 7.96, rain: 0 }])), rules);
    expect(almost.soilMeanC).toBe(8);
    expect(almost.verdict).toBe('good');
    const [below] = outlook(parsed(answer([{ soil: 7.94, rain: 0 }])), rules);
    expect(below.soilMeanC).toBe(7.9);
    expect(below.verdict).toBe('wait');
  });
  it('shows no mean for a day with readings for less than half its hours', () => {
    const json = answer([{ soil: 9, rain: 0 }]);
    json.hourly.soil_temperature_6cm = json.hourly.soil_temperature_6cm.map((value, hour) => (hour < 11 ? value : null));
    const [day] = outlook(parsed(json), rules);
    expect(day).toMatchObject({ soilMeanC: null, soilMinC: null, soilMaxC: null, verdict: 'unknown' });
  });
  it('adds up the hours when the day has no rain total', () => {
    const json = answer([{ soil: 9, rain: 12.5 }]);
    (json.daily.precipitation_sum as (number | null)[])[0] = null;
    const [day] = outlook(parsed(json), rules);
    expect(day.rainMm).toBe(12.5);
    expect(day.verdict).toBe('rain');
  });
  it('finds the next good day', () => {
    expect(nextGoodIndex(days)).toBe(2);
    expect(nextGoodIndex(days, 3)).toBe(4);
    expect(nextGoodIndex(days.slice(0, 2))).toBe(-1);
  });
  it('finds today in the list, and starts at the first day when today is not in it', () => {
    expect(dayIndex(days, '2027-04-14')).toBe(2);
    expect(dayIndex(days, '2026-01-01')).toBe(0);
  });
});

describe('local time of the forecast', () => {
  it('reads the date and the hour in Lithuanian time', () => {
    // 22:30 UTC in winter is 00:30 the next day in Vilnius (UTC+2).
    const lateEvening = new Date('2026-12-10T22:30:00Z');
    expect(dateIn(lateEvening, 'Europe/Vilnius')).toBe('2026-12-11');
    expect(hourIn(lateEvening, 'Europe/Vilnius')).toBe('2026-12-11T00:00');
    // Summer time: UTC+3.
    expect(hourIn(new Date('2027-06-01T09:15:00Z'), 'Europe/Vilnius')).toBe('2027-06-01T12:00');
  });
});

describe('places', () => {
  const alytus = districts.find((district) => district.id === 'alytus')!;

  it('names a district by its id and a position by its rounded coordinates', () => {
    expect(placeKey(districtPlace(alytus))).toBe('d:alytus');
    expect(placeKey({ kind: 'geo', lat: 54.4, lng: 24 })).toBe('g:54.40,24.00');
  });
  it('rounds a position to two decimals before anything else', () => {
    expect(geoPlace(54.687157, 25.279652, LITHUANIA_BOUNDS)).toEqual({ kind: 'geo', lat: 54.69, lng: 25.28 });
  });
  it('refuses a position outside Lithuania', () => {
    expect(geoPlace(52.52, 13.405, LITHUANIA_BOUNDS)).toBeNull();
    expect(geoPlace(Number.NaN, 24, LITHUANIA_BOUNDS)).toBeNull();
  });
  it('reads a stored key back, and nothing else', () => {
    expect(placeFromKey('d:alytus', districts, LITHUANIA_BOUNDS)).toEqual(districtPlace(alytus));
    expect(placeFromKey('g:54.69,25.28', districts, LITHUANIA_BOUNDS)).toEqual({ kind: 'geo', lat: 54.69, lng: 25.28 });
    for (const bad of ['d:atlantis', 'd:', 'g:54.687157,25.279652', 'g:1.00,1.00', 'g:54.69', '__proto__', '', null, 42, undefined]) {
      expect(placeFromKey(bad, districts, LITHUANIA_BOUNDS), String(bad)).toBeNull();
    }
  });
});

describe('forecastUrl', () => {
  const url = new URL(forecastUrl({ lat: 54.687157, lng: 25.279652 }, forecastRequest));

  it('asks Open-Meteo for what the page shows', () => {
    expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/forecast');
    expect(url.searchParams.get('hourly')).toBe('soil_temperature_6cm,precipitation');
    expect(url.searchParams.get('daily')).toBe('temperature_2m_max,temperature_2m_min,precipitation_sum');
    expect(url.searchParams.get('timezone')).toBe('Europe/Vilnius');
    expect(url.searchParams.get('forecast_days')).toBe('7');
  });
  it('never sends more than two decimals of a coordinate', () => {
    expect(url.searchParams.get('latitude')).toBe('54.69');
    expect(url.searchParams.get('longitude')).toBe('25.28');
  });
  it('sends no key and nothing about the visitor', () => {
    expect([...url.searchParams.keys()].sort()).toEqual(['daily', 'forecast_days', 'hourly', 'latitude', 'longitude', 'timezone']);
  });
});

describe('the cache', () => {
  const HOUR = 60 * 60 * 1000;
  const now = Date.UTC(2027, 3, 12, 9);
  const stored = cacheEntry(answer(week), now);

  it('has one entry per place', () => {
    expect(cacheKey({ kind: 'district', id: 'alytus', name: 'Alytus', lat: 54.4, lng: 24.04 })).toBe('agrommm-forecast:d:alytus');
  });
  it('gives the forecast back within the hour', () => {
    expect(readCacheEntry(stored, now + 59 * 60 * 1000, HOUR)?.forecast.days).toHaveLength(7);
    expect(readCacheEntry(stored, now, HOUR)?.savedAt).toBe(now);
  });
  it('drops it after an hour', () => {
    expect(readCacheEntry(stored, now + HOUR, HOUR)).toBeNull();
  });
  it('drops an entry dated in the future', () => {
    expect(readCacheEntry(stored, now - 1, HOUR)).toBeNull();
  });
  it('drops anything that is not a stored forecast', () => {
    for (const bad of [null, '', 'not json', '[]', '{"savedAt":"now"}', JSON.stringify({ savedAt: now, body: { hourly: {} } })]) {
      expect(readCacheEntry(bad, now, HOUR), String(bad)).toBeNull();
    }
  });
});
