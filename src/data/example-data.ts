/**
 * EXAMPLE DATA. Every number, price, date, testimonial and trial result on the
 * site comes from this one file. None of it is real yet: the site marks each
 * place it is shown with "Pavyzdys" / "Example data".
 * Swap in real figures here and the whole site updates.
 */
import type { CropId } from './crops';
import type { Lang } from '../i18n/config';
import type { CropEconomics } from '../lib/field-economics';
import type { LatLng } from '../lib/geo';
import type { DiscountTier, ProductPricing } from '../lib/pricing';

/** A string in every language of the site. */
type Localized = Record<Lang, string>;

/** Real list price from Agro MMM (EUR per kg, excl. VAT). */
export const PRICE_PER_KG = 450;

/** Calculator + crop pages. Dose in kg per hectare (EXAMPLE: real doses to be confirmed). */
export const pricing: Record<CropId, ProductPricing> = {
  'grand-mix': { doseKgPerHa: 0.1, pricePerKg: PRICE_PER_KG, packKg: 1 },
  potato: { doseKgPerHa: 0.2, pricePerKg: PRICE_PER_KG, packKg: 1 },
  maize: { doseKgPerHa: 0.1, pricePerKg: PRICE_PER_KG, packKg: 1 },
  rapeseed: { doseKgPerHa: 0.1, pricePerKg: PRICE_PER_KG, packKg: 1 },
  'beans-peas': { doseKgPerHa: 0.1, pricePerKg: PRICE_PER_KG, packKg: 1 },
  hemp: { doseKgPerHa: 0.1, pricePerKg: PRICE_PER_KG, packKg: 1 },
};

/**
 * Map calculation page: a typical Lithuanian farm budget per hectare (EXAMPLE).
 * yield in t/ha, price in EUR per tonne, costs in EUR per ha.
 */
export const fieldEconomics: Record<CropId, CropEconomics> = {
  'grand-mix': { yieldT: 6.5, priceT: 200, costs: { seed: 110, fertiliser: 330, protection: 170, machinery: 260, other: 80 } },
  potato: { yieldT: 30, priceT: 180, costs: { seed: 1500, fertiliser: 450, protection: 600, machinery: 700, other: 250 } },
  maize: { yieldT: 9, priceT: 190, costs: { seed: 250, fertiliser: 380, protection: 120, machinery: 350, other: 200 } },
  rapeseed: { yieldT: 3.8, priceT: 450, costs: { seed: 120, fertiliser: 400, protection: 220, machinery: 260, other: 60 } },
  'beans-peas': { yieldT: 4, priceT: 260, costs: { seed: 180, fertiliser: 120, protection: 160, machinery: 240, other: 50 } },
  hemp: { yieldT: 1.2, priceT: 1100, costs: { seed: 220, fertiliser: 200, protection: 0, machinery: 300, other: 100 } },
};

/** Yield gain range the company reports (per cent). */
export const yieldGain = { min: 10, max: 30, default: 20 };

/** Example field outline [lat, lng] (a made-up farm, Joniškis district). */
export const exampleField: LatLng[] = [
  [56.21792, 23.53576], [56.21814, 23.53696], [56.21324, 23.54477], [56.21265, 23.54177], [56.21253, 23.53653],
];

/** Volume discount tiers for the calculator (hectares from, % off). */
export const volumeDiscounts: DiscountTier[] = [
  { fromHa: 100, pct: 5 },
  { fromHa: 300, pct: 10 },
];

/** "Proven in the field" strip on the home page (change against the control, per cent). */
export const headlineResults = [
  { pct: 18, key: 'yield' },
  { pct: -22, key: 'nitrogen' },
  { pct: 31, key: 'roots' },
] as const;

/** Yield vs untreated control, t/ha, per crop page (three seasons). */
export const cropYields: Record<CropId, { season: string; control: number; treated: number }[]> = {
  'grand-mix': [
    { season: '2023', control: 6.4, treated: 7.3 },
    { season: '2024', control: 5.9, treated: 6.9 },
    { season: '2025', control: 6.8, treated: 7.7 },
  ],
  potato: [
    { season: '2023', control: 31.0, treated: 36.2 },
    { season: '2024', control: 28.4, treated: 33.9 },
    { season: '2025', control: 33.1, treated: 38.0 },
  ],
  maize: [
    { season: '2023', control: 9.1, treated: 10.4 },
    { season: '2024', control: 8.2, treated: 9.6 },
    { season: '2025', control: 9.8, treated: 11.0 },
  ],
  rapeseed: [
    { season: '2023', control: 3.6, treated: 4.1 },
    { season: '2024', control: 3.2, treated: 3.8 },
    { season: '2025', control: 3.9, treated: 4.4 },
  ],
  'beans-peas': [
    { season: '2023', control: 3.9, treated: 4.5 },
    { season: '2024', control: 3.4, treated: 4.0 },
    { season: '2025', control: 4.1, treated: 4.7 },
  ],
  hemp: [
    { season: '2023', control: 1.1, treated: 1.3 },
    { season: '2024', control: 0.9, treated: 1.1 },
    { season: '2025', control: 1.2, treated: 1.4 },
  ],
};

export interface Trial {
  year: number;
  district: Localized;
  /**
   * Where the pin sits on the trial map: the centre of the district, rounded
   * to two decimals. Not the real position of a field.
   */
  lat: number;
  lng: number;
  crop: CropId;
  soil: Localized;
  control: number;
  treated: number;
}

/**
 * Results & trials page: the map and the table. Yields in t/ha.
 * Each row repeats the yields of its crop and season from `cropYields` above,
 * so the map, the table and the crop pages never disagree.
 */
export const trials: Trial[] = [
  { year: 2025, district: { lt: 'Alytaus r.', en: 'Alytus district' }, lat: 54.4, lng: 24.04, crop: 'grand-mix', soil: { lt: 'Priesmėlis', en: 'Loamy sand' }, control: 6.8, treated: 7.7 },
  { year: 2025, district: { lt: 'Kėdainių r.', en: 'Kėdainiai district' }, lat: 55.29, lng: 23.97, crop: 'rapeseed', soil: { lt: 'Priemolis', en: 'Clay loam' }, control: 3.9, treated: 4.4 },
  { year: 2025, district: { lt: 'Marijampolės r.', en: 'Marijampolė district' }, lat: 54.56, lng: 23.35, crop: 'maize', soil: { lt: 'Lengvas priemolis', en: 'Light loam' }, control: 9.8, treated: 11.0 },
  { year: 2025, district: { lt: 'Tauragės r.', en: 'Tauragė district' }, lat: 55.25, lng: 22.29, crop: 'potato', soil: { lt: 'Smėlingas priemolis', en: 'Sandy loam' }, control: 33.1, treated: 38.0 },
  { year: 2025, district: { lt: 'Ukmergės r.', en: 'Ukmergė district' }, lat: 55.25, lng: 24.75, crop: 'beans-peas', soil: { lt: 'Priemolis', en: 'Clay loam' }, control: 4.1, treated: 4.7 },
  { year: 2025, district: { lt: 'Švenčionių r.', en: 'Švenčionys district' }, lat: 55.13, lng: 26.16, crop: 'hemp', soil: { lt: 'Priesmėlis', en: 'Loamy sand' }, control: 1.2, treated: 1.4 },
  { year: 2024, district: { lt: 'Panevėžio r.', en: 'Panevėžys district' }, lat: 55.73, lng: 24.36, crop: 'potato', soil: { lt: 'Smėlingas priemolis', en: 'Sandy loam' }, control: 28.4, treated: 33.9 },
  { year: 2024, district: { lt: 'Šiaulių r.', en: 'Šiauliai district' }, lat: 55.93, lng: 23.32, crop: 'beans-peas', soil: { lt: 'Priemolis', en: 'Clay loam' }, control: 3.4, treated: 4.0 },
  { year: 2024, district: { lt: 'Varėnos r.', en: 'Varėna district' }, lat: 54.22, lng: 24.58, crop: 'hemp', soil: { lt: 'Smėlis', en: 'Sand' }, control: 0.9, treated: 1.1 },
  { year: 2024, district: { lt: 'Mažeikių r.', en: 'Mažeikiai district' }, lat: 56.32, lng: 22.33, crop: 'grand-mix', soil: { lt: 'Priemolis', en: 'Clay loam' }, control: 5.9, treated: 6.9 },
  { year: 2024, district: { lt: 'Rokiškio r.', en: 'Rokiškis district' }, lat: 55.96, lng: 25.59, crop: 'rapeseed', soil: { lt: 'Lengvas priemolis', en: 'Light loam' }, control: 3.2, treated: 3.8 },
  { year: 2024, district: { lt: 'Šakių r.', en: 'Šakiai district' }, lat: 54.95, lng: 23.05, crop: 'maize', soil: { lt: 'Priemolis', en: 'Clay loam' }, control: 8.2, treated: 9.6 },
];

/** Soil effects chart on the results page (treated vs control, % change). */
export const soilEffects = [
  { key: 'water', value: 14 },
  { key: 'rootMass', value: 31 },
  { key: 'nitrateLeach', value: -22 },
  { key: 'phosphorusAvail', value: 12 },
] as const;

export interface Testimonial {
  name: string;
  farm: Localized;
  crop: CropId;
  quote: Localized;
}

export const testimonials: Testimonial[] = [
  {
    name: 'Tomas K.',
    farm: { lt: 'Ūkis Alytaus r., 240 ha', en: 'Farm in Alytus district, 240 ha' },
    crop: 'grand-mix',
    quote: {
      lt: 'Sausą 2024-ųjų birželį lauke, kur naudojome papildą, kviečiai laikė drėgmę ilgiau. Kaimyninis laukas pageltonavo savaite anksčiau.',
      en: 'In the dry June of 2024 the wheat on the treated field held moisture longer. The neighbouring field turned yellow a week earlier.',
    },
  },
  {
    name: 'Rasa M.',
    farm: { lt: 'Bulvių ūkis Panevėžio r., 85 ha', en: 'Potato farm in Panevėžys district, 85 ha' },
    crop: 'potato',
    quote: {
      lt: 'Gumbai buvo lygesni, mažiau smulkmės. Rūšiavimo linijoje tai pajutome iškart.',
      en: 'The tubers were more even, with fewer small ones. We noticed it straight away on the grading line.',
    },
  },
  {
    name: 'Darius J.',
    farm: { lt: 'Ekologinis ūkis Kėdainių r., 410 ha', en: 'Organic farm in Kėdainiai district, 410 ha' },
    crop: 'rapeseed',
    quote: {
      lt: 'Ekologiniame ūkyje kiekvienas azoto kilogramas brangus. Rapsai rudenį išėjo stipresni, su gilesne šaknimi.',
      en: 'On an organic farm every kilogram of nitrogen counts. The rapeseed went into winter stronger, with a deeper tap root.',
    },
  },
  {
    name: 'Andrius P.',
    farm: { lt: 'Ūkis Marijampolės r., 600 ha', en: 'Farm in Marijampolė district, 600 ha' },
    crop: 'maize',
    quote: {
      lt: 'Kukurūzų sudygimas buvo tolygesnis, o rudenį grūdų drėgmė mažesnė. Džiovinimui sutaupėme.',
      en: 'Maize emerged more evenly and the grain was drier at harvest. We saved on drying.',
    },
  },
];

export interface FarmEvent {
  id: string;
  name: string;
  date: Localized;
  place: Localized;
}

/** Events where farmers can meet the team. Dates are placeholders. */
export const events: FarmEvent[] = [
  { id: 'kapasesi', name: 'Ką pasėsi…', date: { lt: '2027 m. balandis', en: 'April 2027' }, place: { lt: 'Aleksandravas, Kauno r.', en: 'Aleksandravas, Kaunas district' } },
  { id: 'maamess', name: 'Maamess', date: { lt: '2027 m. balandis', en: 'April 2027' }, place: { lt: 'Tartu, Estija', en: 'Tartu, Estonia' } },
  { id: 'agrovizija', name: 'Agrovizija', date: { lt: '2027 m. birželis', en: 'June 2027' }, place: { lt: 'Lietuva, vieta tikslinama', en: 'Lithuania, venue to be confirmed' } },
];

/**
 * Composition table of the technical sheet PDF (scripts/make-downloads.mjs).
 * A row is named either by `name` (a Latin or chemical name, the same in every
 * language) or by `key` (a word from `pdf` in src/i18n/ui.ts).
 */
export const composition: ({ name: string; value: string } | { key: 'dryMatter'; value: string })[] = [
  { name: 'Bacillus spp.', value: '> 1 × 10⁹ CFU/g' },
  { name: 'Trichoderma harzianum', value: '> 1 × 10⁸ CFU/g' },
  { name: 'Azospirillum, Pseudomonas, mycorrhiza', value: '+' },
  { name: 'K₂O', value: '8–22 %' },
  { key: 'dryMatter', value: '> 92 %' },
  { name: 'pH (1 %)', value: '8–10' },
];
