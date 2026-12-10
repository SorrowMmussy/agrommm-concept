/** A point on the map as [latitude, longitude] in degrees. */
export type LatLng = [lat: number, lng: number];

/** A box on the map: south-west and north-east corners. */
export type Bounds = readonly [southWest: LatLng, northEast: LatLng];

/** A place with a name: a district centre. */
export interface NamedPlace {
  /** Stable id: used in the address bar, in browser storage and in forms. */
  id: string;
  name: string;
  lat: number;
  lng: number;
}

const EARTH_RADIUS_M = 6_378_137;
const RAD = Math.PI / 180;
const M2_PER_HA = 10_000;

/**
 * Area of a polygon on the globe, in hectares.
 * Spherical excess approximation (the formula Leaflet.draw uses); good to a
 * fraction of a per cent for field-sized shapes. Fewer than three points is 0.
 */
export function polygonAreaHa(points: readonly LatLng[]): number {
  if (points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const [lat1, lng1] = points[i];
    const [lat2, lng2] = points[(i + 1) % points.length];
    sum += (lng2 - lng1) * RAD * (2 + Math.sin(lat1 * RAD) + Math.sin(lat2 * RAD));
  }
  return Math.abs((sum * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2) / M2_PER_HA;
}

/** Which side of the line p→q the point r is on: 1 left, −1 right, 0 on the line. */
const side = ([pLat, pLng]: LatLng, [qLat, qLng]: LatLng, [rLat, rLng]: LatLng): number =>
  Math.sign((qLng - pLng) * (rLat - pLat) - (qLat - pLat) * (rLng - pLng));

/** True when the segments a–b and c–d cross each other at one point inside both (touching does not count). */
const segmentsCross = (a: LatLng, b: LatLng, c: LatLng, d: LatLng): boolean =>
  side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;

/**
 * True when two edges of an outline cross each other: corners clicked out of order make a
 * "bow tie", and the area of such a shape is wrong (down to 0 ha). Edges that only touch do
 * not count. Latitude and longitude are treated as a plane, which is right for field-sized shapes.
 */
export function crossesItself(points: readonly LatLng[]): boolean {
  const n = points.length;
  if (n < 4) return false;
  for (let i = 0; i < n; i++) {
    // Edge i runs from corner i to i+1; its neighbours share a corner with it and are skipped.
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsCross(points[i], points[i + 1], points[j], points[(j + 1) % n])) return true;
    }
  }
  return false;
}

/** Decimals a coordinate keeps before it leaves the browser: 0.01° is about 1 km. */
export const COORD_DECIMALS = 2;

/**
 * A coordinate rounded to two decimals. A visitor's own position is never
 * sent anywhere more precisely than this.
 */
export const roundCoord = (degrees: number): number => {
  const factor = 10 ** COORD_DECIMALS;
  return Math.round(degrees * factor) / factor;
};

/** True when the point lies inside the box (edges included). */
export const withinBounds = (lat: number, lng: number, [[south, west], [north, east]]: Bounds): boolean =>
  Number.isFinite(lat) && Number.isFinite(lng) && lat >= south && lat <= north && lng >= west && lng <= east;
