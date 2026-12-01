"use client";

import { useId } from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Empty, LegendKey } from "./ui";
import { compactMoney, compactNumber, countFormat, labelOf, money, percent, ratio } from "./format";

type TooltipItem = { name?: string; value?: number | string; color?: string; fill?: string; stroke?: string; payload?: Record<string, unknown> };

const AXIS_TICK = { fill: "var(--muted)", fontSize: 11 };
const GRID = { stroke: "var(--grid)", vertical: false } as const;

/** A DOM-safe id for SVG gradients (React ids contain characters url() dislikes). */
const useSvgId = () => `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

function ChartTooltip({ active, payload, label, format = money, labelFormat }: {
  active?: boolean;
  payload?: TooltipItem[];
  label?: string | number;
  format?: (value: number) => string;
  labelFormat?: (label: string) => string;
}) {
  if (!active || !payload?.length) return null;
  const heading = label !== undefined && label !== "" ? (labelFormat ? labelFormat(String(label)) : String(label)) : null;
  return (
    <div className="chart-tooltip">
      {heading && <strong>{heading}</strong>}
      {payload.map((item, index) => {
        const swatch = (item.payload?.__color as string | undefined)
          ?? [item.color, item.stroke, item.fill].find((value) => value && !value.startsWith("url(")) ?? "var(--series-1)";
        return (
          <div className="tooltip-row" key={`${item.name}-${index}`}>
            <i style={{ background: swatch }} />
            <span>{item.name}</span>
            <b>{format(Number(item.value || 0))}</b>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ donut */

export function DonutChart({ data, colors, format = money, centerLabel, height = 128 }: {
  data: { name: string; value: number }[];
  colors: Record<string, string>;
  format?: (value: number) => string;
  centerLabel: string;
  height?: number;
}) {
  const total = data.reduce((sum, row) => sum + row.value, 0);
  if (!data.length || !total) return <Empty />;
  const shortFormat = format === money ? compactMoney : countFormat;
  const rows = data.map((row) => ({ ...row, label: labelOf(row.name), __color: colors[row.name] }));
  return (
    <div className="donut">
      <div className="donut-chart" style={{ height, width: height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="value" nameKey="label" innerRadius="74%" outerRadius="100%" paddingAngle={2} cornerRadius={4} stroke="none" startAngle={90} endAngle={-270}
              isAnimationActive="auto" animationBegin={80} animationDuration={900} animationEasing="ease-out">
              {rows.map((row) => <Cell key={row.name} fill={colors[row.name]} />)}
            </Pie>
            <Tooltip content={<ChartTooltip format={format} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center">
          <strong>{shortFormat(total)}</strong>
          <span>{centerLabel}</span>
        </div>
      </div>
      <ul className="donut-legend">
        {rows.map((row) => (
          <li key={row.name} title={`${row.label}: ${format(row.value)}`}>
            <i style={{ background: colors[row.name] }} aria-hidden />
            <span className="legend-name">{row.label}</span>
            <b>{shortFormat(row.value)}</b>
            <small>{percent(ratio(row.value, total), 0)}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ trend */

export function TrendChart({ data, mode, tickFormat, labelFormat, height = 210 }: {
  data: { key: string; revenue: number; target: number; expenses: number }[];
  mode: "target" | "expense";
  tickFormat: (key: string) => string;
  labelFormat: (key: string) => string;
  height?: number;
}) {
  const id = useSvgId();
  if (!data.length) return <Empty height={height} />;
  const common = { data, margin: { top: 10, right: 6, left: 0, bottom: 0 } };
  const xAxis = <XAxis dataKey="key" tickFormatter={tickFormat} axisLine={false} tickLine={false} tick={AXIS_TICK} tickMargin={10} minTickGap={14} />;
  const yAxis = <YAxis axisLine={false} tickLine={false} tick={AXIS_TICK} tickFormatter={compactNumber} width={52} tickMargin={4} />;
  const tooltip = <Tooltip content={<ChartTooltip labelFormat={labelFormat} />} cursor={mode === "target" ? { fill: "var(--hover)" } : { stroke: "var(--axis)", strokeWidth: 1 }} />;
  const activeDot = (fill: string) => ({ r: 4, stroke: "var(--surface)", strokeWidth: 2, fill });

  return (
    <div className="trend-chart">
      <div className="chart-legend">
        {mode === "target" ? (
          <><LegendKey color="var(--series-1)" label="Revenue" /><LegendKey color="var(--series-2)" label="Target" shape="line" /></>
        ) : (
          <><LegendKey color="var(--series-1)" label="Revenue" shape="line" /><LegendKey color="var(--series-2)" label="Expenses" shape="line" /></>
        )}
      </div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          {mode === "target" ? (
            <ComposedChart {...common}>
              <CartesianGrid {...GRID} />
              {xAxis}{yAxis}{tooltip}
              <Bar dataKey="revenue" name="Revenue" fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={20}
                isAnimationActive="auto" animationBegin={100} animationDuration={850} animationEasing="ease-out" />
              <Line dataKey="target" name="Target" type="monotone" stroke="var(--series-2)" strokeWidth={1.75} strokeDasharray="5 4" dot={false} activeDot={activeDot("var(--series-2)")}
                isAnimationActive="auto" animationBegin={220} animationDuration={1050} animationEasing="ease-out" />
            </ComposedChart>
          ) : (
            <AreaChart {...common}>
              <defs>
                <linearGradient id={`${id}-revenue`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: "var(--series-1)", stopOpacity: 0.16 }} />
                  <stop offset="100%" style={{ stopColor: "var(--series-1)", stopOpacity: 0 }} />
                </linearGradient>
              </defs>
              <CartesianGrid {...GRID} />
              {xAxis}{yAxis}{tooltip}
              <Area dataKey="expenses" name="Expenses" type="monotone" stroke="var(--series-2)" strokeWidth={1.75} fill="transparent" activeDot={activeDot("var(--series-2)")}
                isAnimationActive="auto" animationBegin={100} animationDuration={950} animationEasing="ease-out" />
              <Area dataKey="revenue" name="Revenue" type="monotone" stroke="var(--series-1)" strokeWidth={2.25} fill={`url(#${id}-revenue)`} activeDot={activeDot("var(--series-1)")}
                isAnimationActive="auto" animationBegin={220} animationDuration={1050} animationEasing="ease-out" />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ columns */

type ColumnSeries = { key: string; name: string; color: string };

export function ColumnChart({ data, xKey, series, format = countFormat, tickFormat, height = 190, onSelect, selectedId, cellColor, layout = "vertical" }: {
  data: Record<string, string | number>[];
  xKey: string;
  series: ColumnSeries[];
  format?: (value: number) => string;
  tickFormat?: (value: string) => string;
  height?: number;
  onSelect?: (id: number) => void;
  selectedId?: number | null;
  cellColor?: (row: Record<string, string | number>) => string;
  /** "horizontal" draws bars left→right with category labels on the y axis. */
  layout?: "vertical" | "horizontal";
}) {
  if (!data.length) return <Empty height={height} />;
  const horizontal = layout === "horizontal";
  const rows = cellColor ? data.map((row) => ({ ...row, __color: cellColor(row) })) : data;
  const handleClick = (entry: unknown) => {
    const row = (entry as { payload?: { id?: number } })?.payload;
    if (onSelect && row?.id) onSelect(row.id);
  };
  const categoryAxis = horizontal
    ? <YAxis type="category" dataKey={xKey} axisLine={false} tickLine={false} tick={AXIS_TICK} tickFormatter={tickFormat} width={96} />
    : <XAxis dataKey={xKey} axisLine={false} tickLine={false} tick={AXIS_TICK} tickFormatter={tickFormat} interval="preserveStartEnd" minTickGap={4} tickMargin={8} />;
  const valueAxis = horizontal
    ? <XAxis type="number" hide />
    : <YAxis axisLine={false} tickLine={false} tick={AXIS_TICK} tickFormatter={compactNumber} width={40} allowDecimals={false} />;
  return (
    <div className="column-chart">
      {series.length > 1 && (
        <div className="chart-legend">
          {series.map((item) => <LegendKey key={item.key} color={item.color} label={item.name} />)}
        </div>
      )}
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 6, right: horizontal ? 12 : 4, left: 0, bottom: 0 }} barGap={2} barCategoryGap="26%">
            <CartesianGrid stroke="var(--grid)" vertical={horizontal} horizontal={!horizontal} />
            {categoryAxis}{valueAxis}
            <Tooltip content={<ChartTooltip format={format} labelFormat={tickFormat} />} cursor={{ fill: "var(--hover)" }} />
            {series.map((item, index) => (
              <Bar key={item.key} dataKey={item.key} name={item.name} fill={item.color} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={horizontal ? 14 : 22}
                isAnimationActive="auto" animationBegin={index * 140} animationDuration={850} animationEasing="ease-out"
                onClick={onSelect ? handleClick : undefined} cursor={onSelect ? "pointer" : undefined}>
                {(cellColor || selectedId) && data.map((row, index) => (
                  <Cell key={index} fill={cellColor ? cellColor(row) : item.color} fillOpacity={selectedId && Number(row.id) !== selectedId ? 0.3 : 1} />
                ))}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
