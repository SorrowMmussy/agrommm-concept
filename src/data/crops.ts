// Static facts about the six products: ids, URL slugs and colours.
// Words live in src/i18n/ui.ts; invented numbers live in src/data/example-data.ts.
export type CropId = 'grand-mix' | 'potato' | 'maize' | 'rapeseed' | 'beans-peas' | 'hemp';

export interface Crop {
  id: CropId;
  slug: { lt: string; en: string };
  /** Accent for fills and icons. */
  accent: string;
  /** Text-safe variant (>= 4.5:1 on paper). */
  ink: string;
  /** Light tint for backgrounds. */
  tint: string;
}

export const crops: Crop[] = [
  { id: 'grand-mix', slug: { lt: 'grand-mix', en: 'grand-mix' }, accent: '#4a7340', ink: '#35552e', tint: '#e4ecd9' },
  { id: 'potato', slug: { lt: 'bulves', en: 'potato' }, accent: '#8a5878', ink: '#6e3f5e', tint: '#f1e4ec' },
  { id: 'maize', slug: { lt: 'kukuruzai', en: 'maize' }, accent: '#c98a12', ink: '#7c5406', tint: '#f8eacb' },
  { id: 'rapeseed', slug: { lt: 'rapsai', en: 'rapeseed' }, accent: '#d4b20b', ink: '#6f5d00', tint: '#faf2c4' },
  { id: 'beans-peas', slug: { lt: 'pupos-zirniai', en: 'beans-peas' }, accent: '#6f9a3b', ink: '#466b1f', tint: '#e8f0d6' },
  { id: 'hemp', slug: { lt: 'kanapes', en: 'hemp' }, accent: '#3f7f73', ink: '#2c6157', tint: '#dcece8' },
];

export const cropById = (id: CropId) => crops.find((c) => c.id === id)!;

export const cropStyle = (c: Crop) => `--crop:${c.accent};--crop-ink:${c.ink};--crop-tint:${c.tint}`;
