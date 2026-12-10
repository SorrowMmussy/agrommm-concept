import { Chart, BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend } from 'chart.js';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);
Chart.defaults.font.family = '"Funnel Sans Variable", system-ui, sans-serif';
Chart.defaults.font.size = 13;
Chart.defaults.color = '#5a4030';

interface Spec {
  labels: string[];
  series: { label: string; data: number[]; color: string }[];
  unit: string;
  horizontal?: boolean;
  signed?: boolean;
}

export function renderChart(canvas: HTMLCanvasElement) {
  const spec = JSON.parse(canvas.dataset.chart!) as Spec;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (v: number) => `${spec.signed && v > 0 ? '+' : ''}${v.toLocaleString(document.documentElement.lang)}${spec.unit}`;
  new Chart(canvas, {
    type: 'bar',
    data: {
      labels: spec.labels,
      datasets: spec.series.map((s) => ({
        label: s.label, data: s.data, backgroundColor: s.color, borderRadius: 4, maxBarThickness: 42, categoryPercentage: 0.7, barPercentage: 0.9,
      })),
    },
    options: {
      indexAxis: spec.horizontal ? 'y' : 'x',
      responsive: true,
      maintainAspectRatio: false,
      animation: reduce ? false : { duration: 600 },
      plugins: {
        legend: { display: spec.series.length > 1, position: 'bottom', labels: { boxWidth: 12, boxHeight: 12, useBorderRadius: true, borderRadius: 3, padding: 16 } },
        tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${fmt(ctx.parsed[spec.horizontal ? 'x' : 'y'] as number)}` } },
      },
      scales: {
        [spec.horizontal ? 'x' : 'y']: { beginAtZero: true, grid: { color: '#e6dccb' }, border: { display: false }, ticks: { callback: (v: string | number) => fmt(Number(v)) } },
        [spec.horizontal ? 'y' : 'x']: { grid: { display: false }, border: { color: '#b9a68a' } },
      },
    },
  });
}
