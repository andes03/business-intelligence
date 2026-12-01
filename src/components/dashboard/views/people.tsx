"use client";

import { Award, CalendarCheck, UserMinus, UsersRound, Wallet } from "lucide-react";
import type { CSSProperties } from "react";
import { ColumnChart } from "../charts";
import { colorsFor, compactMoney, countFormat, decimal, initials, labelOf, money, percent, ratio } from "../format";
import { Empty, Funnel, KpiStrip, LegendKey, Meter, Panel, SegmentedBar, Sparkline, StatRow, Stars } from "../ui";
import { Row } from "./row";
import { type ViewProps } from "./shared";

const LEAVE_PARTS = [
  { key: "approved", label: "Approved", color: "var(--series-1)" },
  { key: "pending", label: "Pending", color: "var(--series-5)" },
  { key: "rejected", label: "Rejected", color: "var(--series-2)" },
] as const;

export function PeopleView({ data, tickFormat }: ViewProps) {
  const k = data.kpis;
  const permanent = data.workforce.employment.find((row) => row.name === "permanent")?.value ?? 0;
  const contract = data.workforce.employment.find((row) => row.name === "contract")?.value ?? 0;
  const earnings = data.payrollComposition.filter((row) => ["base", "allowance", "overtime", "bonus"].includes(row.name));
  const deductions = data.payrollComposition.filter((row) => ["tax", "deduction"].includes(row.name));
  const gross = earnings.reduce((total, row) => total + row.value, 0);

  return (
    <div className="view">
      <KpiStrip items={[
        { icon: <UsersRound size={19} />, label: "Active employees", value: countFormat(k.activeEmployees), foot: <span className="kpi-note"><b>{countFormat(permanent)}</b> permanent · <b>{countFormat(contract)}</b> contract</span> },
        { icon: <CalendarCheck size={19} />, label: "Attendance rate", value: percent(k.attendanceRate), foot: <Meter value={k.attendanceRate} tone={k.attendanceRate >= 90 ? "brand" : "warning"} label="Attendance rate" /> },
        { icon: <UserMinus size={19} />, label: "Turnover rate", value: percent(k.turnoverRate), foot: <span className="kpi-note">employees leaving · lower is better</span> },
        { icon: <Award size={19} />, label: "Average performance score", value: `${decimal(k.avgReviewScore)} / 5`, foot: <Stars value={k.avgReviewScore} /> },
        { icon: <Wallet size={19} />, label: "Net payroll cost", value: compactMoney(k.payrollTotal), title: money(k.payrollTotal), foot: <Sparkline values={data.monthly.map((row) => row.payroll)} color="var(--series-1)" /> },
      ]} />

      <Row view="people" section="workforce">
        <Panel span={7} title="Employees by department" subtitle="Headcount in each department">
          <ColumnChart data={data.employeesByDepartment} xKey="name" height={196}
            series={[{ key: "value", name: "Employees", color: "var(--series-1)" }]} />
        </Panel>

        <Panel span={5} title="Workforce composition" subtitle="Gender, employment type and punctuality">
          <h4 className="sub-head first">Gender</h4>
          <SegmentedBar items={data.workforce.gender} colors={colorsFor("gender", data.workforce.gender)} compact />
          <h4 className="sub-head">Employment type</h4>
          <SegmentedBar items={data.workforce.employment} colors={colorsFor("employment", data.workforce.employment)} compact />
          <div className="stat-list tight">
            <StatRow label="Late arrivals" value={`${countFormat(k.lateCount)}×`} hint={`average ${decimal(k.avgLateMinutes, 0)} min`} />
            <StatRow label="Overtime logged" value={`${decimal(k.overtimeHours)} hrs`} />
          </div>
        </Panel>

      </Row>

      <Row view="people" section="recruitment">
        <Panel span={6} title="Hires vs exits" subtitle="Employee movement per month">
          <ColumnChart data={data.hiringTrend} xKey="key" tickFormat={tickFormat} height={180}
            series={[{ key: "hires", name: "Hires", color: "var(--series-1)" }, { key: "exits", name: "Exits", color: "var(--series-2)" }]} />
        </Panel>

        <Panel span={6} title="Recruitment" subtitle="Candidate stages and the most effective applicant sources">
          <div className="split">
            <Funnel stages={data.recruitmentFunnel} />
            <div>
              <h4 className="sub-head first">Applicant sources</h4>
              {data.recruitmentSources.length ? (
                <ul className="source-list">
                  {data.recruitmentSources.map((source) => (
                    <li key={source.name}>
                      <div><span>{labelOf(source.name)}</span><b>{countFormat(source.applicants)}</b></div>
                      <Meter value={ratio(source.hired, source.applicants)} thin label={`${labelOf(source.name)} conversion`} />
                      <small>{countFormat(source.hired)} hired · {percent(ratio(source.hired, source.applicants), 0)} conversion</small>
                    </li>
                  ))}
                </ul>
              ) : <Empty height={120} />}
            </div>
          </div>
        </Panel>

      </Row>

      <Row view="people" section="payroll">
        <Panel span={4} title="Payroll breakdown" subtitle="Total payroll for the selected period">
          {gross ? (
            <>
              <SegmentedBar items={earnings} colors={colorsFor("payroll", earnings)} format={compactMoney} total="gross pay" compact />
              <div className="stat-list tight">
                {deductions.map((row) => <StatRow key={row.name} label={labelOf(row.name)} value={`− ${compactMoney(row.value)}`} />)}
                <StatRow label="Net pay disbursed" value={compactMoney(k.payrollTotal)} />
              </div>
            </>
          ) : <Empty />}
        </Panel>

        <Panel span={4} title="Leave requests" subtitle={`${countFormat(k.leaveDays)} leave days approved`}
          footer={<div className="chart-legend flush">{LEAVE_PARTS.map((part) => <LegendKey key={part.key} color={part.color} label={part.label} />)}</div>}>
          {data.leaveTypes.length ? (
            <ul className="stack-list">
              {data.leaveTypes.map((row) => {
                const total = row.approved + row.pending + row.rejected;
                return (
                  <li key={row.name}>
                    <div className="stack-top"><span>{labelOf(row.name)}</span><b>{countFormat(total)} requests</b></div>
                    <div className="stack-bar">
                      {LEAVE_PARTS.map((part, index) => row[part.key] > 0 && (
                        <i key={part.key} style={{ flexGrow: row[part.key], background: part.color, "--diagram-delay": `${index * 70}ms` } as CSSProperties} title={`${part.label}: ${row[part.key]}`} />
                      ))}
                    </div>
                    <small>{countFormat(row.approved)} approved · {countFormat(row.days)} days</small>
                  </li>
                );
              })}
            </ul>
          ) : <Empty />}
        </Panel>

        <Panel span={4} title="Performance reviews" subtitle="Average scores and top performers">
          {data.topPerformers.length ? (
            <>
              <ul className="score-list">
                {data.reviewScores.map((score) => (
                  <li key={score.name}>
                    <span>{labelOf(score.name)}</span>
                    <Meter value={(score.value / 5) * 100} thin label={labelOf(score.name)} />
                    <b>{decimal(score.value)}</b>
                  </li>
                ))}
              </ul>
              <h4 className="sub-head">Top scores</h4>
              <ul className="mini-people">
                {data.topPerformers.map((person) => (
                  <li key={person.name}>
                    <span className="avatar avatar-sm" aria-hidden>{initials(person.name)}</span>
                    <span><strong>{person.name}</strong><small>{person.position}</small></span>
                    <b>{decimal(person.score)}</b>
                  </li>
                ))}
              </ul>
            </>
          ) : <Empty message="No reviews in this range yet" />}
        </Panel>
      </Row>
    </div>
  );
}
