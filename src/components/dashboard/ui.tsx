import { useRef, type CSSProperties, type ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Inbox, Minus, Star } from "lucide-react";
import { BentoFx } from "@/components/ui/magic-bento";
import { clamp, countFormat, labelOf, percent, ratio, type Tone } from "./format";
import { explainElement } from "./tour";
import { useReveal } from "./reveal";

/** Small "?" in a card's bottom-right corner: the mascot flies over and explains that card. */
export function HelpButton({ label }: { label: string }) {
  return (
    <button type="button" className="help-btn" aria-label={`Explain ${label}`} title="Explain this card"
      onClick={(event) => { event.preventDefault(); event.stopPropagation(); void explainElement(event.currentTarget); }}>
      ?
    </button>
  );
}

/* ------------------------------------------------------------------ layout */

/** A Magic Bento card: spotlight, border glow and specks come from <BentoFx />. */
export function Panel({ title, subtitle, action, footer, span = 4, className = "", children }: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  footer?: ReactNode;
  span?: 3 | 4 | 5 | 6 | 7 | 8 | 12;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const { replay, phase } = useReveal(ref);
  return (
    <section ref={ref} className={`panel span-${span} ${className}`} data-bento data-reveal={phase}>
      <BentoFx />
      <header className="panel-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action && <div className="panel-action">{action}</div>}
      </header>
      {/* Remounted each time the card scrolls into view, replaying chart and bar animations. */}
      <div className="panel-body" key={replay}>{children}</div>
      {footer && <footer className="panel-foot">{footer}</footer>}
      <HelpButton label={title} />
    </section>
  );
}

function KpiCard({ item }: { item: KpiItem }) {
  const ref = useRef<HTMLElement>(null);
  const { replay, phase } = useReveal(ref);
  return (
    <article ref={ref} className="kpi-card" data-bento data-reveal={phase}>
      <BentoFx stars={10} />
      <div className="kpi-top">
        {item.icon && <span className="kpi-icon" aria-hidden>{item.icon}</span>}
        <span className="kpi-label">{item.label}</span>
      </div>
      <strong className="kpi-value" title={item.title}>{item.value}</strong>
      {item.foot && <div className="kpi-foot" key={replay}>{item.foot}</div>}
      <HelpButton label={item.label} />
    </article>
  );
}

export type KpiItem ={ label: string; value: string; title?: string; foot?: ReactNode; icon?: ReactNode };

/** A row of small Magic Bento cards: icon + label header, the headline number, an optional footnote. */
export function KpiStrip({ items }: { items: KpiItem[] }) {
  return (
    <section className="kpi-grid" style={{ "--cols": items.length } as CSSProperties}>
      {items.map((item) => <KpiCard key={item.label} item={item} />)}
    </section>
  );
}

export function StatRow({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="stat-row">
      <div>
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </div>
      <b>{value}</b>
    </div>
  );
}

/* ------------------------------------------------------------------ atoms */

export function Delta({ value, goodWhenUp = true, suffix }: { value: number; goodWhenUp?: boolean; suffix?: string }) {
  const flat = Math.abs(value) < 0.05;
  const up = value > 0;
  const good = flat ? null : up === goodWhenUp;
  return (
    <span className={`delta ${good === null ? "flat" : good ? "good" : "bad"}`}>
      {flat ? <Minus size={12} /> : up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      {percent(Math.abs(value))}
      {suffix && <span className="delta-suffix">{suffix}</span>}
    </span>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}><i aria-hidden />{children}</span>;
}

export type MeterTone = "brand" | "gold" | "good" | "warning" | "critical" | "muted";

export function Meter({ value, tone = "brand", label, thin }: { value: number; tone?: MeterTone; label?: string; thin?: boolean }) {
  return (
    <div className={`meter meter-${tone} ${thin ? "meter-thin" : ""}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamp(value))} aria-label={label}>
      <i style={{ width: `${clamp(value)}%` }} />
    </div>
  );
}

export function Sparkline({ values, color = "var(--series-1)", height = 28 }: { values: number[]; color?: string; height?: number }) {
  if (values.length < 2) return null;
  const width = 100;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => [(index / (values.length - 1)) * width, height - 2 - ((value - min) / span) * (height - 4)]);
  const line = points.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg className="sparkline" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={{ height }} aria-hidden>
      <path className="sparkline-area" d={`${line} L${width},${height} L0,${height} Z`} fill={color} opacity={0.08} />
      <path className="sparkline-line" d={line} pathLength={1} fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Stars({ value, size = 13 }: { value: number; size?: number }) {
  return (
    <span className="stars" aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span className="star" key={star}>
          <Star size={size} />
          <span style={{ width: `${clamp(value - star + 1, 0, 1) * 100}%` }}><Star size={size} fill="currentColor" /></span>
        </span>
      ))}
    </span>
  );
}

/** Half-circle gauge for a single ratio (target attainment, budget absorption). */
export function RadialGauge({ value, label, sublabel, tone = "brand" }: { value: number; label: string; sublabel?: string; tone?: MeterTone }) {
  const radius = 80;
  const length = Math.PI * radius;
  const filled = (clamp(value) / 100) * length;
  return (
    <div className="gauge">
      <svg viewBox="0 0 200 112" role="img" aria-label={`${label}: ${percent(value)}`}>
        <path d="M20 100 A80 80 0 0 1 180 100" className="gauge-track" />
        <path d="M20 100 A80 80 0 0 1 180 100" className="gauge-fill" stroke={tone === "gold" ? "var(--series-2)" : "var(--series-1)"}
          style={{ strokeDasharray: `${length} ${length}`, strokeDashoffset: length - filled, "--gauge-from": length, "--gauge-to": length - filled } as CSSProperties} />
      </svg>
      <div className="gauge-text">
        <strong>{percent(value)}</strong>
        <span>{label}</span>
        {sublabel && <small>{sublabel}</small>}
      </div>
    </div>
  );
}

export function LegendKey({ color, label, value, shape = "square" }: { color: string; label: string; value?: string; shape?: "dot" | "line" | "square" }) {
  return (
    <span className="legend-key">
      <i className={`key-${shape}`} style={{ background: color }} aria-hidden />
      <span>{label}</span>
      {value && <b>{value}</b>}
    </span>
  );
}

export function TabGroup({ tabs, active, onChange, label }: { tabs: { id: string; label: string }[]; active: string; onChange: (value: string) => void; label: string }) {
  return (
    <div className="segmented" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button type="button" role="tab" aria-selected={active === tab.id} key={tab.id} className={active === tab.id ? "active" : ""} onClick={() => onChange(tab.id)}>
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ states */

export function Empty({ message = "No data in this range yet", height = 150 }: { message?: string; height?: number }) {
  return (
    <div className="empty" style={{ minHeight: height }}>
      <span className="empty-icon"><Inbox size={17} /></span>
      <span>{message}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ loading skeleton */

function Bar({ w, h = 10, r, style }: { w: number | string; h?: number; r?: number; style?: CSSProperties }) {
  return <span className="skeleton" style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

function RowHeadSkeleton({ title = 110 }: { title?: number }) {
  return (
    <div className="row-head">
      <Bar w={24} h={18} r={99} />
      <Bar w={title} h={11} />
      <span className="row-rule" aria-hidden />
    </div>
  );
}

function PanelHeadSkeleton({ title = 130 }: { title?: number }) {
  return (
    <header className="panel-head">
      <div>
        <Bar w={title} h={12} />
        <Bar w={title + 50} h={9} style={{ marginTop: 6 }} />
      </div>
    </header>
  );
}

const SKELETON_BARS = [38, 62, 30, 74, 46, 88, 54, 40, 70, 34, 80, 58];

/** Mirrors the first screen of the page — section heading, hero + target card, KPI cards, map + list. */
export function ViewSkeleton() {
  return (
    <div className="page-sections" aria-busy="true" aria-label="Loading dashboard data">
      <section className="page-section">
        <header className="section-head">
          <Bar w={150} h={16} />
          <Bar w={260} h={10} />
        </header>
        <div className="view">
          <div className="row">
            <RowHeadSkeleton />
            <div className="bento">
              <div className="hero span-8">
                <div className="hero-top">
                  <div style={{ flex: 1 }}>
                    <Bar w={150} h={10} />
                    <Bar w="32%" h={32} style={{ marginTop: 8 }} />
                    <Bar w={190} h={10} style={{ marginTop: 10 }} />
                  </div>
                  <Bar w={170} h={30} r={99} />
                </div>
                <div className="chart-skeleton" style={{ height: 180, marginTop: 12 }}>
                  {SKELETON_BARS.map((bar, index) => <span key={index} style={{ height: `${bar}%` }} />)}
                </div>
                <div className="hero-stats">
                  {[0, 1, 2].map((index) => (
                    <div key={index}><Bar w="45%" h={9} /><Bar w="35%" h={14} style={{ marginTop: 6 }} /></div>
                  ))}
                </div>
              </div>
              <div className="panel span-4">
                <PanelHeadSkeleton />
                <div className="panel-body">
                  <span className="skeleton skeleton-gauge" />
                  <Bar w="100%" h={6} r={99} style={{ marginTop: 16 }} />
                  <div className="stat-list">
                    {[0, 1, 2].map((index) => <div className="stat-row" key={index}><Bar w="45%" h={10} /><Bar w={52} h={12} /></div>)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="kpi-grid" style={{ "--cols": 4 } as CSSProperties}>
            {[0, 1, 2, 3].map((index) => (
              <div className="kpi-card" key={index}>
                <div className="kpi-top"><Bar w={30} h={30} r={9} /><Bar w="48%" h={10} /></div>
                <Bar w="58%" h={22} style={{ marginTop: 12 }} />
                <Bar w="76%" h={9} style={{ marginTop: 10 }} />
              </div>
            ))}
          </div>

          <div className="row">
            <RowHeadSkeleton title={130} />
            <div className="bento">
              <div className="panel span-4">
                <PanelHeadSkeleton title={120} />
                <div className="panel-body skeleton-list">
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <div key={index}>
                      <Bar w={20} h={20} r={99} />
                      <div><Bar w={`${68 - index * 5}%`} h={10} /><Bar w="100%" h={4} r={99} style={{ marginTop: 7 }} /></div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="panel span-8">
                <PanelHeadSkeleton title={110} />
                <div className="panel-body"><span className="skeleton skeleton-map" /></div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ lists */

/** Ranked horizontal bars rendered in HTML: rank · name · value, with a proportional bar underneath. */
export function RankedList({ items, format, limit = 6, showShare = true, color = "var(--series-1)", numbered = true }: {
  items: { name: string; value: number; meta?: string }[];
  format: (value: number) => string;
  limit?: number;
  showShare?: boolean;
  color?: string;
  numbered?: boolean;
}) {
  if (!items.length) return <Empty />;
  const visible = items.slice(0, limit);
  const max = Math.max(1, ...visible.map((item) => item.value));
  const total = items.reduce((sum, item) => sum + item.value, 0);
  return (
    <ol className={`rank-list ${numbered ? "" : "plain"}`}>
      {visible.map((item, index) => (
        <li key={`${item.name}-${index}`} title={`${item.name}: ${format(item.value)} (${percent(ratio(item.value, total))})`}>
          <div className="rank-row">
            {numbered && <span className="rank-index">{index + 1}</span>}
            <span className="rank-name">
              <span>{item.name}</span>
              {item.meta && <small>{item.meta}</small>}
            </span>
            <span className="rank-value">
              {format(item.value)}
              {showShare && <small>{percent(ratio(item.value, total))}</small>}
            </span>
          </div>
          <div className="rank-bar"><i style={{ width: `${(item.value / max) * 100}%`, background: color, "--diagram-delay": `${index * 60}ms` } as CSSProperties} /></div>
        </li>
      ))}
    </ol>
  );
}

/** One whole split into parts — a segmented bar plus a legend that lists every part. */
export function SegmentedBar({ items, colors, format = countFormat, total: totalLabel, compact }: {
  items: { name: string; value: number }[];
  colors: Record<string, string>;
  format?: (value: number) => string;
  total?: string;
  compact?: boolean;
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (!total) return <Empty height={120} />;
  return (
    <div className={`segmented-figure ${compact ? "compact" : ""}`}>
      {totalLabel && (
        <div className="segment-total">
          <strong>{format(total)}</strong>
          <span>{totalLabel}</span>
        </div>
      )}
      <div className="segment-bar" role="img" aria-label={items.map((item) => `${labelOf(item.name)} ${percent(ratio(item.value, total), 0)}`).join(", ")}>
        {items.filter((item) => item.value > 0).map((item, index) => (
          <span key={item.name} style={{ flexGrow: item.value, background: colors[item.name], "--diagram-delay": `${index * 70}ms` } as CSSProperties} title={`${labelOf(item.name)}: ${format(item.value)} (${percent(ratio(item.value, total))})`} />
        ))}
      </div>
      <ul className="segment-legend">
        {items.map((item) => (
          <li key={item.name}>
            <i style={{ background: colors[item.name] }} aria-hidden />
            <span>{labelOf(item.name)}</span>
            <b>{format(item.value)}</b>
            <small>{percent(ratio(item.value, total))}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Funnel({ stages }: { stages: { name: string; value: number }[] }) {
  const first = stages[0]?.value ?? 0;
  if (!first) return <Empty message="No candidates in this range yet" />;
  const last = stages[stages.length - 1]?.value ?? 0;
  return (
    <div className="funnel">
      {stages.map((stage, index) => (
        <div className="funnel-row" key={stage.name}>
          <span className="funnel-label">{labelOf(stage.name)}</span>
          <div className="funnel-track"><i style={{ width: `${Math.max(3, ratio(stage.value, first))}%`, "--diagram-delay": `${index * 90}ms` } as CSSProperties} /></div>
          <b>{countFormat(stage.value)}</b>
          <small>{index ? percent(ratio(stage.value, stages[index - 1].value), 0) : ""}</small>
        </div>
      ))}
      <p className="funnel-summary">Applicant → hire conversion <b>{percent(ratio(last, first))}</b></p>
    </div>
  );
}
