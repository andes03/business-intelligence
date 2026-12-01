"use client";

import { useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { CITY_COORDS, MAP_HEIGHT, MAP_WIDTH, PROVINCE_CENTERS, PROVINCE_PATHS, canonicalProvince, project } from "./indonesia-geo";
import { compactMoney, countFormat, money, percent, ratio } from "./format";

export type MapMetric = "revenue" | "orders" | "customers";
type Region = { province: string; revenue: number; orders: number; customers: number };
type Branch = { id: number; name: string; city: string; province: string; revenue: number; orders: number };
type Target = { kind: "region"; name: string } | { kind: "branch"; id: number };
type Hover = Target & { x: number; y: number };

export const METRIC_LABEL: Record<MapMetric, string> = { revenue: "Revenue", orders: "Orders", customers: "Customers" };
const formatMetric = (metric: MapMetric, value: number) => (metric === "revenue" ? compactMoney(value) : countFormat(value));
const STEPS = 5;

export function IndonesiaMap({ regions, branches, metric, highlight, onHighlight }: {
  regions: Region[];
  branches: Branch[];
  metric: MapMetric;
  highlight?: string | null;
  onHighlight?: (province: string | null) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<Hover | null>(null);

  const byProvince = new Map(regions.map((row) => [canonicalProvince(row.province), row]));
  const max = Math.max(1, ...regions.map((row) => row[metric]));
  const total = regions.reduce((sum, row) => sum + row[metric], 0);
  const step = (value: number) => (value > 0 ? Math.min(STEPS, Math.ceil((value / max) * STEPS)) : 0);

  const pins = branches.map((branch, index) => {
    const city = CITY_COORDS[branch.city];
    const point = city ? project(city) : PROVINCE_CENTERS[canonicalProvince(branch.province)];
    return point ? { ...branch, rank: index + 1, point } : null;
  }).filter((pin): pin is NonNullable<typeof pin> => Boolean(pin));

  const track = (event: MouseEvent, next: Target) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    setHover({ ...next, x: event.clientX - rect.left, y: event.clientY - rect.top });
    if (next.kind === "region") onHighlight?.(next.name);
  };
  const clear = () => { setHover(null); onHighlight?.(null); };

  const active = hover?.kind === "region" ? hover.name : highlight ?? null;
  const hoveredRegion = hover?.kind === "region" ? byProvince.get(hover.name) : null;
  const hoveredBranch = hover?.kind === "branch" ? pins.find((pin) => pin.id === hover.id) : null;

  return (
    <div className="map">
      <div className="map-canvas" ref={wrapRef} onMouseLeave={clear}>
        <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} role="img" aria-label={`Map of ${METRIC_LABEL[metric].toLowerCase()} by province in Indonesia`}>
          {/* 34 provinces from real boundaries; provinces with data are shaded by the metric. */}
          <g className="map-provinces">
            {PROVINCE_PATHS.map(({ iso, province, d }, index) => {
              const row = byProvince.get(province);
              const level = step(row?.[metric] ?? 0);
              return (
                <path key={iso} d={d}
                  className={`map-province ${row ? "has-data" : ""} ${active && active !== province ? "is-dim" : ""}`}
                  style={{ ...(level ? { fill: `var(--seq-${level})` } : {}), "--diagram-delay": `${index * 12}ms` } as CSSProperties}
                  onMouseMove={row ? (event) => track(event, { kind: "region", name: province }) : undefined}>
                  {!row && <title>{province}</title>}
                </path>
              );
            })}
          </g>
          <g className="map-pins">
            {pins.map((pin, index) => (
              <g key={pin.id} transform={`translate(${pin.point[0]} ${pin.point[1]})`} style={{ "--diagram-delay": `${index * 65}ms` } as CSSProperties} onMouseMove={(event) => track(event, { kind: "branch", id: pin.id })}>
                <circle r={7.5} className="pin-ring" />
                <text textAnchor="middle" dy="0.35em">{pin.rank}</text>
              </g>
            ))}
          </g>
        </svg>

        {hover && (hoveredRegion || hoveredBranch) && (
          <div className="chart-tooltip map-tooltip" style={{ left: hover.x, top: hover.y }}>
            {hoveredRegion && (
              <>
                <strong>{canonicalProvince(hoveredRegion.province)}</strong>
                <div className="tooltip-row"><span>Revenue</span><b>{money(hoveredRegion.revenue)}</b></div>
                <div className="tooltip-row"><span>Orders</span><b>{countFormat(hoveredRegion.orders)}</b></div>
                <div className="tooltip-row"><span>Customers</span><b>{countFormat(hoveredRegion.customers)}</b></div>
                <div className="tooltip-row"><span>Kontribusi {METRIC_LABEL[metric].toLowerCase()}</span><b>{percent(ratio(hoveredRegion[metric], total))}</b></div>
              </>
            )}
            {hoveredBranch && (
              <>
                <strong>{hoveredBranch.rank}. {hoveredBranch.name}</strong>
                <div className="tooltip-row"><span>{hoveredBranch.city}</span><b>{hoveredBranch.province}</b></div>
                <div className="tooltip-row"><span>Branch revenue</span><b>{money(hoveredBranch.revenue)}</b></div>
                <div className="tooltip-row"><span>Orders</span><b>{countFormat(hoveredBranch.orders)}</b></div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="map-legend">
        <div className="scale">
          <span>{METRIC_LABEL[metric]} by customer province</span>
          <div className="scale-steps">
            {Array.from({ length: STEPS }, (_, index) => <i key={index} style={{ background: `var(--seq-${index + 1})` }} />)}
          </div>
          <div className="scale-labels"><small>Low</small><small>{formatMetric(metric, max)}</small></div>
        </div>
        <div className="map-legend-end">
          <span className="pin-key"><i>1</i> Branch, number = revenue rank</span>
          <small className="map-credit">Boundaries © OpenStreetMap contributors</small>
        </div>
      </div>
    </div>
  );
}
