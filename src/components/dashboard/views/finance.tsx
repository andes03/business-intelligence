"use client";

import { HandCoins, Hourglass, PiggyBank, ReceiptText, Wallet } from "lucide-react";
import { ColumnChart, DonutChart, TrendChart } from "../charts";
import { colorsFor, compactMoney, labelOf, money, monthLong, percent, ratio, stateColors, statusTone } from "../format";
import { Badge, Empty, KpiStrip, Panel, RadialGauge, RankedList, SegmentedBar, Sparkline } from "../ui";
import { Row } from "./row";
import { type ViewProps } from "./shared";

export function FinanceView({ data, tickFormat }: ViewProps) {
  const k = data.kpis;
  const budgetUse = ratio(k.expenseTotal, k.budgetTotal);
  const remaining = Math.max(0, k.budgetTotal - k.expenseTotal);

  return (
    <div className="view">
      <KpiStrip items={[
        { icon: <ReceiptText size={19} />, label: "Total expenses", value: compactMoney(k.expenseTotal), title: money(k.expenseTotal), foot: <Sparkline values={data.monthly.map((row) => row.expenses)} color="var(--series-2)" /> },
        { icon: <PiggyBank size={19} />, label: "Period budget", value: compactMoney(k.budgetTotal), title: money(k.budgetTotal), foot: <span className="kpi-note"><b>{compactMoney(remaining)}</b> remaining</span> },
        { icon: <HandCoins size={19} />, label: "Payments received", value: compactMoney(k.paidAmount), title: money(k.paidAmount), foot: <span className="kpi-note"><b>{percent(ratio(k.paidAmount, k.revenue))}</b> of revenue</span> },
        { icon: <Hourglass size={19} />, label: "Open receivables", value: compactMoney(k.outstandingAmount), title: money(k.outstandingAmount), foot: <span className="kpi-note">unpaid orders</span> },
        { icon: <Wallet size={19} />, label: "Net payroll cost", value: compactMoney(k.payrollTotal), title: money(k.payrollTotal), foot: <span className="kpi-note"><b>{percent(ratio(k.payrollTotal, k.revenue))}</b> of revenue</span> },
      ]} />

      <Row view="finance" section="cash-flow">
        <Panel span={8} title="Revenue vs expenses" subtitle="Monthly cash flow">
          <TrendChart data={data.monthly} mode="expense" tickFormat={tickFormat} labelFormat={monthLong} />
        </Panel>

        <Panel span={4} title="Budget utilization" subtitle="Spending against the period budget">
          <RadialGauge value={budgetUse} tone="gold" label="of budget used" sublabel={`${compactMoney(k.expenseTotal)} of ${compactMoney(k.budgetTotal)}`} />
          <h4 className="sub-head">Expense status</h4>
          <SegmentedBar items={data.expenseStatuses} colors={stateColors(data.expenseStatuses.map((row) => row.name), { approved: "var(--series-3)" })} format={compactMoney} compact />
        </Panel>

      </Row>

      <Row view="finance" section="budget">
        <Panel span={7} title="Budget vs actual" subtitle="Each department's spending against its budget">
          <ColumnChart data={data.budgetVsExpense} xKey="name" format={money} height={196}
            series={[{ key: "budget", name: "Budget", color: "var(--series-neutral)" }, { key: "actual", name: "Actual", color: "var(--series-1)" }]} />
        </Panel>

        <Panel span={5} title="Expenses by account" subtitle="Largest cost items">
          <RankedList items={data.expenseAccounts} format={compactMoney} color="var(--series-2)" limit={6} />
        </Panel>

      </Row>

      <Row view="finance" section="collections">
        <Panel span={5} title="Customer payments" subtitle="Payment methods for paid transactions">
          <DonutChart data={data.paymentMethods} colors={colorsFor("payment-method", data.paymentMethods)} centerLabel="received" />
          <ul className="status-rows">
            {data.paymentStatuses.map((row) => (
              <li key={row.name}><Badge tone={statusTone(row.name)}>{labelOf(row.name)}</Badge><b>{compactMoney(row.value)}</b></li>
            ))}
          </ul>
        </Panel>

        <Panel span={7} title="Open receivables" subtitle="Ten orders with the largest balance due">
          {data.receivables.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Order</th><th>Customer</th><th className="right">Balance due</th><th>Status</th></tr></thead>
                <tbody>
                  {data.receivables.map((item, index) => (
                    <tr key={`${item.order}-${index}`}>
                      <td><span className="mono">{item.order}</span></td>
                      <td><strong>{item.customer}</strong></td>
                      <td className="right num strong">{money(item.due)}</td>
                      <td><Badge tone={statusTone(item.status)}>{labelOf(item.status)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty message="No unpaid receivables" />}
        </Panel>
      </Row>
    </div>
  );
}
