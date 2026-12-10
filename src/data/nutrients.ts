/** The twelve plant nutrients shown on the home page: symbol, atomic number, group. Real facts. */
export const nutrientGroups = ['macro', 'secondary', 'micro'] as const;
export type NutrientGroup = (typeof nutrientGroups)[number];

export const nutrients = [
  { symbol: 'N', number: 7, group: 'macro' },
  { symbol: 'P', number: 15, group: 'macro' },
  { symbol: 'K', number: 19, group: 'macro' },
  { symbol: 'Ca', number: 20, group: 'secondary' },
  { symbol: 'Mg', number: 12, group: 'secondary' },
  { symbol: 'S', number: 16, group: 'secondary' },
  { symbol: 'Fe', number: 26, group: 'micro' },
  { symbol: 'Zn', number: 30, group: 'micro' },
  { symbol: 'Cu', number: 29, group: 'micro' },
  { symbol: 'Mn', number: 25, group: 'micro' },
  { symbol: 'B', number: 5, group: 'micro' },
  { symbol: 'Mo', number: 42, group: 'micro' },
] as const satisfies readonly { symbol: string; number: number; group: NutrientGroup }[];

export type NutrientSymbol = (typeof nutrients)[number]['symbol'];
