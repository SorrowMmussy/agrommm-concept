/**
 * The 55 centres of Lithuania's 60 municipalities (five district municipalities
 * share their centre with a city). Real places, not example data.
 * Coordinates are rounded to two decimals (about 1 km): enough for a weather
 * forecast, and the same precision a visitor's own location is rounded to.
 * A place name is a proper noun and reads the same in every language of the site.
 */
import type { Bounds, NamedPlace } from '../lib/geo';

export type District = NamedPlace;

export const districts = [
  { id: 'alytus', name: 'Alytus', lat: 54.4, lng: 24.04 },
  { id: 'anyksciai', name: 'Anykščiai', lat: 55.53, lng: 25.1 },
  { id: 'birstonas', name: 'Birštonas', lat: 54.61, lng: 24.03 },
  { id: 'birzai', name: 'Biržai', lat: 56.2, lng: 24.75 },
  { id: 'druskininkai', name: 'Druskininkai', lat: 54.02, lng: 23.99 },
  { id: 'elektrenai', name: 'Elektrėnai', lat: 54.79, lng: 24.66 },
  { id: 'gargzdai', name: 'Gargždai', lat: 55.71, lng: 21.39 },
  { id: 'ignalina', name: 'Ignalina', lat: 55.34, lng: 26.16 },
  { id: 'jonava', name: 'Jonava', lat: 55.08, lng: 24.28 },
  { id: 'joniskis', name: 'Joniškis', lat: 56.24, lng: 23.62 },
  { id: 'jurbarkas', name: 'Jurbarkas', lat: 55.08, lng: 22.76 },
  { id: 'kaisiadorys', name: 'Kaišiadorys', lat: 54.87, lng: 24.47 },
  { id: 'kalvarija', name: 'Kalvarija', lat: 54.42, lng: 23.22 },
  { id: 'kaunas', name: 'Kaunas', lat: 54.9, lng: 23.91 },
  { id: 'kazlu-ruda', name: 'Kazlų Rūda', lat: 54.75, lng: 23.49 },
  { id: 'kedainiai', name: 'Kėdainiai', lat: 55.29, lng: 23.97 },
  { id: 'kelme', name: 'Kelmė', lat: 55.63, lng: 22.93 },
  { id: 'klaipeda', name: 'Klaipėda', lat: 55.71, lng: 21.14 },
  { id: 'kretinga', name: 'Kretinga', lat: 55.89, lng: 21.24 },
  { id: 'kupiskis', name: 'Kupiškis', lat: 55.84, lng: 24.98 },
  { id: 'lazdijai', name: 'Lazdijai', lat: 54.23, lng: 23.51 },
  { id: 'marijampole', name: 'Marijampolė', lat: 54.56, lng: 23.35 },
  { id: 'mazeikiai', name: 'Mažeikiai', lat: 56.32, lng: 22.33 },
  { id: 'moletai', name: 'Molėtai', lat: 55.22, lng: 25.42 },
  { id: 'akmene', name: 'Naujoji Akmenė', lat: 56.32, lng: 22.9 },
  { id: 'nida', name: 'Nida', lat: 55.31, lng: 21 },
  { id: 'pagegiai', name: 'Pagėgiai', lat: 55.14, lng: 21.91 },
  { id: 'pakruojis', name: 'Pakruojis', lat: 55.98, lng: 23.86 },
  { id: 'palanga', name: 'Palanga', lat: 55.92, lng: 21.07 },
  { id: 'panevezys', name: 'Panevėžys', lat: 55.73, lng: 24.36 },
  { id: 'pasvalys', name: 'Pasvalys', lat: 56.06, lng: 24.4 },
  { id: 'plunge', name: 'Plungė', lat: 55.91, lng: 21.84 },
  { id: 'prienai', name: 'Prienai', lat: 54.64, lng: 23.95 },
  { id: 'radviliskis', name: 'Radviliškis', lat: 55.82, lng: 23.53 },
  { id: 'raseiniai', name: 'Raseiniai', lat: 55.38, lng: 23.12 },
  { id: 'rietavas', name: 'Rietavas', lat: 55.73, lng: 21.92 },
  { id: 'rokiskis', name: 'Rokiškis', lat: 55.96, lng: 25.59 },
  { id: 'skuodas', name: 'Skuodas', lat: 56.27, lng: 21.53 },
  { id: 'sakiai', name: 'Šakiai', lat: 54.95, lng: 23.05 },
  { id: 'salcininkai', name: 'Šalčininkai', lat: 54.31, lng: 25.39 },
  { id: 'siauliai', name: 'Šiauliai', lat: 55.93, lng: 23.32 },
  { id: 'silale', name: 'Šilalė', lat: 55.49, lng: 22.19 },
  { id: 'silute', name: 'Šilutė', lat: 55.35, lng: 21.48 },
  { id: 'sirvintos', name: 'Širvintos', lat: 55.04, lng: 24.95 },
  { id: 'svencionys', name: 'Švenčionys', lat: 55.13, lng: 26.16 },
  { id: 'taurage', name: 'Tauragė', lat: 55.25, lng: 22.29 },
  { id: 'telsiai', name: 'Telšiai', lat: 55.98, lng: 22.25 },
  { id: 'trakai', name: 'Trakai', lat: 54.64, lng: 24.93 },
  { id: 'ukmerge', name: 'Ukmergė', lat: 55.25, lng: 24.75 },
  { id: 'utena', name: 'Utena', lat: 55.5, lng: 25.6 },
  { id: 'varena', name: 'Varėna', lat: 54.22, lng: 24.58 },
  { id: 'vilkaviskis', name: 'Vilkaviškis', lat: 54.65, lng: 23.03 },
  { id: 'vilnius', name: 'Vilnius', lat: 54.69, lng: 25.28 },
  { id: 'visaginas', name: 'Visaginas', lat: 55.6, lng: 26.44 },
  { id: 'zarasai', name: 'Zarasai', lat: 55.73, lng: 26.25 },
] as const satisfies readonly District[];

export type DistrictId = (typeof districts)[number]['id'];

export const districtById = (id: unknown): District | null =>
  typeof id === 'string' ? (districts.find((district) => district.id === id) ?? null) : null;

/** A box around Lithuania: south-west and north-east corners, with a small margin. */
export const LITHUANIA_BOUNDS: Bounds = [
  [53.85, 20.9],
  [56.5, 26.9],
];
