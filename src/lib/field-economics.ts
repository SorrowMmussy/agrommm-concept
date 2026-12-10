/** Map calculation maths: one field's budget with and without the supplement. */
import { AREA_LIMITS, costPerHa, type ProductPricing } from './pricing';
import { PRICE_LIMITS, within, YIELD_LIMITS } from './strip-trial';

/**
 * What the map calculation accepts: up to the calculator's largest area, the harvest
 * comparison's highest yield and price. A field drawn on the map can be smaller than 1 ha.
 */
export const FIELD_LIMITS = {
  areaHa: { min: 0, max: AREA_LIMITS.max },
  yieldT: { min: 0, max: YIELD_LIMITS.max },
  priceT: PRICE_LIMITS,
} as const;
export type FieldLimit = keyof typeof FIELD_LIMITS;

/** True when a typed value can be used: nothing typed (`null`, counts as 0) or a number within the limits. */
export const isFieldValue = (key: FieldLimit, value: number | null): boolean => value === null || within(value, FIELD_LIMITS[key]);

export const costKeys = ['seed', 'fertiliser', 'protection', 'machinery', 'other'] as const;
export type CostKey = (typeof costKeys)[number];

export interface CropEconomics {
  /** Usual yield, tonnes per hectare. */
  yieldT: number;
  /** Selling price, EUR per tonne. */
  priceT: number;
  /** Usual growing costs, EUR per hectare. */
  costs: Record<CostKey, number>;
}

export interface FieldInput {
  areaHa: number;
  yieldT: number;
  priceT: number;
  /** Yield gain with the supplement, per cent. */
  gainPct: number;
  costs: Record<CostKey, number>;
  pricing: ProductPricing;
}

interface Scenario {
  cost: number;
  revenue: number;
  profit: number;
}

export interface FieldBudget {
  /** Usual growing costs, EUR per hectare. */
  usualCostPerHa: number;
  /** Supplement cost, EUR per hectare. */
  supplementPerHa: number;
  without: Scenario;
  with: Scenario;
  /** Extra harvest from the yield gain, tonnes. */
  extraYieldT: number;
  extraRevenue: number;
  /** Supplement cost for the whole field, EUR. */
  supplementCost: number;
  /** Extra revenue minus the supplement cost, EUR. */
  surplus: number;
  surplusPerHa: number;
  /** Extra revenue per euro spent on the supplement. */
  returnPerEuro: number;
}

const positive = (value: number): number => (Number.isFinite(value) && value > 0 ? value : 0);

export const usualCostPerHa = (costs: Record<CostKey, number>): number =>
  costKeys.reduce((sum, key) => sum + costs[key], 0);

export function fieldBudget(input: FieldInput): FieldBudget {
  const area = positive(input.areaHa);
  const yieldT = positive(input.yieldT);
  const priceT = positive(input.priceT);
  const gain = positive(input.gainPct) / 100;

  const usual = usualCostPerHa(input.costs);
  const supplementPerHa = costPerHa(input.pricing);
  const supplementCost = supplementPerHa * area;

  const revenueWithout = yieldT * priceT * area;
  const revenueWith = yieldT * (1 + gain) * priceT * area;
  const costWithout = usual * area;
  const costWith = costWithout + supplementCost;
  const extraRevenue = revenueWith - revenueWithout;
  const surplus = extraRevenue - supplementCost;

  return {
    usualCostPerHa: usual,
    supplementPerHa,
    without: { cost: costWithout, revenue: revenueWithout, profit: revenueWithout - costWithout },
    with: { cost: costWith, revenue: revenueWith, profit: revenueWith - costWith },
    extraYieldT: yieldT * gain * area,
    extraRevenue,
    supplementCost,
    surplus,
    surplusPerHa: area > 0 ? surplus / area : 0,
    returnPerEuro: supplementCost > 0 ? extraRevenue / supplementCost : 0,
  };
}

/**
 * Width of a bar as a per-cent share of the largest value shown, clamped to 0–100.
 * A share that is not a number (an absurd area makes the amounts infinite) is 0, never "NaN%".
 */
export const barShare = (value: number, max: number): number => {
  const share = max > 0 ? (value / max) * 100 : 0;
  return Number.isFinite(share) ? Math.min(100, Math.max(0, share)) : 0;
};
