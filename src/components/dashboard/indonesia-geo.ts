/*
 * Map helpers for the Indonesia choropleth.
 *
 * Province shapes come from indonesia-provinces.ts, generated from geoBoundaries IDN ADM1
 * (© OpenStreetMap contributors, ODbL 1.0) and already projected into the map frame. This
 * module projects other points (branch cities) into the same frame and normalises names.
 */
import { MAP_FRAME, PROVINCE_PATHS } from "./indonesia-provinces";

type Point = [number, number];

export { PROVINCE_PATHS };
export const MAP_WIDTH = MAP_FRAME.width;
export const MAP_HEIGHT = MAP_FRAME.height;

/** lon/lat → map coordinates (same equirectangular frame the province paths were generated in). */
export const project = ([lon, lat]: Point): Point => [(lon - MAP_FRAME.minLon) * MAP_FRAME.scale, (MAP_FRAME.maxLat - lat) * MAP_FRAME.scale];

/** Projected centre of each province's main landmass, keyed by province name. */
export const PROVINCE_CENTERS: Record<string, Point> = Object.fromEntries(PROVINCE_PATHS.map((path) => [path.province, [path.cx, path.cy]]));

/** Branch / warehouse cities (lon, lat). Unknown cities fall back to their province centre. */
export const CITY_COORDS: Record<string, Point> = {
  "Jakarta Pusat": [106.83, -6.18], "Jakarta": [106.83, -6.18], "Bandung": [107.61, -6.91], "Surabaya": [112.75, -7.25],
  "Semarang": [110.42, -6.97], "Yogyakarta": [110.37, -7.8], "Medan": [98.67, 3.59], "Denpasar": [115.22, -8.65],
  "Makassar": [119.42, -5.14], "Balikpapan": [116.83, -1.27], "Palembang": [104.75, -2.98], "Pekanbaru": [101.45, 0.51],
  "Padang": [100.35, -0.95], "Malang": [112.63, -7.98], "Bekasi": [106.99, -6.24], "Tangerang": [106.63, -6.18],
  "Manado": [124.84, 1.47], "Pontianak": [109.33, -0.03], "Banjarmasin": [114.59, -3.32], "Jayapura": [140.7, -2.53],
};

const ALIASES: Record<string, string> = {
  "di yogyakarta": "DI Yogyakarta", "diy": "DI Yogyakarta", "yogyakarta": "DI Yogyakarta", "daerah istimewa yogyakarta": "DI Yogyakarta",
  "dki jakarta": "DKI Jakarta", "jakarta": "DKI Jakarta", "daerah khusus ibukota jakarta": "DKI Jakarta",
  "ntb": "Nusa Tenggara Barat", "ntt": "Nusa Tenggara Timur", "babel": "Kepulauan Bangka Belitung", "bangka belitung": "Kepulauan Bangka Belitung",
  "kepri": "Kepulauan Riau",
};

/** Normalises spelling differences such as "DKI JAKARTA" or "D.I. Yogyakarta" to the map's province names. */
export function canonicalProvince(name: string) {
  const clean = name.replace(/\./g, "").replace(/\s+/g, " ").trim().toLowerCase();
  if (ALIASES[clean]) return ALIASES[clean];
  return PROVINCE_PATHS.find((path) => path.province.toLowerCase() === clean)?.province ?? name;
}
