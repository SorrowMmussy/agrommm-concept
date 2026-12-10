/** A point on the map as [latitude, longitude] in degrees. */
export type LatLng = [lat: number, lng: number];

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
