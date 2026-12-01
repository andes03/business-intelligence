"use client";

import { useRef, useState } from "react";
import { ArrowUpRight, ShoppingBag, Star, TrendingUp, UsersRound } from "lucide-react";
import { TrendChart } from "../charts";
import { IndonesiaMap, METRIC_LABEL, type MapMetric } from "../indonesia-map";
import { compactMoney, compactNumber, countFormat, decimal, money, monthLong, percent, ratio } from "../format";
import { Delta, HelpButton, KpiStrip, Meter, Panel, RadialGauge, StatRow, Stars, TabGroup } from "../ui";
import { BentoFx } from "@/components/ui/magic-bento";
import { Row } from "./row";
import { useReveal } from "../reveal";
import type { ViewId } from "../shell";
import type { ViewProps } from "./shared";

export function OverviewView({ data, tickFormat, goTo }: ViewProps) {
  const [trend, setTrend] = useState("target");
  const [metric, setMetric] = useState<MapMetric>("revenue");
  const [highlight, setHighlight] = useState<string | null>(null);
  // Replay the hero chart and count numbers up whenever these scroll into view.
  const heroRef = useRef<HTMLElement>(null);
  const { replay: heroReplay, phase: heroPhase } = useReveal(heroRef);
  const attentionRef = useRef<HTMLDivElement>(null);
  const { phase: attentionPhase } = useReveal(attentionRef);
  const k = data.kpis;
  const monthly = data.monthly;
  const best = monthly.reduce<(typeof monthly)[number] | null>((top, row) => (!top || row.revenue > top.revenue ? row : top), null);
  const activeMonths = monthly.filter((row) => row.revenue > 0).length;
  const withTarget = monthly.filter((row) => row.target > 0);
  const budgetUse = ratio(k.expenseTotal, k.budgetTotal);
  const orderedPo = data.purchaseStatuses.find((row) => row.name === "ordered")?.value ?? 0;

  const attention = [
    { href: "finance/collections", value: compactMoney(k.outstandingAmount), label: "Uncollected receivables", hint: `top ${countFormat(data.receivables.length)} unpaid orders` },
    { href: "operations/follow-up", value: countFormat(data.urgentTickets.length), label: "High-priority tickets", hint: `${countFormat(k.openTickets)} tickets still open` },
    { href: "operations/follow-up", value: countFormat(k.lowStockItems), label: "Items below reorder level", hint: k.lowStockItems ? "need reordering" : "all stock is healthy" },
    { href: "operations/warehouses", value: countFormat(orderedPo), label: "POs awaiting receipt", hint: `average lead time ${decimal(k.avgPoLeadDays)} days` },
  ];

  return (
    <div className="view">
      <Row view="overview" section="trend" aside={`${monthly.length} months`}>
        <article ref={heroRef} className="hero span-8" data-bento data-reveal={heroPhase}>
          <BentoFx stars={24} />
          <div className="hero-top">
            <div>
              <span className="hero-label">Total revenue · selected period</span>
              <div className="hero-figure" title={money(k.revenue)}><small>Rp</small>{compactNumber(k.revenue)}</div>
              <div className="hero-meta">
                <Delta value={k.revenueChange} suffix="vs last month" />
                <span>{money(k.revenue)}</span>
              </div>
            </div>
            <TabGroup label="Choose comparison" active={trend} onChange={setTrend} tabs={[{ id: "target", label: "vs target" }, { id: "expense", label: "vs expenses" }]} />
          </div>
          <div className="hero-chart" key={heroReplay}>
            <TrendChart data={monthly} mode={trend === "target" ? "target" : "expense"} tickFormat={tickFormat} labelFormat={monthLong} height={180} />
          </div>
          <div className="hero-stats">
            <div><span>Orders</span><b>{countFormat(k.orderCount)}</b></div>
            <div><span>Average / month</span><b>{compactMoney(activeMonths ? k.revenue / activeMonths : 0)}</b></div>
            <div><span>Best month</span><b>{best && best.revenue > 0 ? monthLong(best.key) : "—"}</b></div>
          </div>
          <HelpButton label="Total revenue" />
        </article>

        <Panel span={4} title="Target & budget" subtitle="Actuals for the selected period">
          <RadialGauge value={k.targetPercent} label="of revenue target reached" sublabel={`${compactMoney(k.revenue)} / ${compactMoney(k.targetTotal)}`} />
          <div className="meter-block">
            <div className="meter-head"><span>Budget used</span><b>{percent(budgetUse)}</b></div>
            <Meter value={budgetUse} tone="gold" label="Budget used" />
            <small>{compactMoney(k.expenseTotal)} of {compactMoney(k.budgetTotal)}</small>
          </div>
          <div className="stat-list">
            <StatRow label="Months on target" value={`${withTarget.filter((row) => row.revenue >= row.target).length} / ${withTarget.length}`} hint="of months with a target" />
            <StatRow label="Revenue − expenses" value={compactMoney(k.revenue - k.expenseTotal)} hint="revenue minus spending" />
          </div>
        </Panel>
      </Row>

      <KpiStrip items={[
        { icon: <TrendingUp />, label: "Gross profit", value: compactMoney(k.grossProfit), title: money(k.grossProfit), foot: <span className="kpi-note">Margin <b>{percent(ratio(k.grossProfit, k.itemSales))}</b> of item sales</span> },
        { icon: <ShoppingBag />, label: "Value per order", value: compactMoney(k.orderCount ? k.revenue / k.orderCount : 0), foot: <span className="kpi-note">across <b>{countFormat(k.orderCount)}</b> orders</span> },
        { icon: <UsersRound />, label: "Active customers", value: countFormat(k.activeCustomers), foot: <span className="kpi-note">Across <b>{data.regions.length}</b> provinces</span> },
        { icon: <Star />, label: "Satisfaction", value: `${decimal(k.satisfaction)}/5`, foot: <Stars value={k.satisfaction} /> },
      ]} />

      <Row view="overview" section="regions" aside={`${data.regions.length} provinces · ${data.branchPerformance.length} branches`}>
        <Panel span={6} className="branch-performance-panel" title="Branch performance" subtitle="Numbers match the map markers">
          <ol className="branch-list" aria-label="Performance of each branch" tabIndex={0}>
            {data.branchPerformance.map((branch, index) => {
              const attainment = ratio(branch.revenue, branch.target);
              return (
                <li key={branch.id} className={highlight === branch.province ? "is-active" : ""}
                  onMouseEnter={() => setHighlight(branch.province)} onMouseLeave={() => setHighlight(null)}>
                  <span className="pin-badge">{index + 1}</span>
                  <div className="branch-main">
                    <div className="branch-top"><span>{branch.city}</span><b>{compactMoney(branch.revenue)}</b></div>
                    <Meter value={attainment} thin label={`${branch.name} target attainment`} />
                    <div className="branch-sub"><span>{branch.province} · {countFormat(branch.orders)} orders</span><span>{branch.target ? `${percent(attainment, 0)} of target` : "no target"}</span></div>
                  </div>
                </li>
              );
            })}
          </ol>
        </Panel>

        <Panel span={6} className="map-panel" title="Regional reach" subtitle="Customer provinces and branch locations"
          action={<TabGroup label="Choose map metric" active={metric} onChange={(value) => setMetric(value as MapMetric)}
            tabs={(Object.keys(METRIC_LABEL) as MapMetric[]).map((id) => ({ id, label: METRIC_LABEL[id] }))} />}>
          <IndonesiaMap regions={data.regions} branches={data.branchPerformance} metric={metric} highlight={highlight} onHighlight={setHighlight} />
        </Panel>
      </Row>

      <Row view="overview" section="attention" aside="click to open" grid={false}>
        <div ref={attentionRef} className="attention" data-reveal={attentionPhase}>
          {attention.map(({ href, value, label, hint }) => (
            <div key={label} className="attention-cell">
            <a href={`#${href}`} className="attention-item" data-bento
              onClick={(event) => {
                event.preventDefault();
                const [view, section] = href.split("/") as [ViewId, string];
                goTo(view, section);
              }}>
              <BentoFx stars={8} />
              <div>
                <strong>{value}</strong>
                <span>{label}</span>
                <small>{hint}</small>
              </div>
              <ArrowUpRight className="attention-go" />
            </a>
            <HelpButton label={label} />
            </div>
          ))}
        </div>
      </Row>
    </div>
  );
}
