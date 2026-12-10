// Draws one bar chart from the spec in its canvas's data-chart attribute.
// Colours come from the CSS palette (src/styles/global.css), read from the canvas.
import { BarController, BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip } from 'chart.js';
import { documentLang } from '../i18n/config';
import { chartValue, type ChartSpec } from '../lib/chart';
import { formatters } from '../lib/format';
import { readConfig } from './dom';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

export function renderChart(canvas: HTMLCanvasElement): void {
  const spec = readConfig<ChartSpec>(canvas, 'chart');
  const f = formatters(documentLang());
  const css = getComputedStyle(canvas);
  const color = (name: string) => css.getPropertyValue(name).trim();
  const valueAxis = spec.horizontal ? 'x' : 'y';
  const labelAxis = spec.horizontal ? 'y' : 'x';
  const format = (value: number) => chartValue(value, spec.unit, f);

  new Chart(canvas, {
    type: 'bar',
    data: {
      labels: spec.labels,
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
      color: color('--color-soil-700'),
      font: { family: css.fontFamily, size: 13 },
      plugins: {
        legend: {
          display: spec.series.length > 1,
          position: 'bottom',
          labels: { boxWidth: 12, boxHeight: 12, useBorderRadius: true, borderRadius: 3, padding: 16, color: color('--color-soil-800'), font: { family: css.fontFamily, size: 13 } },
        },
        tooltip: {
          callbacks: { label: (item) => `${item.dataset.label}: ${format(Number(item.parsed[valueAxis]))}` },
        },
      },
      scales: {
        [valueAxis]: {
          beginAtZero: true,
          grid: { color: color('--color-line') },
          border: { display: false },
          ticks: { color: color('--color-soil-700'), font: { family: css.fontFamily, size: 13 }, callback: (value: string | number) => format(Number(value)) },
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
