// Draws one bar chart from the spec in its canvas's data-chart attribute.
// Colours come from the CSS palette (src/styles/global.css), read from the canvas.
import { BarController, BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip } from 'chart.js';
import { documentLang } from '../i18n/config';
import { chartTick, chartValue, wrapLabel, type ChartSpec } from '../lib/chart';
import { formatters } from '../lib/format';
import { readConfig } from './dom';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

/** Below this canvas width (a phone) labels beside the bars get shorter lines. */
const NARROW_CHART_PX = 420;

export function renderChart(canvas: HTMLCanvasElement): void {
  const spec = readConfig<ChartSpec>(canvas, 'chart');
  const f = formatters(documentLang());
  const css = getComputedStyle(canvas);
  const color = (name: string) => css.getPropertyValue(name).trim();
  const valueAxis = spec.horizontal ? 'x' : 'y';
  const labelAxis = spec.horizontal ? 'y' : 'x';
  const format = (value: number) => chartValue(value, spec.unit, f);
  const text = { color: color('--color-soil-700'), font: { family: css.fontFamily, size: 13 } };
  // Labels beside horizontal bars wrap instead of being cut off; a phone gets shorter lines.
  const labelChars = canvas.clientWidth < NARROW_CHART_PX ? 14 : 28;
  const labels: (string | string[])[] = spec.horizontal ? spec.labels.map((label) => wrapLabel(label, labelChars)) : spec.labels;

  new Chart<'bar', number[], string | string[]>(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: spec.series.map((series) => ({
        label: series.label,
        data: series.data,
        backgroundColor: color(series.colorVar),
        borderRadius: 4,
        maxBarThickness: 42,
        categoryPercentage: 0.7,
        barPercentage: 0.9,
      })),
    },
    options: {
      indexAxis: labelAxis,
      responsive: true,
      maintainAspectRatio: false,
      // Charts do not animate when they appear (design library MO-01).
      animation: false,
      ...text,
      plugins: {
        legend: {
          display: spec.series.length > 1,
          position: 'bottom',
          labels: { boxWidth: 12, boxHeight: 12, useBorderRadius: true, borderRadius: 3, padding: 16, color: color('--color-soil-800'), font: { family: css.fontFamily, size: 13 } },
        },
        tooltip: {
          callbacks: {
            title: (items) => spec.labels[items[0]?.dataIndex ?? 0] ?? '',
            label: (item) => `${item.dataset.label}: ${format(Number(item.parsed[valueAxis]))}`,
          },
        },
      },
      scales: {
        [valueAxis]: {
          beginAtZero: true,
          grid: { color: color('--color-line') },
          border: { display: false },
          title: { display: spec.unit.kind === 'unit', text: spec.unit.kind === 'unit' ? spec.unit.label : '', ...text },
          ticks: { ...text, maxRotation: 0, callback: (value: string | number) => chartTick(Number(value), spec.unit, f) },
        },
        [labelAxis]: {
          grid: { display: false },
          border: { color: color('--color-line-strong') },
          ticks: { color: color('--color-soil-800'), font: { family: css.fontFamily, size: 13 } },
        },
      },
    },
  });
}
