// A made-up Open-Meteo answer for the browser checks and the feature screenshots, so
// neither of them asks the real weather service. A spring week that holds every verdict.

/** Per day: mean soil temperature (°C), rain (mm), lowest and highest air temperature (°C). */
export const SPRING_WEEK = [
  { soil: 6.4, rain: 0.2, airMin: 1.8, airMax: 9.5 },
  { soil: 7.5, rain: 0, airMin: 2.6, airMax: 12.1 },
  { soil: 8.6, rain: 1.4, airMin: 4.9, airMax: 14.8 },
  { soil: 9.7, rain: 14.6, airMin: 7.2, airMax: 13.0 },
  { soil: 10.3, rain: 3.1, airMin: 6.1, airMax: 15.4 },
  { soil: 11.2, rain: 0, airMin: 5.4, airMax: 17.9 },
  { soil: 11.6, rain: 0, airMin: 6.8, airMax: 18.6 },
];
/** The verdicts the site must give the week above. */
export const SPRING_VERDICTS = ['wait', 'wait', 'good', 'rain', 'good', 'good', 'good'];

const TIME_ZONE = 'Europe/Vilnius';
/** How far the soil swings around its daily mean, °C. */
const DAILY_SWING = 1.5;

/** `YYYY-MM-DD` of a moment in Lithuanian time. */
export const dateInVilnius = (at = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: TIME_ZONE }).format(at);

/**
 * The answer `api.open-meteo.com/v1/forecast` would give for our request.
 * @param {{ start?: string, week?: typeof SPRING_WEEK }} [options]  `start`: first day, `YYYY-MM-DD` (today in Lithuania by default)
 */
export function forecastFixture({ start = dateInVilnius(), week = SPRING_WEEK } = {}) {
  const first = Date.parse(`${start}T00:00:00Z`);
  const dates = week.map((_, i) => new Date(first + i * 86_400_000).toISOString().slice(0, 10));
  const round = (value) => Math.round(value * 10) / 10;
  return {
    latitude: 54.4,
    longitude: 24.04,
    generationtime_ms: 0.1,
    utc_offset_seconds: 7200,
    timezone: TIME_ZONE,
    timezone_abbreviation: 'GMT+2',
    elevation: 85,
    hourly_units: { time: 'iso8601', soil_temperature_6cm: '°C', precipitation: 'mm' },
    hourly: {
      time: dates.flatMap((date) => Array.from({ length: 24 }, (_, hour) => `${date}T${String(hour).padStart(2, '0')}:00`)),
      // Coldest before sunrise, warmest mid-afternoon; the 24 values average to the day's mean.
      soil_temperature_6cm: week.flatMap((day) => Array.from({ length: 24 }, (_, hour) => round(day.soil + DAILY_SWING * Math.sin(((hour - 9) / 24) * 2 * Math.PI)))),
      // The day's rain falls in the afternoon, over three hours.
      precipitation: week.flatMap((day) => Array.from({ length: 24 }, (_, hour) => (hour >= 14 && hour < 17 ? round(day.rain / 3) : 0))),
    },
    daily_units: { time: 'iso8601', temperature_2m_max: '°C', temperature_2m_min: '°C', precipitation_sum: 'mm' },
    daily: {
      time: dates,
      temperature_2m_max: week.map((day) => day.airMax),
      temperature_2m_min: week.map((day) => day.airMin),
      precipitation_sum: week.map((day) => day.rain),
    },
  };
}

export const FORECAST_HOST = 'api.open-meteo.com';

/**
 * Answers every forecast request of a Playwright context with the fixture.
 * @param {import('playwright').BrowserContext} context
 * @param {{ week?: typeof SPRING_WEEK, onRequest?: (url: URL) => void, respond?: () => { status?: number, body?: string } | null }} [options]
 *   `respond` may return another answer (an error, broken JSON); null means the fixture.
 */
export async function mockForecast(context, { week, onRequest, respond } = {}) {
  await context.route(
    (url) => url.hostname === FORECAST_HOST,
    (route) => {
      onRequest?.(new URL(route.request().url()));
      const other = respond?.() ?? null;
      return route.fulfill({
        status: other?.status ?? 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: other?.body ?? JSON.stringify(forecastFixture({ week })),
      });
    },
  );
}
