// Converts the geoBoundaries IDN ADM1 GeoJSON into compact, pre-projected SVG paths.
// Source data: geoBoundaries IDN ADM1 simplified GeoJSON (https://www.geoboundaries.org, OpenStreetMap, ODbL 1.0).
// Usage: node scripts/generate-map-paths.mjs <input.geojson> src/components/dashboard/indonesia-provinces.ts [tolerancePx]
import fs from "node:fs";

const [input, output, tol = "0.55"] = process.argv.slice(2);
const TOLERANCE = Number(tol);
const MAP = { minLon: 94.6, maxLon: 141.4, maxLat: 6.3, minLat: -11.3, scale: 20 };
const project = ([lon, lat]) => [(lon - MAP.minLon) * MAP.scale, (MAP.maxLat - lat) * MAP.scale];

const NAMES = {
  "ID-AC": "Aceh", "ID-SU": "Sumatera Utara", "ID-SB": "Sumatera Barat", "ID-RI": "Riau", "ID-KR": "Kepulauan Riau",
  "ID-JA": "Jambi", "ID-BE": "Bengkulu", "ID-SS": "Sumatera Selatan", "ID-BB": "Kepulauan Bangka Belitung", "ID-LA": "Lampung",
  "ID-BT": "Banten", "ID-JK": "DKI Jakarta", "ID-JB": "Jawa Barat", "ID-JT": "Jawa Tengah", "ID-YO": "DI Yogyakarta",
  "ID-JI": "Jawa Timur", "ID-BA": "Bali", "ID-NB": "Nusa Tenggara Barat", "ID-NT": "Nusa Tenggara Timur",
  "ID-KB": "Kalimantan Barat", "ID-KT": "Kalimantan Tengah", "ID-KS": "Kalimantan Selatan", "ID-KI": "Kalimantan Timur",
  "ID-KU": "Kalimantan Utara", "ID-SA": "Sulawesi Utara", "ID-GO": "Gorontalo", "ID-ST": "Sulawesi Tengah",
  "ID-SR": "Sulawesi Barat", "ID-SN": "Sulawesi Selatan", "ID-SG": "Sulawesi Tenggara", "ID-MA": "Maluku",
  "ID-MU": "Maluku Utara", "ID-PA": "Papua", "ID-PB": "Papua Barat",
};

// Douglas–Peucker on an open polyline (iterative, so very long rings are fine).
function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  const sq = tolerance * tolerance;
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy;
    let index = -1;
    let max = sq;
    for (let i = a + 1; i < b; i += 1) {
      const [px, py] = points[i];
      let t = len ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
      t = Math.max(0, Math.min(1, t));
      const ex = ax + t * dx - px;
      const ey = ay + t * dy - py;
      const dist = ex * ex + ey * ey;
      if (dist > max) { max = dist; index = i; }
    }
    if (index > -1) {
      keep[index] = 1;
      stack.push([a, index], [index, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

const area = (ring) => {
  let total = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) total += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  return Math.abs(total / 2);
};
const centroid = (ring) => {
  let x = 0, y = 0, a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const cross = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    a += cross;
    x += (ring[j][0] + ring[i][0]) * cross;
    y += (ring[j][1] + ring[i][1]) * cross;
  }
  return a ? [x / (3 * a), y / (3 * a)] : ring[0];
};
const fmt = (value) => {
  const text = value.toFixed(1);
  return text.endsWith(".0") ? text.slice(0, -2) : text;
};

const data = JSON.parse(fs.readFileSync(input, "utf8"));
const provinces = [];
let rawPoints = 0;
let keptPoints = 0;
for (const feature of data.features) {
  const iso = feature.properties.shapeISO;
  const name = NAMES[iso];
  if (!name) throw new Error("unmapped ISO " + iso);
  const polygons = feature.geometry.type === "Polygon" ? [feature.geometry.coordinates] : feature.geometry.coordinates;
  // Outer rings only: holes in province polygons are negligible at this scale.
  const rings = polygons.map((polygon) => {
    rawPoints += polygon[0].length;
    const projected = polygon[0].map(project);
    const closed = simplify(projected, TOLERANCE);
    return closed.length >= 4 ? closed : null;
  }).filter(Boolean).map((ring) => ({ ring, area: area(ring) })).sort((a, b) => b.area - a.area);
  // Drop specks (tiny islets) but always keep the province's largest landmass.
  const kept = rings.filter((entry, index) => index === 0 || entry.area >= 1.2);
  keptPoints += kept.reduce((sum, entry) => sum + entry.ring.length, 0);
  const d = kept.map(({ ring }) => {
    const pts = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring;
    return "M" + pts.map(([x, y]) => `${fmt(x)} ${fmt(y)}`).join("L") + "Z";
  }).join("");
  const [cx, cy] = centroid(kept[0].ring);
  provinces.push({ iso, province: name, cx: Number(fmt(cx)), cy: Number(fmt(cy)), d });
}
provinces.sort((a, b) => a.province.localeCompare(b.province, "id"));

const width = Math.round((MAP.maxLon - MAP.minLon) * MAP.scale);
const height = Math.round((MAP.maxLat - MAP.minLat) * MAP.scale);
const body = `/*
 * Indonesian province boundaries (34 provinces, 2017), pre-projected for the dashboard map.
 *
 * GENERATED FILE — do not edit by hand. Regenerate with scripts/generate-map-paths.mjs.
 * Source: geoBoundaries IDN ADM1 (simplified), built from OpenStreetMap data.
 * © OpenStreetMap contributors, Open Data Commons Open Database License (ODbL) 1.0.
 *   https://www.geoboundaries.org · https://www.openstreetmap.org/copyright
 *
 * Projection: equirectangular, x = (lon - ${MAP.minLon}) * ${MAP.scale}, y = (${MAP.maxLat} - lat) * ${MAP.scale}.
 * Simplified with Douglas–Peucker at ${TOLERANCE} px; islets under 1.2 px² dropped.
 * ${rawPoints} source vertices → ${keptPoints} kept.
 */

export const MAP_FRAME = ${JSON.stringify({ ...MAP, width, height })} as const;

export type ProvincePath = { iso: string; province: string; cx: number; cy: number; d: string };

export const PROVINCE_PATHS: ProvincePath[] = [
${provinces.map((p) => `  { iso: "${p.iso}", province: "${p.province}", cx: ${p.cx}, cy: ${p.cy}, d: "${p.d}" },`).join("\n")}
];
`;
fs.writeFileSync(output, body);
console.log({ provinces: provinces.length, rawPoints, keptPoints, bytes: Buffer.byteLength(body), width, height });
