import { describe, expect, it } from 'vitest';
import { applyRules, settleSoilTempC, soilScaleC } from '../../src/data/apply-rules';
import { langs } from '../../src/i18n/config';
import { t } from '../../src/i18n/ui';
import { outlook, parseForecast, verdicts, type DayOutlook, type ForecastHour } from '../../src/lib/apply-timing';
import { clockTime, dayLabel, monthNames, sentenceCase, shortDate } from '../../src/lib/dates';
import { chartModel, linePath, linearScale, nearestHour, niceStep, scaleShare, ticksFor, CHART } from '../../src/lib/forecast-chart';
import { fill, formatters } from '../../src/lib/format';
import { dayTexts, nextText, rangeText, soilRangeValues, summaryText, tempText, timingErrors, todayTexts, type TimingConfig } from '../../src/lib/timing-view';

const plain = (text: string) => text.replace(/[  ]/g, ' ');

/** The settings the page hands to the script, built the way src/components/ApplyTiming.astro builds them. */
function configFor(lang: 'lt' | 'en'): TimingConfig {
  const c = t(lang);
  const w = c.timing;
  return {
    rules: applyRules,
    scale: soilScaleC,
    units: { celsius: c.common.units.celsius, mm: c.common.units.mm },
    today: w.today, myPlace: w.myPlace, heading: w.heading, range: w.range, noData: w.noData, noReading: '– °C',
    verdicts: w.verdicts, nextGood: w.nextGood, noneGood: w.noneGood, goodCount: w.goodCount,
    updated: w.updated, loading: w.loading, errors: w.errors, summary: w.summary,
    chart: { ...w.chart, limit: fill(w.chart.limit, { limit: '8 °C' }), heavy: fill(w.chart.heavy, { limit: '10 mm' }) },
  };
}

/** A week from Thursday 10 December 2026: soil mean and rain per day. */
const WEEK = [
  { soil: 6.4, rain: 0.2 }, { soil: 7.5, rain: 0 }, { soil: 8.6, rain: 1.4 }, { soil: 9.7, rain: 14.6 },
  { soil: 10.3, rain: 3.1 }, { soil: 11.2, rain: 0 }, { soil: 11.6, rain: 0 },
];
function weekOf(week: { soil: number | null; rain: number }[] = WEEK): { hours: ForecastHour[]; days: DayOutlook[] } {
  const dates = week.map((_, i) => `2026-12-${10 + i}`);
  const forecast = parseForecast({
    hourly: {
      time: dates.flatMap((date) => Array.from({ length: 24 }, (_, h) => `${date}T${String(h).padStart(2, '0')}:00`)),
      soil_temperature_6cm: week.flatMap((day) => Array.from({ length: 24 }, (_, h) => (day.soil === null ? null : day.soil + (h < 12 ? -1.5 : 1.5)))),
      precipitation: week.flatMap((day) => Array.from({ length: 24 }, (_, h) => (h === 15 ? day.rain : 0))),
    },
    daily: {
      time: dates,
      temperature_2m_max: week.map(() => 12.4),
      temperature_2m_min: week.map(() => -1.5),
      precipitation_sum: week.map((day) => day.rain),
    },
  });
  if (!forecast) throw new Error('the fixture did not parse');
  return { hours: forecast.hours, days: outlook(forecast, applyRules) };
}

describe('words of a date', () => {
  it('names the day in the language of the page', () => {
    expect(dayLabel('2026-12-10', 'lt')).toEqual({ weekday: 'ketvirtadienis', weekdayShort: 'kt', dayMonth: 'gruodžio 10 d.', day: '10' });
    expect(dayLabel('2026-12-10', 'en')).toEqual({ weekday: 'Thursday', weekdayShort: 'Thu', dayMonth: '10 December', day: '10' });
  });
  it('does not slip a day at either end of the year', () => {
    expect(dayLabel('2027-01-01', 'en').dayMonth).toBe('1 January');
    expect(dayLabel('2026-12-31', 'lt').day).toBe('31');
  });
  it('hands anything that is not a date back unchanged', () => {
    for (const bad of ['', 'tomorrow', '2026-13-40', '<b>10</b>']) expect(dayLabel(bad, 'en').weekday, bad).toBe(bad);
  });
  it('lists the twelve months, January first', () => {
    expect(monthNames('en')).toHaveLength(12);
    expect(monthNames('en')[0]).toBe('January');
    expect(monthNames('lt')[3]).toBe('balandis');
  });
  it('starts a line with a capital letter', () => {
    expect(sentenceCase('šeštadienis', 'lt')).toBe('Šeštadienis');
    expect(sentenceCase('', 'lt')).toBe('');
  });
  it('writes the clock and the date of a moment in Lithuanian time', () => {
    const lateEvening = new Date('2026-12-10T22:30:00Z');
    expect(clockTime(lateEvening, 'lt', 'Europe/Vilnius')).toBe('00:30');
    expect(shortDate(lateEvening, 'lt', 'Europe/Vilnius')).toBe('2026-12-11');
    expect(shortDate(lateEvening, 'en', 'Europe/Vilnius')).toBe('11/12/2026');
  });
});

describe('soil warmth in the copy', () => {
  it('is the range of the rules, and the verdict uses its lower end', () => {
    expect(applyRules.minSoilTempC).toBe(settleSoilTempC.from);
    expect(settleSoilTempC.to).toBeGreaterThan(settleSoilTempC.from);
  });
  it('is filled into the lead of the page and the hemp answer from the rules', () => {
    const range = `${settleSoilTempC.from}–${settleSoilTempC.to} °C`;
    for (const lang of langs) {
      const values = soilRangeValues(settleSoilTempC, formatters(lang));
      expect(fill(t(lang).timing.lead, values)).toContain(range);
      expect(t(lang).crops.hemp.faq.map((item) => fill(item.a, values)).join(' ')).toContain(range);
    }
  });
  it('never types a temperature into the copy: it comes from src/data/apply-rules.ts', () => {
    const texts = (value: unknown): string[] =>
      typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(texts) : [];
    for (const lang of langs) for (const text of texts(t(lang))) expect(text).not.toMatch(/\d\s*°C/);
  });
});

describe('texts of the forecast', () => {
  const { days } = weekOf();

  it('covers every verdict and every error in every language', () => {
    for (const lang of langs) {
      const config = configFor(lang);
      for (const verdict of verdicts) expect(config.verdicts[verdict].title, `${lang} ${verdict}`).toBeTruthy();
      for (const error of timingErrors) expect(config.errors[error], `${lang} ${error}`).toBeTruthy();
    }
  });

  it('writes a temperature with one decimal and its unit, and says when there is none', () => {
    expect(plain(tempText(6.44, formatters('lt'), configFor('lt')))).toBe('6,4 °C');
    expect(plain(tempText(-0.04, formatters('en'), configFor('en')))).toBe('0.0 °C');
    expect(tempText(null, formatters('lt'), configFor('lt'))).toBe('nėra duomenų');
    expect(plain(rangeText(4.9, 7.9, formatters('lt'), configFor('lt')))).toBe('nuo 4,9 iki 7,9 °C');
    expect(rangeText(null, 7.9, formatters('en'), configFor('en'))).toBe('no data');
  });

  it('fills the "today" panel in Lithuanian', () => {
    const texts = todayTexts(days, 0, 'Kėdainiai', 'lt', formatters('lt'), configFor('lt'));
    expect(Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, plain(value)]))).toEqual({
      heading: 'Kėdainiai, gruodžio 10 d.',
      soil: '6,4 °C',
      range: 'nuo 4,9 iki 7,9 °C',
      verdict: 'Dar palaukite',
      reason: 'Dirva dar per šalta: 6,4 °C. Reikia bent 8 °C.',
      next: 'Artimiausia tinkama diena: šeštadienis, gruodžio 12 d.',
    });
  });

  it('explains a rain day with its own figures', () => {
    const texts = todayTexts(days, 3, 'Vilnius', 'en', formatters('en'), configFor('en'));
    expect(texts.verdict).toBe('Rain risk');
    expect(plain(texts.reason)).toContain('9.7 °C');
    expect(plain(texts.reason)).toContain('14.6 mm');
    expect(plain(texts.next)).toBe('Next suitable day: Monday, 14 December.');
  });

  it('counts the good days on a good day, today included', () => {
    expect(nextText(days, 2, 'en', configFor('en'))).toBe(fill(configFor('en').goodCount, { n: 4, days: 5 }));
  });

  it('says so when no day ahead is good', () => {
    const cold = weekOf(WEEK.map((day) => ({ ...day, soil: 2 }))).days;
    expect(nextText(cold, 0, 'lt', configFor('lt'))).toBe('Per artimiausias 7 d. tinkamos dienos nenumatoma.');
    expect(nextText(cold, 6, 'en', configFor('en'))).toBe(fill(configFor('en').noneGood, { days: 1 }));
  });

  it('never ends a sentence with two full stops', () => {
    for (const lang of langs) {
      for (let today = 0; today < days.length; today++) {
        const texts = todayTexts(days, today, 'Alytus', lang, formatters(lang), configFor(lang));
        for (const text of Object.values(texts)) expect(text, `${lang} day ${today}`).not.toMatch(/\.\./);
        expect(summaryText(days, today, 'Alytus', lang, formatters(lang), configFor(lang))).not.toMatch(/\.\./);
      }
    }
  });

  it('fills one day of the week strip and the table', () => {
    const texts = dayTexts(days[3], 'lt', formatters('lt'), configFor('lt'));
    expect(Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, plain(value)]))).toEqual({
      weekdayShort: 'Sk', weekday: 'Sekmadienis', date: 'gruodžio 13 d.', dayNumber: '13',
      soil: '9,7 °C', soilShort: '9,7°', soilRange: 'nuo 8,2 iki 11,2 °C', rain: '14,6 mm',
      air: 'nuo −1,5 iki 12,4 °C', verdict: 'Lietaus rizika',
    });
  });

  it('shows a day without readings as a day without readings', () => {
    const [day] = weekOf([{ soil: null, rain: 0 }]).days;
    const texts = dayTexts(day, 'en', formatters('en'), configFor('en'));
    expect(texts).toMatchObject({ soil: 'no data', soilShort: '', soilRange: 'no data', verdict: 'No data' });
  });

  it('sums the week up in one sentence', () => {
    expect(plain(summaryText(days, 0, 'Kėdainiai', 'lt', formatters('lt'), configFor('lt')))).toBe(
      'Kėdainiai, 7 dienų prognozė: dirvos temperatūra nuo 4,9 °C iki 13,1 °C, kritulių iš viso 19,3 mm. Artimiausia tinkama diena: šeštadienis, gruodžio 12 d.',
    );
  });

  it('leaves no placeholder unfilled', () => {
    for (const lang of langs) {
      const f = formatters(lang);
      const config = configFor(lang);
      for (const week of [WEEK, WEEK.map((day) => ({ ...day, soil: null }))]) {
        const some = weekOf(week).days;
        const all = [
          ...Object.values(todayTexts(some, 0, 'Alytus', lang, f, config)),
          ...some.flatMap((day) => Object.values(dayTexts(day, lang, f, config))),
          summaryText(some, 0, 'Alytus', lang, f, config),
        ];
        for (const text of all) expect(text, lang).not.toMatch(/[{}]|NaN|undefined|null/);
      }
    }
  });
});

describe('chart geometry', () => {
  it('maps values onto pixels in a straight line', () => {
    const y = linearScale([0, 10], [100, 0]);
    expect(y(0)).toBe(100);
    expect(y(10)).toBe(0);
    expect(y(2.5)).toBe(75);
    expect(linearScale([5, 5], [100, 0])(5)).toBe(100);
  });
  it('picks round steps', () => {
    expect(niceStep(8.2, 4)).toBe(2);
    expect(niceStep(15, 2)).toBe(10);
    expect(niceStep(0.9, 4)).toBe(0.2);
    expect(niceStep(0, 4)).toBe(1);
  });
  it('covers the values with ticks at round numbers', () => {
    expect(ticksFor(4.9, 13.1, 4)).toEqual([4, 6, 8, 10, 12, 14]);
    expect(ticksFor(0, 14.6, 2)).toEqual([0, 5, 10, 15]);
    expect(ticksFor(-3.2, 2.1, 4)).toEqual([-4, -3, -2, -1, 0, 1, 2, 3]);
    expect(ticksFor(-9.4, 6.8, 4)).toEqual([-10, -5, 0, 5, 10]);
    expect(ticksFor(8, 8, 4)).toEqual([8, 9]);
  });
  it('breaks the line where a reading is missing', () => {
    expect(linePath([[0, 1], [10, 2], null, [30, 3], [40, 4]])).toBe('M0 1L10 2M30 3L40 4');
    expect(linePath([null, null])).toBe('');
  });
  it('places a value on the thermometer, and keeps it on the scale', () => {
    expect(scaleShare(8, 0, 16)).toBe(50);
    expect(scaleShare(-4, 0, 16)).toBe(0);
    expect(scaleShare(30, 0, 16)).toBe(100);
    expect(scaleShare(5, 3, 3)).toBe(0);
  });
  it('finds the hour nearest to the pointer', () => {
    const hours = [{ x: 10 }, { x: 20 }, { x: 30 }];
    expect(nearestHour(hours, 0)).toBe(0);
    expect(nearestHour(hours, 24)).toBe(1);
    expect(nearestHour(hours, 500)).toBe(2);
    expect(nearestHour([], 5)).toBe(-1);
  });

  describe('the model of a week', () => {
    const { hours, days } = weekOf();
    const model = chartModel(hours, days, applyRules, 900);

    it('gives every day the same share of the width, inside the margins', () => {
      expect(model.days).toHaveLength(7);
      expect(model.days[0].x0).toBe(CHART.left);
      expect(model.days[6].x1).toBeCloseTo(900 - CHART.right, 6);
      const widths = model.days.map((day) => day.x1 - day.x0);
      for (const width of widths) expect(width).toBeCloseTo(widths[0], 6);
    });
    it('puts the two plots one above the other, never on one value scale', () => {
      expect(model.temp.bottom).toBeLessThan(model.rain.top);
      expect(model.height).toBe(model.rain.bottom + CHART.axis);
    });
    it('always shows the "warm enough" line, even in a week that never reaches it', () => {
      const cold = weekOf(WEEK.map((day) => ({ ...day, soil: 1 })));
      const frost = chartModel(cold.hours, cold.days, applyRules, 900);
      expect(frost.temp.threshold.y).toBeGreaterThanOrEqual(frost.temp.top);
      expect(frost.temp.threshold.y).toBeLessThanOrEqual(frost.temp.bottom);
    });
    it('always shows the "heavy rain" line, even in a dry week', () => {
      const dry = weekOf(WEEK.map((day) => ({ ...day, rain: 0 })));
      const model = chartModel(dry.hours, dry.days, applyRules, 900);
      expect(model.rain.bars).toEqual([]);
      expect(model.rain.threshold.y).toBeGreaterThanOrEqual(model.rain.top);
      expect(model.rain.threshold.y).toBeLessThan(model.rain.bottom);
    });
    it('draws a bar for each wet day, standing on the baseline, taller for more rain', () => {
      expect(model.rain.bars.map((bar) => bar.day)).toEqual([0, 2, 3, 4]);
      for (const bar of model.rain.bars) {
        expect(bar.y + bar.height).toBeCloseTo(model.rain.bottom, 0);
        expect(bar.width).toBeLessThanOrEqual(CHART.barMax);
      }
      const [wettest] = [...model.rain.bars].sort((a, b) => b.height - a.height);
      expect(wettest.day).toBe(3);
    });
    it('has one point per hour, left to right, warmer is higher', () => {
      expect(model.hours).toHaveLength(168);
      const xs = model.hours.map((hour) => hour.x);
      expect(xs).toEqual([...xs].sort((a, b) => a - b));
      const coldest = model.hours[0];
      const warmest = model.hours[167];
      expect(warmest.y!).toBeLessThan(coldest.y!);
      for (const hour of model.hours) {
        expect(hour.y!).toBeGreaterThanOrEqual(model.temp.top);
        expect(hour.y!).toBeLessThanOrEqual(model.temp.bottom);
      }
    });
    it('keeps a missing reading out of the line', () => {
      const gap = weekOf([{ soil: null, rain: 0 }, { soil: 9, rain: 0 }]);
      const withGap = chartModel(gap.hours, gap.days, applyRules, 600);
      expect(withGap.hours.slice(0, 24).every((hour) => hour.y === null)).toBe(true);
      expect(withGap.temp.path.startsWith('M')).toBe(true);
      expect(withGap.temp.path.match(/M/g)).toHaveLength(1);
    });
    it('still draws axes when there is no reading at all', () => {
      const none = weekOf([{ soil: null, rain: 0 }]);
      const empty = chartModel(none.hours, none.days, applyRules, 600);
      expect(empty.temp.path).toBe('');
      expect(empty.temp.ticks.length).toBeGreaterThan(1);
    });
    it('never draws narrower than it can be read', () => {
      expect(chartModel(hours, days, applyRules, 40).width).toBe(CHART.minWidth);
      expect(chartModel(hours, days, applyRules, Number.NaN).width).toBe(CHART.minWidth);
    });
  });
});
