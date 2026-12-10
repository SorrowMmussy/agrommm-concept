/** Turns a field budget into the texts and bar widths the map calculation shows. Used at build time and in the browser. */
import { barShare, costKeys, type CostKey, type FieldBudget, type FieldInput } from './field-economics';
import type { Formatters } from './format';

/** Words the map script needs; the page passes them in `data-field`. */
export interface FieldConfig {
  askHref: string;
  unitHa: string;
  unitT: string;
  hintIdle: string;
  hintDrawing: string;
  hintDrawn: string;
  hintEmpty: string;
  /** The outline crosses itself: the corners were clicked out of order. */
  hintCrossing: string;
  exampleFarm: string;
  zoomIn: string;
  zoomOut: string;
}

export type FieldOut =
  | 'gain' | 'areaTitle'
  | `cost.${CostKey}` | 'supplementPerHa' | 'totalPerHa' | 'totalPerHaWith'
  | 'withoutCost' | 'withCost' | 'withoutRevenue' | 'withRevenue' | 'withoutProfit' | 'withProfit'
  | 'extraYield' | 'extraRevenue' | 'supplementCost' | 'returnPerEuro' | 'surplus' | 'surplusPerHa';

export const fieldBarKeys = ['withoutCost', 'withCost', 'withoutRevenue', 'withRevenue'] as const;
export type FieldBar = (typeof fieldBarKeys)[number];

type Units = Pick<FieldConfig, 'unitHa' | 'unitT'>;

export function budgetTexts(b: FieldBudget, input: FieldInput, f: Formatters, units: Units): Record<FieldOut, string> {
  const costs = Object.fromEntries(costKeys.map((key) => [`cost.${key}`, f.eur(input.costs[key])])) as Record<
    `cost.${CostKey}`,
    string
  >;
  return {
    ...costs,
    gain: f.pct(input.gainPct),
    areaTitle: f.unit(input.areaHa, units.unitHa),
    supplementPerHa: f.eur(b.supplementPerHa),
    totalPerHa: f.eur(b.usualCostPerHa),
    totalPerHaWith: f.eur(b.usualCostPerHa + b.supplementPerHa),
    withoutCost: f.eur(b.without.cost),
    withCost: f.eur(b.with.cost),
    withoutRevenue: f.eur(b.without.revenue),
    withRevenue: f.eur(b.with.revenue),
    withoutProfit: f.eur(b.without.profit),
    withProfit: f.eur(b.with.profit),
    extraYield: f.unit(b.extraYieldT, units.unitT),
    extraRevenue: f.eur(b.extraRevenue),
    supplementCost: f.eur(b.supplementCost),
    returnPerEuro: f.eurCents(b.returnPerEuro),
    surplus: f.signedEur(b.surplus),
    surplusPerHa: f.signedEur(b.surplusPerHa),
  };
}

/** Bar widths in per cent: every bar is a share of the largest amount shown. */
export function budgetBars(b: FieldBudget): Record<FieldBar, number> {
  const max = Math.max(b.with.cost, b.with.revenue, b.without.cost, b.without.revenue);
  return {
    withoutCost: barShare(b.without.cost, max),
    withCost: barShare(b.with.cost, max),
    withoutRevenue: barShare(b.without.revenue, max),
    withRevenue: barShare(b.with.revenue, max),
  };
}
