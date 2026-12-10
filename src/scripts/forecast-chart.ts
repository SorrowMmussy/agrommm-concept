// Draws the forecast chart as SVG: soil temperature by the hour above rain by the day.
// The geometry is worked out in src/lib/forecast-chart.ts; the colours are classes in global.css.
// Every node is created with createElementNS and textContent: nothing from the forecast is parsed as markup.
import type { Lang } from '../i18n/config';
import type { DayOutlook, ForecastHour } from '../lib/apply-timing';
import { dayLabel, sentenceCase } from '../lib/dates';
import { chartModel, nearestHour, CHART, type ChartModel } from '../lib/forecast-chart';
import { fill, type Formatters } from '../lib/format';
import { rainText, tempText, type TimingConfig } from '../lib/timing-view';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Corner radius at the top of a rain bar, px. */
const BAR_RADIUS = 4;
/** Hours in one step of Page Up / Page Down. */
const DAY_STEP = 24;
const TIP_GAP = 12;

export interface ChartData {
  hours: readonly ForecastHour[];
  days: readonly DayOutlook[];
  /** The running hour, in the shape of `ForecastHour.time`. */
  nowHour: string;
}

export interface ChartDeps {
  config: TimingConfig;
  lang: Lang;
  f: Formatters;
  /** Where the figures of the chosen hour are announced to screen readers. */
  live: HTMLElement | null;
}

export interface ForecastChart {
  update(data: ChartData): void;
}

type Attributes = Record<string, string | number>;

function svg<K extends keyof SVGElementTagNameMap>(name: K, attributes: Attributes = {}, text?: string): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  if (text !== undefined) node.textContent = text;
  return node;
}

/** A bar that stands on the baseline with a rounded top. */
function barPath(x: number, y: number, width: number, height: number): string {
  const r = Math.min(BAR_RADIUS, height, width / 2);
  const bottom = y + height;
  return `M${x} ${bottom}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + width - r}Q${x + width} ${y} ${x + width} ${y + r}V${bottom}Z`;
}

export function createForecastChart(host: HTMLElement, deps: ChartDeps): ForecastChart {
  const { config, lang, f } = deps;
  let data: ChartData | null = null;
  let model: ChartModel | null = null;
  /** Index of the hour under the pointer or chosen with the keyboard, or -1. */
  let active = -1;
  let cross: SVGGElement | null = null;
  let crossLine: SVGLineElement | null = null;
  let crossDot: SVGCircleElement | null = null;
  /** Width of the host at the last drawing, px: a new width means a new drawing. */
  let drawnWidth = -1;

  const tip = document.createElement('div');
  tip.className = 'fc-tip';
  tip.hidden = true;
  const tipTitle = document.createElement('strong');
  const tipSoil = document.createElement('span');
  const tipRain = document.createElement('span');
  tipSoil.className = tipRain.className = 'block';
  tip.append(tipTitle, tipSoil, tipRain);

  function draw(): void {
    if (!data) return;
    drawnWidth = host.clientWidth;
    const m = (model = chartModel(data.hours, data.days, config.rules, drawnWidth));
    const root = svg('svg', { class: 'fc', viewBox: `0 0 ${m.width} ${m.height}`, width: m.width, height: m.height, 'aria-hidden': 'true', focusable: 'false' });
    const line = (x1: number, y1: number, x2: number, y2: number, className: string) => svg('line', { x1, y1, x2, y2, class: className });

    // Soil temperature. The band above the "warm enough" line is tinted: the line is good news while it is in there.
    if (m.temp.threshold.y > m.temp.top) {
      root.append(svg('rect', { x: m.left, y: m.temp.top, width: m.right - m.left, height: m.temp.threshold.y - m.temp.top, class: 'fc-zone' }));
    }
    root.append(svg('text', { x: 0, y: m.temp.top - 10, class: 'fc-caption' }, config.chart.soil));
    for (const tick of m.temp.ticks) {
      root.append(line(m.left, tick.y, m.right, tick.y, 'fc-grid'));
      root.append(svg('text', { x: m.left - 8, y: tick.y, dy: '.32em', 'text-anchor': 'end', class: 'fc-axis' }, f.num(tick.value, 1)));
    }

    // Rain.
    root.append(svg('text', { x: 0, y: m.rain.top - 10, class: 'fc-caption' }, config.chart.rain));
    for (const tick of m.rain.ticks) {
      root.append(line(m.left, tick.y, m.right, tick.y, 'fc-grid'));
      root.append(svg('text', { x: m.left - 8, y: tick.y, dy: '.32em', 'text-anchor': 'end', class: 'fc-axis' }, f.num(tick.value, 1)));
    }

    // Days: a faint rule between them, the weekday and the date under each.
    const todayDate = data.nowHour.slice(0, 10);
    m.days.forEach((day, i) => {
      if (i > 0) root.append(line(day.x0, m.temp.top, day.x0, m.rain.bottom, 'fc-day'));
      const label = dayLabel(day.date, lang);
      const className = day.date === todayDate ? 'fc-axis-strong' : 'fc-axis';
      root.append(svg('text', { x: day.mid, y: m.rain.bottom + 18, 'text-anchor': 'middle', class: className }, sentenceCase(label.weekdayShort, lang)));
      root.append(svg('text', { x: day.mid, y: m.rain.bottom + 34, 'text-anchor': 'middle', class: 'fc-axis' }, label.day));
    });

    for (const bar of m.rain.bars) root.append(svg('path', { d: barPath(bar.x, bar.y, bar.width, bar.height), class: 'fc-bar' }));
    // The two limits, each named at the right end of its line. On a narrow drawing only the figure fits.
    const short = m.width < CHART.shortNotesBelow;
    const heavyNote = short ? f.unit(config.rules.heavyRainMm, config.units.mm) : config.chart.heavy;
    const limitNote = short ? f.unit(config.rules.minSoilTempC, config.units.celsius) : config.chart.limit;
    root.append(line(m.left, m.rain.threshold.y, m.right, m.rain.threshold.y, 'fc-heavy'));
    root.append(svg('text', { x: m.right, y: m.rain.threshold.y - 6, 'text-anchor': 'end', class: 'fc-note fc-halo' }, heavyNote));

    root.append(line(m.left, m.temp.threshold.y, m.right, m.temp.threshold.y, 'fc-limit'));
    root.append(svg('text', { x: m.right, y: m.temp.threshold.y - 6, 'text-anchor': 'end', class: 'fc-note fc-halo' }, limitNote));

    // "Now": a line through both plots.
    const now = m.hours.find((hour) => hour.time === data?.nowHour);
    if (now) {
      root.append(line(now.x, m.temp.top, now.x, m.rain.bottom, 'fc-now'));
      const nearRight = now.x > m.right - 60;
      root.append(svg('text', { x: now.x + (nearRight ? -6 : 6), y: m.temp.top + 13, 'text-anchor': nearRight ? 'end' : 'start', class: 'fc-note fc-halo' }, config.chart.now));
    }

    root.append(svg('path', { d: m.temp.path, class: 'fc-line' }));

    // The pointer layer: a rule and a dot at the chosen hour.
    cross = svg('g', { display: 'none' });
    crossLine = line(0, m.temp.top, 0, m.rain.bottom, 'fc-cross');
    crossDot = svg('circle', { r: 5, class: 'fc-dot' });
    cross.append(crossLine, crossDot);
    root.append(cross);

    host.replaceChildren(root, tip);
    if (active >= 0) show(Math.min(active, m.hours.length - 1), false);
  }

  function hide(): void {
    active = -1;
    tip.hidden = true;
    cross?.setAttribute('display', 'none');
  }

  function show(index: number, announce: boolean): void {
    if (!model || !data || !cross || !crossLine || !crossDot) return;
    const hour = model.hours[index];
    if (!hour) return;
    active = index;
    const day = data.days[hour.day];
    const label = dayLabel(hour.time.slice(0, 10), lang);

    crossLine.setAttribute('x1', String(hour.x));
    crossLine.setAttribute('x2', String(hour.x));
    if (hour.y === null) crossDot.setAttribute('display', 'none');
    else {
      crossDot.removeAttribute('display');
      crossDot.setAttribute('cx', String(hour.x));
      crossDot.setAttribute('cy', String(hour.y));
    }
    cross.removeAttribute('display');

    tipTitle.textContent = `${sentenceCase(label.weekday, lang)}, ${hour.time.slice(11, 16)}`;
    tipSoil.textContent = fill(config.chart.soilAt, { value: tempText(hour.soilC, f, config) });
    tipRain.textContent = fill(config.chart.rainOn, { value: rainText(day?.rainMm ?? null, f, config) });
    tip.hidden = false;

    // The drawing is scaled to the host's width: turn chart units into px, then keep the tooltip inside the host.
    const scale = host.clientWidth / model.width;
    const x = hour.x * scale;
    const left = x + TIP_GAP + tip.offsetWidth > host.clientWidth ? x - TIP_GAP - tip.offsetWidth : x + TIP_GAP;
    tip.style.transform = `translate(${Math.max(0, Math.round(left))}px, ${Math.round(model.temp.top * scale)}px)`;

    if (announce && deps.live) deps.live.textContent = `${tipTitle.textContent}. ${tipSoil.textContent}. ${tipRain.textContent}`;
  }

  host.addEventListener('pointermove', (event) => {
    if (!model) return;
    const box = host.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * model.width;
    if (x < model.left - 8 || x > model.right + 8) hide();
    else show(nearestHour(model.hours, x), false);
  });
  host.addEventListener('pointerleave', hide);
  host.addEventListener('blur', hide);
  host.addEventListener('keydown', (event) => {
    if (!model || !data || model.hours.length === 0) return;
    const last = model.hours.length - 1;
    const from = active >= 0 ? active : Math.max(0, model.hours.findIndex((hour) => hour.time === data?.nowHour));
    const steps: Record<string, number> = {
      ArrowLeft: from - 1, ArrowRight: from + 1, PageUp: from - DAY_STEP, PageDown: from + DAY_STEP, Home: 0, End: last,
    };
    if (event.key === 'Escape') hide();
    else if (event.key in steps) {
      event.preventDefault();
      // The first key press shows the running hour; after that the keys move.
      show(active >= 0 ? Math.min(last, Math.max(0, steps[event.key])) : from, true);
    }
  });

  new ResizeObserver(() => {
    if (host.clientWidth !== drawnWidth) draw();
  }).observe(host);

  return {
    update(next) {
      data = next;
      active = -1;
      draw();
    },
  };
}
