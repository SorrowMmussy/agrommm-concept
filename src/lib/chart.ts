/** What a bar chart shows. Built in BarChart.astro, drawn by src/scripts/charts.ts. */
import type { Formatters } from './format';

export interface ChartSeries {
  label: string;
  data: number[];
  /** Name of the CSS custom property that holds the colour: `--color-field-700`, `--crop`. */
  colorVar: `--${string}`;
}

export type ChartUnit = { kind: 'unit'; label: string } | { kind: 'signedPct' };

export interface ChartSpec {
  labels: string[];
  series: ChartSeries[];
  unit: ChartUnit;
  horizontal: boolean;
}

/** One value of a chart as text: `7,3 t/ha` or `+14 %`. */
export const chartValue = (value: number, unit: ChartUnit, f: Formatters): string =>
  unit.kind === 'signedPct' ? f.signedPct(value) : f.unit(value, unit.label);

/** A tick on the value axis. A unit is named once, in the axis title, not on every tick. */
export const chartTick = (value: number, unit: ChartUnit, f: Formatters): string =>
  unit.kind === 'signedPct' ? f.signedPct(value) : f.num(value);

/**
 * Breaks a long label into lines of at most `maxChars` characters, at spaces.
 * A single word longer than the limit stays whole on its own line.
 */
export function wrapLabel(label: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const word of label.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= maxChars) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.length > 0 ? lines : [''];
}

/** The whole chart in one sentence, for screen readers. */
export const chartSummary = (title: string, spec: ChartSpec, f: Formatters): string =>
  `${title}. ` +
  spec.labels
    .map((label, i) => `${label}: ${spec.series.map((s) => `${s.label} ${chartValue(s.data[i], spec.unit, f)}`).join(', ')}`)
    .join('; ');
