/**
 * Settings of "Is it time to apply?": the two agronomy rules behind the
 * verdicts, and what is asked from the weather service.
 * These are rules of thumb, not example data. Change a number here and the
 * verdicts, the chart lines and the explanation on the page all follow.
 */
import type { ApplyRules, ForecastRequest } from '../lib/apply-timing';

export const applyRules: ApplyRules = {
  /**
   * The microbes settle best once the soil is about 8–10 °C. A day whose mean
   * soil temperature (6 cm deep) is below this gets the verdict "Wait".
   */
  minSoilTempC: 8,
  /**
   * More rain than this in one day (mm) can wash a fresh application away and
   * keeps the sprayer off the field. Such a day gets "Rain risk".
   */
  heavyRainMm: 10,
};

/** Ends of the soil thermometer drawn under today's temperature, °C. The rule above sits in the middle. */
export const soilScaleC = { min: 0, max: 16 } as const;

/** The request to Open-Meteo (https://open-meteo.com/en/docs). No key is needed. */
export const forecastRequest: ForecastRequest = {
  /** Must also be allowed by `connect-src` in astro.config.ts. */
  endpoint: 'https://api.open-meteo.com/v1/forecast',
  days: 7,
  /** Days and hours are returned in Lithuanian time, whatever the visitor's clock says. */
  timezone: 'Europe/Vilnius',
};

/** A forecast is kept in the browser's session storage for this long before it is asked for again. */
export const FORECAST_CACHE_MINUTES = 60;
