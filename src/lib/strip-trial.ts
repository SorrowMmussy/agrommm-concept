/** On-farm strip trial: compare the harvest of the treated strip with the control strip. */

export interface HarvestInput {
  /** Yield of the untreated control strip as weighed, t/ha. */
  controlT: number;
  /** Yield of the treated strip as weighed, t/ha. */
  treatedT: number;
  /** Moisture of each strip's harvest, per cent. `null`: not measured. */
  controlMoisture: number | null;
  treatedMoisture: number | null;
  /** Selling price of the crop, EUR per tonne. */
  priceT: number;
  /** What the supplement costs, EUR per hectare. */
  supplementPerHa: number;
}

export interface HarvestResult {
  /** False when a yield is missing or outside the limits: nothing can be compared. */
  valid: boolean;
  /** True when both moistures were given and the treated yield was converted to the control strip's moisture. */
  moistureCorrected: boolean;
  /** Treated yield at the control strip's moisture, t/ha (the weighed yield when not corrected). */
  treatedAtControlT: number;
  /** Treated minus control, t/ha. */
  diffT: number;
  /** The difference as a share of the control yield, per cent. */
  diffPct: number;
  /** The difference at the selling price, EUR per hectare. */
  valuePerHa: number;
  /** The value minus the cost of the supplement, EUR per hectare. */
  netPerHa: number;
}

/** Yields the comparison accepts, t/ha: from a thin hemp crop to a heavy potato or beet crop. */
export const YIELD_LIMITS = { min: 0.1, max: 150 } as const;
/** Moisture the comparison accepts, per cent of the harvested weight. */
export const MOISTURE_LIMITS = { min: 1, max: 95 } as const;
/**
 * Selling prices the calculators accept, EUR per tonne: above any field crop, low enough that
 * the largest field at the highest yield still fits the result cards on a phone.
 */
export const PRICE_LIMITS = { min: 0, max: 5_000 } as const;

export const within = (value: number, limits: { min: number; max: number }): boolean =>
  Number.isFinite(value) && value >= limits.min && value <= limits.max;

export const isYield = (value: number): boolean => within(value, YIELD_LIMITS);
export const isMoisture = (value: number | null): value is number => value !== null && within(value, MOISTURE_LIMITS);
/** A price the visitor may leave empty (it then counts as 0). */
export const isPrice = (value: number | null): boolean => value === null || within(value, PRICE_LIMITS);

/**
 * What a harvest weighed at one moisture would weigh at another: the dry
 * matter stays, only the water changes. 10 t at 18 % is 9.53 t at 14 %.
 */
export const atMoisture = (yieldT: number, fromPct: number, toPct: number): number =>
  (yieldT * (100 - fromPct)) / (100 - toPct);

const INVALID: HarvestResult = {
  valid: false, moistureCorrected: false, treatedAtControlT: 0, diffT: 0, diffPct: 0, valuePerHa: 0, netPerHa: 0,
};

/**
 * The difference between the two strips. With a moisture for both strips the
 * treated yield is first converted to the control strip's moisture, so a
 * wetter (heavier) harvest does not count as a gain. With one or none the
 * yields are compared as weighed.
 */
export function compareStrips(input: HarvestInput): HarvestResult {
  if (!isYield(input.controlT) || !isYield(input.treatedT)) return INVALID;
  const moistureCorrected = isMoisture(input.controlMoisture) && isMoisture(input.treatedMoisture);
  const treatedAtControlT = moistureCorrected
    ? atMoisture(input.treatedT, input.treatedMoisture as number, input.controlMoisture as number)
    : input.treatedT;
  const diffT = treatedAtControlT - input.controlT;
  const price = Number.isFinite(input.priceT) && input.priceT > 0 ? input.priceT : 0;
  const cost = Number.isFinite(input.supplementPerHa) && input.supplementPerHa > 0 ? input.supplementPerHa : 0;
  const valuePerHa = diffT * price;
  return {
    valid: true,
    moistureCorrected,
    treatedAtControlT,
    diffT,
    diffPct: (diffT / input.controlT) * 100,
    valuePerHa,
    netPerHa: valuePerHa - cost,
  };
}
