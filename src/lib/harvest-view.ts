/** Turns a strip comparison into the texts the harvest card shows. Used at build time and in the browser. */
import { fill, type Formatters } from './format';
import type { HarvestInput, HarvestResult } from './strip-trial';

/** Words the harvest script needs; the page passes them in `data-harvest`. */
export interface HarvestConfig {
  unitTPerHa: string;
  /** `/ha`, written after an amount of money. */
  perHa: string;
  /** `{moisture}`, `{yield}`: the treated yield was converted to the control strip's moisture. */
  noteCorrected: string;
  /** No moisture given for both strips. */
  noteAsWeighed: string;
}

export const harvestOutKeys = ['control', 'treated', 'diff', 'pct', 'value', 'cost', 'net', 'note'] as const;
export type HarvestOut = (typeof harvestOutKeys)[number];

/** Yields are weighed to the kilogram per are at best: two decimals are plenty. */
const YIELD_DIGITS = 2;

export function harvestTexts(
  result: HarvestResult,
  input: HarvestInput,
  f: Formatters,
  config: HarvestConfig,
): Record<HarvestOut, string> {
  const perHa = (amount: string) => `${amount}${config.perHa}`;
  return {
    control: f.unit(input.controlT, config.unitTPerHa, YIELD_DIGITS),
    treated: f.unit(input.treatedT, config.unitTPerHa, YIELD_DIGITS),
    diff: `${f.signed(result.diffT, YIELD_DIGITS)} ${config.unitTPerHa}`,
    pct: f.signedPct(result.diffPct),
    value: perHa(f.signedEur(result.valuePerHa)),
    cost: perHa(f.eur(input.supplementPerHa)),
    net: perHa(f.signedEur(result.netPerHa)),
    note: result.moistureCorrected
      ? fill(config.noteCorrected, {
          moisture: f.pct(input.controlMoisture ?? 0),
          yield: f.unit(result.treatedAtControlT, config.unitTPerHa, YIELD_DIGITS),
        })
      : config.noteAsWeighed,
  };
}
