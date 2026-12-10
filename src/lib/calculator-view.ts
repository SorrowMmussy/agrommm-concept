/** Turns a price quote into the texts the calculator shows. Used at build time and in the browser. */
import { fill, type Formatters } from './format';
import type { ProductPricing, Quote } from './pricing';

/** Area the calculator opens with, hectares. */
export const DEFAULT_AREA_HA = 100;

/** Words the calculator script needs; the page passes them in `data-calc`. */
export interface CalcConfig {
  /** Link to the question form. */
  askHref: string;
  unitKg: string;
  /** Copy template with `{packs}` and `{size}`. */
  packsValue: string;
}

export const calcOutKeys = ['amount', 'packs', 'perHa', 'discount', 'total'] as const;
export type CalcOut = (typeof calcOutKeys)[number];

export function quoteTexts(q: Quote, pricing: ProductPricing, f: Formatters, config: CalcConfig): Record<CalcOut, string> {
  return {
    amount: f.unit(q.productKg, config.unitKg),
    packs: fill(config.packsValue, { packs: f.num(q.packs, 0), size: f.unit(pricing.packKg, config.unitKg) }),
    perHa: f.eur(q.perHa),
    discount: f.signedPct(-q.discountPct),
    total: f.eur(q.total),
  };
}
