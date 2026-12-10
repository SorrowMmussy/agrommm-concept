// "Is it time to apply?": asks Open-Meteo for the forecast of the chosen place and shows it.
// What is decided here is only when to ask and where to write. The rules, the check of the
// answer and every text are in src/lib/apply-timing.ts and src/lib/timing-view.ts.
import { applyRules, forecastRequest, FORECAST_CACHE_MINUTES } from '../data/apply-rules';
import { districts, LITHUANIA_BOUNDS } from '../data/districts';
import { documentLang } from '../i18n/config';
import {
  cacheEntry, cacheKey, dateIn, dayIndex, districtPlace, forecastUrl, geoPlace, hourIn, outlook, parseForecast,
  placeFromKey, placeKey, readCacheEntry, LAST_PLACE_KEY, type Forecast, type Place,
} from '../lib/apply-timing';
import { clockTime } from '../lib/dates';
import { scaleShare } from '../lib/forecast-chart';
import { fill, formatters } from '../lib/format';
import { readCapped } from '../lib/read-capped';
import { dayTexts, summaryText, todayTexts, type DayTexts, type TimingConfig, type TimingError, type TodayTexts } from '../lib/timing-view';
import { must, outputs, readConfig } from './dom';
import type { ForecastChart } from './forecast-chart';

const CACHE_MS = FORECAST_CACHE_MINUTES * 60 * 1000;
/** Give up on the weather service after this long. */
const FETCH_TIMEOUT_MS = 12_000;
/** A week of hourly figures is about 10 kB. Anything far beyond that is not our answer: reading stops there. */
const MAX_ANSWER_BYTES = 200_000;
const GEO_OPTIONS: PositionOptions = { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60 * 1000 };

class TimingFailure extends Error {
  constructor(readonly kind: TimingError) {
    super(kind);
  }
}

/** Session storage, or nothing when the browser refuses it (private mode, blocked storage). */
const store = {
  get(key: string): string | null {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      sessionStorage.setItem(key, value);
    } catch {
      // Not stored: the forecast is simply asked for again next time.
    }
  },
};

/** The forecast for a place: from the one-hour cache, or from Open-Meteo. Throws a `TimingFailure`. */
async function fetchForecast(place: Place): Promise<{ forecast: Forecast; savedAt: number }> {
  const cached = readCacheEntry(store.get(cacheKey(place)), Date.now(), CACHE_MS);
  if (cached) return cached;
  if (!navigator.onLine) throw new TimingFailure('offline');

  let text: string | null;
  try {
    // No cookies, no referrer: the service gets the rounded coordinates and nothing else from us.
    const response = await fetch(forecastUrl(place, forecastRequest), {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) throw new TimingFailure('service');
    text = await readCapped(response, MAX_ANSWER_BYTES);
  } catch (error) {
    if (error instanceof TimingFailure) throw error;
    throw new TimingFailure(navigator.onLine ? 'service' : 'offline');
  }

  let body: unknown;
  try {
    if (text === null) throw new Error('too long');
    body = JSON.parse(text);
  } catch {
    throw new TimingFailure('data');
  }
  const forecast = parseForecast(body);
  if (!forecast || forecast.days.length === 0) throw new TimingFailure('data');
  const savedAt = Date.now();
  store.set(cacheKey(place), cacheEntry(body, savedAt));
  return { forecast, savedAt };
}

/** The visitor's position as a place. Rounded and checked in `geoPlace` before anything else sees it. */
function locate(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new TimingFailure('geoDenied'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const place = geoPlace(position.coords.latitude, position.coords.longitude, LITHUANIA_BOUNDS);
        if (place) resolve(place);
        else reject(new TimingFailure('geoOutside'));
      },
      () => reject(new TimingFailure('geoDenied')),
      GEO_OPTIONS,
    );
  });
}

export function initApplyTiming(root: HTMLElement): void {
  const config = readConfig<TimingConfig>(root, 'timing');
  const lang = documentLang();
  const f = formatters(lang);

  const select = must<HTMLSelectElement>(root, '[data-place]');
  const locateButton = must<HTMLButtonElement>(root, '[data-locate]');
  const message = must<HTMLElement>(root, '[data-message]');
  const live = must<HTMLElement>(root, '[data-live]');
  const retry = must<HTMLButtonElement>(root, '[data-retry]');
  const verdictResult = must<HTMLElement>(root, '[data-verdict-result]');
  const todayVerdict = must<HTMLElement>(root, '[data-today-verdict]');
  const marker = must<SVGCircleElement>(root, '[data-marker]');
  const rangeLine = must<HTMLElement>(root, '[data-range-line]');
  const updatedLine = must<HTMLElement>(root, '[data-updated-line]');
  const week = must<HTMLElement>(root, '[data-week]');
  const figure = root.querySelector<HTMLElement>('[data-chart-figure]');
  const chartHost = root.querySelector<HTMLElement>('[data-chart]');
  const dayCells = Array.from(root.querySelectorAll<HTMLElement>('[data-day]'));
  const dayRows = Array.from(root.querySelectorAll<HTMLElement>('[data-day-row]'));
  const write = outputs<keyof TodayTexts | 'summary' | 'updated'>(root);
  /** The panels that hold a forecast: hidden without one, dimmed while the next one loads. */
  const panels = [week, ...(figure ? [figure] : [])];

  let current: Place | null = null;
  /** Only the answer to the latest request is shown. */
  let latest = 0;
  let chart: ForecastChart | null = null;

  const placeName = (place: Place): string => (place.kind === 'district' ? place.name : config.myPlace);

  function showMessage(text: string, options: { retry: boolean; busy: boolean }): void {
    message.textContent = text;
    message.hidden = false;
    live.textContent = text;
    retry.hidden = !options.retry;
    verdictResult.hidden = true;
    panels.forEach((panel) => panel.classList.toggle('opacity-50', options.busy));
    root.setAttribute('aria-busy', String(options.busy));
  }

  function showError(kind: TimingError): void {
    root.dataset.state = 'error';
    // A retry asks the same place again: of no use when there is no place.
    showMessage(config.errors[kind], { retry: current !== null && (kind === 'offline' || kind === 'service' || kind === 'data'), busy: false });
    panels.forEach((panel) => (panel.hidden = true));
    marker.setAttribute('display', 'none');
    rangeLine.hidden = true;
    updatedLine.hidden = true;
    write({ heading: config.today, soil: config.noReading });
  }

  async function showForecast(place: Place, forecast: Forecast, savedAt: number): Promise<void> {
    const now = new Date();
    const days = outlook(forecast, applyRules).slice(0, Math.max(1, dayCells.length));
    const todayIndex = dayIndex(days, dateIn(now, forecastRequest.timezone));
    const today = days[todayIndex];
    const texts = todayTexts(days, todayIndex, placeName(place), lang, f, config);

    write({
      ...texts,
      summary: summaryText(days, todayIndex, placeName(place), lang, f, config),
      updated: fill(config.updated, { time: clockTime(new Date(savedAt), lang, forecastRequest.timezone) }),
    });
    todayVerdict.dataset.verdict = today.verdict;
    rangeLine.hidden = today.soilMinC === null;
    updatedLine.hidden = false;
    // An SVG element has no `hidden`: the marker is taken out with the `display` attribute.
    if (today.soilMeanC === null) marker.setAttribute('display', 'none');
    else {
      marker.setAttribute('cx', `${scaleShare(today.soilMeanC, config.scale.min, config.scale.max)}%`);
      marker.removeAttribute('display');
    }

    const fillDay = (el: HTMLElement, index: number) => {
      const day = days[index];
      el.hidden = !day;
      if (!day) return;
      el.dataset.verdict = day.verdict;
      if (index === todayIndex) el.setAttribute('aria-current', 'date');
      else el.removeAttribute('aria-current');
      outputs<keyof DayTexts>(el)(dayTexts(day, lang, f, config));
    };
    dayCells.forEach(fillDay);
    dayRows.forEach(fillDay);

    root.dataset.state = 'ready';
    root.setAttribute('aria-busy', 'false');
    message.hidden = true;
    retry.hidden = true;
    verdictResult.hidden = false;
    panels.forEach((panel) => {
      panel.hidden = false;
      panel.classList.remove('opacity-50');
    });
    live.textContent = `${texts.heading}. ${texts.verdict}. ${texts.reason} ${texts.next}`;

    if (chartHost) {
      // The chart code is fetched only where there is a chart (the full page), and only once there is something to draw.
      chart ??= (await import('./forecast-chart')).createForecastChart(chartHost, {
        config, lang, f, live: root.querySelector<HTMLElement>('[data-chart-live]'),
      });
      chart.update({ hours: forecast.hours, days, nowHour: hourIn(now, forecastRequest.timezone) });
    }
  }

  async function load(place: Place): Promise<void> {
    current = place;
    const request = ++latest;
    root.dataset.state = 'loading';
    showMessage(config.loading, { retry: false, busy: true });
    store.set(LAST_PLACE_KEY, placeKey(place));
    try {
      const { forecast, savedAt } = await fetchForecast(place);
      if (request === latest) await showForecast(place, forecast, savedAt);
    } catch (error) {
      if (request === latest) showError(error instanceof TimingFailure ? error.kind : 'data');
    }
  }

  select.addEventListener('change', () => {
    const district = districts.find((d) => d.id === select.value);
    if (district) void load(districtPlace(district));
  });
  retry.addEventListener('click', () => {
    if (current) void load(current);
  });
  locateButton.addEventListener('click', async () => {
    locateButton.disabled = true;
    try {
      const place = await locate();
      select.value = '';
      await load(place);
    } catch (error) {
      current = null;
      latest += 1;
      showError(error instanceof TimingFailure ? error.kind : 'geoDenied');
    } finally {
      locateButton.disabled = false;
    }
  });

  // The place picked earlier in this browser session (here or on the other page with this widget).
  const stored = placeFromKey(store.get(LAST_PLACE_KEY), districts, LITHUANIA_BOUNDS);
  if (stored) {
    select.value = stored.kind === 'district' ? stored.id : '';
    void load(stored);
  }
}
