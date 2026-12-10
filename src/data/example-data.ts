/**
 * EXAMPLE DATA. Every number, price, date, testimonial and trial result on the
 * site comes from this one file. None of it is real yet: the site marks each
 * place it is shown with "Pavyzdys" / "Example data".
 * Swap in real figures here and the whole site updates.
 */
import type { CropId } from './crops';

export const currency = 'EUR';

/** Calculator + crop pages. Dose in kg per hectare, price per kg excl. VAT. */
export const pricing: Record<CropId, { doseKgPerHa: number; pricePerKg: number; packKg: number }> = {
  'grand-mix': { doseKgPerHa: 1.0, pricePerKg: 38, packKg: 1 },
  potato: { doseKgPerHa: 1.5, pricePerKg: 42, packKg: 1 },
  maize: { doseKgPerHa: 1.0, pricePerKg: 40, packKg: 1 },
  rapeseed: { doseKgPerHa: 0.8, pricePerKg: 44, packKg: 1 },
  'beans-peas': { doseKgPerHa: 0.8, pricePerKg: 40, packKg: 1 },
  hemp: { doseKgPerHa: 1.0, pricePerKg: 45, packKg: 1 },
};

/** Volume discount tiers for the calculator (hectares from, % off). */
export const volumeDiscounts = [
  { fromHa: 100, pct: 5 },
  { fromHa: 300, pct: 10 },
];

/** "Proven in the field" strip on the home page. */
export const headlineResults = [
  { value: '+18 %', key: 'yield' },
  { value: '−22 %', key: 'nitrogen' },
  { value: '+31 %', key: 'roots' },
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

/** Results & trials page table. Yields in t/ha. */
export const trials = [
  { year: 2025, district: { lt: 'Alytaus r.', en: 'Alytus district' }, crop: 'grand-mix' as CropId, soil: { lt: 'Priesmėlis', en: 'Loamy sand' }, control: 6.8, treated: 7.7 },
  { year: 2025, district: { lt: 'Kėdainių r.', en: 'Kėdainiai district' }, crop: 'rapeseed' as CropId, soil: { lt: 'Priemolis', en: 'Clay loam' }, control: 3.9, treated: 4.4 },
  { year: 2025, district: { lt: 'Marijampolės r.', en: 'Marijampolė district' }, crop: 'maize' as CropId, soil: { lt: 'Lengvas priemolis', en: 'Light loam' }, control: 9.8, treated: 11.0 },
  { year: 2024, district: { lt: 'Panevėžio r.', en: 'Panevėžys district' }, crop: 'potato' as CropId, soil: { lt: 'Smėlingas priemolis', en: 'Sandy loam' }, control: 28.4, treated: 33.9 },
  { year: 2024, district: { lt: 'Šiaulių r.', en: 'Šiauliai district' }, crop: 'beans-peas' as CropId, soil: { lt: 'Priemolis', en: 'Clay loam' }, control: 3.4, treated: 4.0 },
  { year: 2024, district: { lt: 'Varėnos r.', en: 'Varėna district' }, crop: 'hemp' as CropId, soil: { lt: 'Smėlis', en: 'Sand' }, control: 0.9, treated: 1.1 },
];

/** Soil effects chart on the results page (treated vs control, % change). */
export const soilEffects = [
  { key: 'water', value: 14 },
  { key: 'rootMass', value: 31 },
  { key: 'nitrateLeach', value: -22 },
  { key: 'phosphorusAvail', value: 12 },
] as const;

export const testimonials = [
  {
    name: 'Tomas K.',
    farm: { lt: 'Ūkis Alytaus r., 240 ha', en: 'Farm in Alytus district, 240 ha' },
    crop: 'grand-mix' as CropId,
    quote: {
      lt: 'Sausą 2024-ųjų birželį lauke, kur naudojome papildą, kviečiai laikė drėgmę ilgiau. Kaimyninis laukas pageltonavo savaite anksčiau.',
      en: 'In the dry June of 2024 the wheat on the treated field held moisture longer. The neighbouring field turned yellow a week earlier.',
    },
  },
  {
    name: 'Rasa M.',
    farm: { lt: 'Bulvių ūkis Panevėžio r., 85 ha', en: 'Potato farm in Panevėžys district, 85 ha' },
    crop: 'potato' as CropId,
    quote: {
      lt: 'Gumbai buvo lygesni, mažiau smulkmės. Rūšiavimo linijoje tai pajutome iškart.',
      en: 'The tubers were more even, with fewer small ones. We noticed it straight away on the grading line.',
    },
  },
  {
    name: 'Darius J.',
    farm: { lt: 'Ekologinis ūkis Kėdainių r., 410 ha', en: 'Organic farm in Kėdainiai district, 410 ha' },
    crop: 'rapeseed' as CropId,
    quote: {
      lt: 'Ekologiniame ūkyje kiekvienas azoto kilogramas brangus. Rapsai rudenį išėjo stipresni, su gilesne šaknimi.',
      en: 'On an organic farm every kilogram of nitrogen counts. The rapeseed went into winter stronger, with a deeper tap root.',
    },
  },
  {
    name: 'Andrius P.',
    farm: { lt: 'Ūkis Marijampolės r., 600 ha', en: 'Farm in Marijampolė district, 600 ha' },
    crop: 'maize' as CropId,
    quote: {
      lt: 'Kukurūzų sudygimas buvo tolygesnis, o rudenį grūdų drėgmė mažesnė. Džiovinimui sutaupėme.',
      en: 'Maize emerged more evenly and the grain was drier at harvest. We saved on drying.',
    },
  },
];

/** Events where farmers can meet the team. Dates are placeholders. */
export const events = [
  { id: 'kapasesi', name: 'Ką pasėsi…', date: { lt: '2027 m. balandis', en: 'April 2027' }, place: { lt: 'Aleksandravas, Kauno r.', en: 'Aleksandravas, Kaunas district' } },
  { id: 'maamess', name: 'Maamess', date: { lt: '2027 m. balandis', en: 'April 2027' }, place: { lt: 'Tartu, Estija', en: 'Tartu, Estonia' } },
  { id: 'agrovizija', name: 'Agrovizija', date: { lt: '2027 m. birželis', en: 'June 2027' }, place: { lt: 'Lietuva, vieta tikslinama', en: 'Lithuania, venue to be confirmed' } },
];
