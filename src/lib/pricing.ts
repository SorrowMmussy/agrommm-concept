/** Price calculator maths: product needed, packs, volume discount, total. */
import { round } from './format';

export interface ProductPricing {
  doseKgPerHa: number;
  pricePerKg: number;
  packKg: number;
}

export interface DiscountTier {
  fromHa: number;
  pct: number;
}

/** Area the calculator accepts, in hectares. */
export const AREA_LIMITS = { min: 1, max: 10_000 } as const;

export const isAreaInRange = (ha: number): boolean =>
  Number.isFinite(ha) && ha >= AREA_LIMITS.min && ha <= AREA_LIMITS.max;

/** Supplement cost per hectare at list price: dose × price per kg. */
export const costPerHa = (pricing: ProductPricing): number => pricing.doseKgPerHa * pricing.pricePerKg;

/** Per cent off for an area: the highest tier the area reaches, or 0. */
export function discountPct(areaHa: number, tiers: readonly DiscountTier[]): number {
  let best: DiscountTier | undefined;
  for (const tier of tiers) {
    if (areaHa >= tier.fromHa && (!best || tier.fromHa > best.fromHa)) best = tier;
  }
  return best?.pct ?? 0;
}

export interface Quote {
  /** Product needed for the area, kg. */
  productKg: number;
  /** Whole packs that cover it. */
  packs: number;
  /** Per cent off for this area. */
  discountPct: number;
  /** Price of the packs after the discount, EUR excl. VAT. */
  total: number;
  /** Total divided by the area, EUR per hectare. */
  perHa: number;
}

/**
 * Price for an area: the dose is rounded up to whole packs, then the volume
 * discount is taken off.
 */
export function quote(areaHa: number, pricing: ProductPricing, tiers: readonly DiscountTier[]): Quote {
  // Some products are not exact in binary floats (1.1 kg/ha × 50 ha is 55.00000000000001, which would
  // round up to 56 packs): round to a millionth of a kilogram before rounding up to packs.
  const productKg = round(pricing.doseKgPerHa * areaHa, 6);
  const packs = Math.ceil(round(productKg / pricing.packKg, 6));
  const pct = discountPct(areaHa, tiers);
  const total = packs * pricing.packKg * pricing.pricePerKg * (1 - pct / 100);
  return { productKg, packs, discountPct: pct, total, perHa: areaHa > 0 ? total / areaHa : 0 };
}
