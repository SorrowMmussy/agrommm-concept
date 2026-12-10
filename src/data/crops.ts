/**
 * The six products. Ids only: words live in src/i18n/ui.ts, URL slugs in
 * src/i18n/routes.ts, colours in src/styles/global.css (`[data-crop]`) and
 * invented numbers in src/data/example-data.ts.
 */
export const cropIds = ['grand-mix', 'potato', 'maize', 'rapeseed', 'beans-peas', 'hemp'] as const;

export type CropId = (typeof cropIds)[number];

export const isCropId = (value: unknown): value is CropId =>
  typeof value === 'string' && (cropIds as readonly string[]).includes(value);
