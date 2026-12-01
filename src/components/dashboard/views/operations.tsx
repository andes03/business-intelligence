"use client";

import { Boxes, CalendarClock, Headset, ShoppingCart, Warehouse } from "lucide-react";
import type { CSSProperties } from "react";
import { ColumnChart, DonutChart } from "../charts";
import {
  PRIORITY_COLOR, clamp, colorsFor, compactMoney, countFormat, decimal, hoursLabel, labelOf, money, percent, ratio,
  stateColors, statusTone,
} from "../format";
import { Badge, Empty, KpiStrip, Meter, Panel, SegmentedBar, StatRow, Stars } from "../ui";
import { Row } from "./row";
import { byPriority, type ViewProps } from "./shared";

export function OperationsView({ data }: ViewProps) {
  const k = data.kpis;
  const utilisation = ratio(k.totalStock, k.totalCapacity);
  const activePo = data.purchaseStatuses.filter((row) => row.name !== "cancelled").reduce((total, row) => total + row.value, 0);
  const tickets = data.ticketCategories;
  const ratedTickets = data.satisfactionScores.reduce((total, row) => total + row.value, 0);
  const maxScoreCount = Math.max(1, ...data.satisfactionScores.map((row) => row.value));

  return (
    <div className="view">
      <KpiStrip items={[
        { icon: <Boxes size={19} />, label: "Total stock", value: `${countFormat(k.totalStock)} units`, foot: <span className="kpi-note"><b>{countFormat(k.lowStockItems)}</b> items below reorder level</span> },
        { icon: <Warehouse size={19} />, label: "Warehouse utilization", value: percent(utilisation), foot: <Meter value={utilisation} label="Warehouse utilization" /> },
        { icon: <ShoppingCart size={19} />, label: "Procurement spend", value: compactMoney(k.poSpend), title: money(k.poSpend), foot: <span className="kpi-note"><b>{countFormat(activePo)}</b> active POs · <b>{decimal(k.avgPoLeadDays)}</b>-day lead time</span> },
        { icon: <CalendarClock size={19} />, label: "Supplier on-time rate", value: percent(k.poOnTimeRate), foot: <span className="kpi-note">POs received on schedule</span> },
        { icon: <Headset size={19} />, label: "Ticket resolution time", value: hoursLabel(k.avgResolutionHours), foot: <span className="kpi-note"><b>{countFormat(k.openTickets)}</b> tickets still open</span> },
      ]} />

      <Row view="operations" section="warehouses">
        <Panel span={7} title="Warehouse capacity" subtitle="Units stored against each warehouse's capacity">
          {data.warehouses.length ? (
            <ul className="capacity-list">
              {data.warehouses.map((warehouse) => {
                const used = ratio(warehouse.stock, warehouse.capacity);
                return (
                  <li key={warehouse.name}>
                    <div className="capacity-name"><strong>{warehouse.name.replace(/\s+Warehouse$/i, "")}</strong><small>{warehouse.city}</small></div>
                    <Meter value={used} tone={used >= 85 ? "critical" : used >= 65 ? "warning" : "brand"} label={`${warehouse.name} utilization`} />
                    <span className="num">{countFormat(warehouse.stock)} <small>/ {countFormat(warehouse.capacity)}</small></span>
                    <b className="num">{percent(used, 0)}</b>
                  </li>
                );
              })}
            </ul>
          ) : <Empty />}
        </Panel>

        <Panel span={5} title="Purchase orders" subtitle="Procurement status this period">
          <SegmentedBar items={data.purchaseStatuses} colors={stateColors(data.purchaseStatuses.map((row) => row.name))} total="purchase orders" />
          <div className="stat-list tight">
            <StatRow label="Average PO value" value={compactMoney(activePo ? k.poSpend / activePo : 0)} hint="excluding cancelled POs" />
            <StatRow label="Receiving lead time" value={`${decimal(k.avgPoLeadDays)} days`} hint="from PO created to received" />
          </div>
        </Panel>

      </Row>

      <Row view="operations" section="suppliers">
        <Panel span={7} title="Top suppliers" subtitle="Six suppliers with the largest purchase value">
          {data.supplierSpend.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Supplier</th><th className="right">POs</th><th className="right">Purchase value</th><th>Rating</th></tr></thead>
                <tbody>
                  {data.supplierSpend.map((supplier) => (
                    <tr key={supplier.name}>
                      <td><strong>{supplier.name}</strong><small className="cell-sub">{supplier.city}</small></td>
                      <td className="right num">{countFormat(supplier.orders)}</td>
                      <td className="right num strong">{money(supplier.spend)}</td>
                      <td><span className="rating"><Stars value={supplier.rating} size={12} /><b>{decimal(supplier.rating)}</b></span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty />}
        </Panel>

        <Panel span={5} title="Delivery reliability" subtitle="POs received on time, per supplier"
          footer={data.supplierDelivery.length ? (
            <div className="threshold-legend">
              <span><i className="tone-good" />≥ 90%</span><span><i className="tone-warning" />75–89%</span><span><i className="tone-critical" />&lt; 75%</span>
            </div>
          ) : undefined}>
          {data.supplierDelivery.length ? (
            <ul className="source-list">
              {data.supplierDelivery.slice(0, 5).map((supplier) => {
                const tone = supplier.rate >= 90 ? "good" : supplier.rate >= 75 ? "warning" : "critical";
                return (
                  <li key={supplier.name}>
                    <div><span>{supplier.name}</span><b>{percent(supplier.rate, 0)}</b></div>
                    <Meter value={Math.max(supplier.rate, 1.5)} thin tone={tone} label={`${supplier.name} on-time rate`} />
                    <small>{countFormat(supplier.total)} POs received</small>
                  </li>
                );
              })}
            </ul>
          ) : <Empty message="No POs received yet" />}
        </Panel>

      </Row>

      <Row view="operations" section="service">
        <Panel span={4} title="Tickets by category" subtitle="What customers ask about">
          <DonutChart data={tickets} colors={colorsFor("tickets", tickets)} format={countFormat} centerLabel="tickets" />
        </Panel>

        <Panel span={4} title="Tickets by priority" subtitle="Volume by urgency">
          <ColumnChart data={byPriority(data.ticketPriorities)} xKey="name" tickFormat={labelOf} height={170}
            series={[{ key: "value", name: "Tickets", color: "var(--series-1)" }]}
            cellColor={(row) => PRIORITY_COLOR[String(row.name)] ?? "var(--series-neutral)"} />
        </Panel>

        <Panel span={4} title="Customer satisfaction" subtitle={`${countFormat(ratedTickets)} tickets rated`}>
          {ratedTickets ? (
            <div className="rating-summary">
              <div className="rating-big">
                <strong>{decimal(k.satisfaction)}</strong>
                <Stars value={k.satisfaction} />
              </div>
              <ul className="rating-bars">
                {data.satisfactionScores.map((row, index) => (
                  <li key={row.name}>
                    <span>{row.name}★</span>
                    <div className="rank-bar"><i style={{ width: `${clamp((row.value / maxScoreCount) * 100)}%`, background: "var(--series-1)", "--diagram-delay": `${index * 70}ms` } as CSSProperties} /></div>
                    <b className="num">{countFormat(row.value)}</b>
                  </li>
                ))}
              </ul>
            </div>
          ) : <Empty message="No rated tickets yet" />}
        </Panel>

      </Row>

      <Row view="operations" section="follow-up">
        <Panel span={6} title="Products to restock" subtitle="Stock below the reorder level">
          {data.restock.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Product</th><th>Warehouse</th><th>Stock / minimum</th><th>Status</th></tr></thead>
                <tbody>
                  {data.restock.map((item, index) => {
                    const level = ratio(item.stock, item.minimum);
                    const critical = level <= 50;
                    return (
                      <tr key={`${item.product}-${index}`}>
                        <td><strong>{item.product}</strong></td>
                        <td>{item.warehouse}</td>
                        <td><div className="meter-cell"><Meter value={level} thin tone={critical ? "critical" : "warning"} label={`${item.product} stock`} /><span className="num">{countFormat(item.stock)} / {countFormat(item.minimum)}</span></div></td>
                        <td><Badge tone={critical ? "critical" : "warning"}>{critical ? "Critical" : "Low"}</Badge></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <Empty message="All stock is above the reorder level" height={120} />}
        </Panel>

        <Panel span={6} title="High-priority tickets" subtitle="Unresolved urgent and high tickets">
          {data.urgentTickets.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Ticket</th><th>Customer</th><th>Category</th><th>Priority</th></tr></thead>
                <tbody>
                  {data.urgentTickets.map((item, index) => (
                    <tr key={`${item.ticket}-${index}`}>
                      <td><span className="mono">{item.ticket}</span></td>
                      <td><strong>{item.customer}</strong></td>
                      <td>{labelOf(item.category)}</td>
                      <td><Badge tone={statusTone(item.priority)}>{labelOf(item.priority)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty message="No open high-priority tickets" height={120} />}
        </Panel>
      </Row>
    </div>
  );
}
