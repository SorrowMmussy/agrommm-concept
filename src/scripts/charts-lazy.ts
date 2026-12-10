// Charts: Chart.js is loaded only when a chart comes near the viewport.

const NEAR_VIEWPORT = '200px';

export function initLazyCharts(): void {
  const canvases = document.querySelectorAll<HTMLCanvasElement>('canvas[data-chart]');
  if (!canvases.length) return;

  const observer = new IntersectionObserver(async (entries) => {
    const visible = entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target as HTMLCanvasElement);
    if (!visible.length) return;
    visible.forEach((canvas) => observer.unobserve(canvas));
    const { renderChart } = await import('./charts');
    visible.forEach(renderChart);
  }, { rootMargin: NEAR_VIEWPORT });

  canvases.forEach((canvas) => observer.observe(canvas));
}
