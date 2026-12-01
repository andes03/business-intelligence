"use client";

import { Ban, Receipt, Tag, Truck } from "lucide-react";
import { Check } from "lucide-react";
import { ColumnChart, DonutChart } from "../charts";
import { colorsFor, compactMoney, countFormat, decimal, foldOther, initials, labelOf, money, percent, ratio, stateColors } from "../format";
import { Badge, Empty, KpiStrip, Meter, Panel, RankedList, SegmentedBar } from "../ui";
import { Row } from "./row";
import { type ViewProps } from "./shared";

export function SalesView({ data }: ViewProps) {
  const k = data.kpis;
  const channels = foldOther(data.channelSales, 6);
  const segments = data.segments;
  const statusNames = data.orderStatuses.map((row) => row.name);

  return (
    <div className="view">
      <KpiStrip items={[
        { icon: <Receipt size={19} />, label: "Average order value", value: compactMoney(k.orderCount ? k.revenue / k.orderCount : 0), foot: <span className="kpi-note">across <b>{countFormat(k.orderCount)}</b> orders</span> },
        { icon: <Ban size={19} />, label: "Cancellation rate", value: percent(ratio(k.cancelledOrders, k.orderCount)), foot: <span className="kpi-note"><b>{countFormat(k.cancelledOrders)}</b> orders cancelled</span> },
        { icon: <Truck size={19} />, label: "Average delivery time", value: `${decimal(k.avgDeliveryDays)} days`, foot: <span className="kpi-note">from order placed to received</span> },
        { icon: <Tag size={19} />, label: "Discounts given", value: compactMoney(k.discountTotal), title: money(k.discountTotal), foot: <span className="kpi-note">Shipping <b>{compactMoney(k.shippingTotal)}</b> · Tax <b>{compactMoney(k.taxTotal)}</b></span> },
      ]} />

      <Row view="sales" section="products">
        <Panel span={5} title="Best-selling products" subtitle="Eight products with the highest sales value">
          <RankedList items={data.topProducts.map((row) => ({ name: row.name, value: row.value, meta: `${row.sku} · ${countFormat(row.qty)} units` }))} format={compactMoney} />
        </Panel>

        <Panel span={7} title="Sales by category" subtitle="Item subtotal by product category">
          <ColumnChart data={data.categorySales} xKey="name" format={money} height={236} layout="horizontal"
            series={[{ key: "value", name: "Sales", color: "var(--series-1)" }]} />
        </Panel>

      </Row>

      <Row view="sales" section="channels">
        <Panel span={4} title="Sales channels" subtitle="Transaction value per channel">
          <DonutChart data={channels} colors={colorsFor("channel", channels)} centerLabel="transaction value" />
        </Panel>

        <Panel span={4} title="Customer segments" subtitle="Revenue by segment and industry">
          <SegmentedBar items={segments} colors={colorsFor("segment", segments)} format={compactMoney} compact />
          <h4 className="sub-head">Industries</h4>
          <RankedList items={data.industries.map((row) => ({ name: labelOf(row.name), value: row.value }))} format={compactMoney} numbered={false} limit={4} color="var(--series-2)" />
        </Panel>

        <Panel span={4} title="Order status" subtitle="How orders are distributed this period">
          <SegmentedBar items={data.orderStatuses} colors={stateColors(statusNames, { processing: "var(--series-5)" })} total="orders" />
        </Panel>

      </Row>

      <Row view="sales" section="branches">
        <Panel span={7} title="Branch performance" subtitle="Revenue, customers and target attainment per branch">
          {data.branchPerformance.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Branch</th><th className="right">Orders</th><th className="right">Customers</th><th className="right">Revenue</th><th>Target attainment</th></tr></thead>
                <tbody>
                  {data.branchPerformance.map((branch) => {
                    const attainment = ratio(branch.revenue, branch.target);
                    return (
                      <tr key={branch.id}>
                        <td><strong>{branch.name.replace(/\s+Branch$/i, "")}</strong><small className="cell-sub">{branch.province}</small></td>
                        <td className="right num">{countFormat(branch.orders)}</td>
                        <td className="right num">{countFormat(branch.customers)}</td>
                        <td className="right num strong">{compactMoney(branch.revenue)}</td>
                        <td><div className="meter-cell"><Meter value={attainment} thin tone={attainment >= 100 ? "good" : "brand"} label={`${branch.name} target`} /><span className="num">{branch.target ? percent(attainment, 0) : "—"}</span></div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <Empty />}
        </Panel>

        <Panel span={5} title="Revenue by province" subtitle="Based on customer location">
          <RankedList items={data.regions.map((row) => ({ name: row.province, value: row.revenue, meta: `${countFormat(row.orders)} orders` }))} format={compactMoney} />
        </Panel>

      </Row>

      <Row view="sales" section="team">
        <Panel span={6} title="Sales vs target" subtitle="Top-earning salespeople">
          {data.sellerPerformance.length ? (
            <ul className="people-list">
              {data.sellerPerformance.slice(0, 6).map((seller) => {
                const achieved = ratio(seller.revenue, seller.target);
                const hit = seller.target > 0 && achieved >= 100;
                return (
                  <li key={seller.name} title={`${seller.name}: ${money(seller.revenue)} of a ${money(seller.target)} target`}>
                    <span className="avatar" aria-hidden>{initials(seller.name)}</span>
                    <div className="people-main">
                      <div className="people-top"><span>{seller.name}</span><b>{compactMoney(seller.revenue)}</b></div>
                      <Meter value={achieved} thin tone={hit ? "good" : "brand"} label={`${seller.name} attainment`} />
                      <div className="people-sub">
                        <span>{seller.target ? `Target ${compactMoney(seller.target)}` : "No target"}</span>
                        {seller.target > 0 && <span className={hit ? "hit" : ""}>{hit && <Check size={12} />}{percent(achieved, 0)}</span>}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <Empty />}
        </Panel>

        <Panel span={6} title="Top customers" subtitle="Ten customers with the highest revenue">
          {data.topCustomers.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Customer</th><th>Segment</th><th className="right">Revenue</th></tr></thead>
                <tbody>
                  {data.topCustomers.map((customer, index) => (
                    <tr key={`${customer.name}-${index}`}>
                      <td><span className="person"><span className="avatar avatar-sm" aria-hidden>{initials(customer.name)}</span><span><strong>{customer.name}</strong><small className="cell-sub">{customer.province}</small></span></span></td>
                      <td><Badge>{labelOf(customer.segment)}</Badge></td>
                      <td className="right num strong">{money(customer.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty message="No customer transactions yet" />}
        </Panel>
      </Row>
    </div>
  );
}
