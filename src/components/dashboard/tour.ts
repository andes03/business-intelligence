import type { DriveStep } from "driver.js";
import { panduan } from "../../../maskot/panduan";

/* Guided tour (driver.js) over every card, chart and table on the one-page dashboard.
   Section headings are skipped on purpose; the mascot flies beside each explanation box. */

type Text = { title?: string; body: string };

/** Explanations keyed by "<view>|<card title>". The card's own title is shown unless overridden. */
const TEXT: Record<string, Text> = {
  // ---------------------------------------------------------------- Overview
  "overview|hero": { title: "Total revenue", body: "The big number is revenue for the whole period, with its change against last month. The chart compares each month's revenue with the target or with expenses — switch with the <b>vs target / vs expenses</b> buttons." },
  "overview|Target & budget": { body: "The gauge shows how much of the revenue target has been reached. Below it: how much of the budget is used, how many months hit their target, and the gap between revenue and expenses." },
  "overview|Gross profit": { body: "Item sales minus their cost of goods. The margin shows how much of each sale becomes profit." },
  "overview|Value per order": { body: "The average value of one order: total revenue divided by the number of orders this period." },
  "overview|Active customers": { body: "Customers who bought something this period, and how many provinces they come from." },
  "overview|Satisfaction": { body: "The average customer satisfaction score from rated support tickets, on a 1–5 scale." },
  "overview|Regional reach": { body: "A map of Indonesia: the darker a province, the higher its value. Pick the metric at the top right (revenue, orders or customers). Numbered markers are branch locations — hover for details." },
  "overview|Branch performance": { body: "Each branch's revenue and target attainment. The numbers match the map markers; hover a row to highlight its province." },
  "overview|Uncollected receivables": { body: "Customer invoices that are still unpaid. Click the card to jump straight to the collections list." },
  "overview|High-priority tickets": { body: "Urgent support tickets that are still open. Click to open the follow-up list." },
  "overview|Items below reorder level": { body: "Products whose stock has dropped below the reorder level and should be ordered soon." },
  "overview|POs awaiting receipt": { body: "Purchase orders that have been placed but not yet received, with their average lead time." },

  // ---------------------------------------------------------------- Sales
  "sales|Average order value": { body: "The average value of a single sale this period." },
  "sales|Cancellation rate": { body: "The share of orders that were cancelled. Lower is better." },
  "sales|Average delivery time": { body: "The average number of days from an order being placed to it arriving." },
  "sales|Discounts given": { body: "Total price reductions given to customers this period." },
  "sales|Best-selling products": { body: "The eight products with the highest sales value. Compare the bar lengths to spot the bestsellers." },
  "sales|Sales by category": { body: "Item sales by product category, showing which categories bring in the most revenue." },
  "sales|Sales channels": { body: "Transaction value split by sales channel, such as online, retail or direct sales." },
  "sales|Customer segments": { body: "Revenue by customer segment and industry, showing which kinds of customers contribute most." },
  "sales|Order status": { body: "How many orders sit in each status — from processing and shipped to completed, cancelled or returned." },
  "sales|Branch performance": { body: "A table of revenue, customers and target attainment for every branch." },
  "sales|Revenue by province": { body: "The provinces with the highest revenue, based on customer location." },
  "sales|Sales vs target": { body: "The top-earning salespeople, each compared with their own target." },
  "sales|Top customers": { body: "The ten customers who spent the most this period." },

  // ---------------------------------------------------------------- People
  "people|Active employees": { body: "Employees currently working, split into permanent and contract staff." },
  "people|Attendance rate": { body: "The share of working days on which employees were present, across all attendance records." },
  "people|Turnover rate": { body: "The share of employees who left. Lower means a more stable team." },
  "people|Average performance score": { body: "The average performance review score, on a 1–5 scale." },
  "people|Net payroll cost": { body: "Total net salaries paid this period, with the monthly trend." },
  "people|Employees by department": { body: "Headcount in each department." },
  "people|Workforce composition": { body: "The workforce by gender and employment type, plus late arrivals and overtime." },
  "people|Hires vs exits": { body: "New hires and departures each month, to track how the workforce is changing." },
  "people|Recruitment": { body: "Candidates at each stage from application to hire, and which applicant sources work best." },
  "people|Payroll breakdown": { body: "How total payroll splits into base salary, allowances, overtime and bonuses, minus tax and deductions." },
  "people|Leave requests": { body: "Leave requests by type and status — approved, pending or rejected." },
  "people|Performance reviews": { body: "Average review scores per aspect and the employees with the highest scores." },

  // ---------------------------------------------------------------- Finance
  "finance|Total expenses": { body: "All recorded costs this period, with the monthly trend." },
  "finance|Period budget": { body: "The total budget allocated to all departments for this period." },
  "finance|Payments received": { body: "Customer payments that have already come in." },
  "finance|Open receivables": { body: "Customer invoices still unpaid. Keeping this low keeps cash flow healthy." },
  "finance|Net payroll cost": { body: "Total net employee pay this period — one of the largest cost items." },
  "finance|Revenue vs expenses": { body: "Monthly cash flow: the revenue line against the expense line. The gap between them shows the surplus or deficit." },
  "finance|Budget utilization": { body: "How much of this period's budget has already been spent." },
  "finance|Budget vs actual": { body: "Each department's spending against its budget, to spot departments going over." },
  "finance|Expenses by account": { body: "Costs by expense account, largest first." },
  "finance|Customer payments": { body: "Payment methods customers used for paid transactions, such as bank transfer, card or QRIS." },
  "finance|Open receivables#panel": { title: "Receivables list", body: "The ten orders with the largest balance due — the first ones to collect." },

  // ---------------------------------------------------------------- Operations
  "operations|Total stock": { body: "All units held across every warehouse." },
  "operations|Warehouse utilization": { body: "How much of total warehouse capacity is filled." },
  "operations|Procurement spend": { body: "Total value of purchase orders placed with suppliers this period." },
  "operations|Supplier on-time rate": { body: "The share of purchase orders received on the date the supplier promised." },
  "operations|Ticket resolution time": { body: "The average time it takes to resolve one support ticket." },
  "operations|Warehouse capacity": { body: "Units stored against capacity in each warehouse, to spot warehouses that are nearly full." },
  "operations|Purchase orders": { body: "Procurement status: how many POs are draft, ordered, received or cancelled." },
  "operations|Top suppliers": { body: "The six suppliers with the largest purchase value, with their PO counts." },
  "operations|Delivery reliability": { body: "The share of POs each supplier delivered on time." },
  "operations|Tickets by category": { body: "The topics customers contact support about most often." },
  "operations|Tickets by priority": { body: "Ticket volume by urgency, from low to urgent." },
  "operations|Customer satisfaction": { body: "How customers rated their resolved tickets." },
  "operations|Products to restock": { body: "Products below their reorder level — create a purchase order soon." },
  "operations|High-priority tickets": { body: "Urgent and high-priority tickets that are still unresolved and need follow-up." },
};

/** Cards the tour visits, in page order. */
const CARD_SELECTOR = ".page-section .hero, .page-section .kpi-card, .page-section .panel, .page-section .attention-item";

const titleOf = (el: Element) => {
  if (el.matches(".hero")) return "hero";
  // Panel heading, KPI label, or the label line of an attention card (in that order).
  for (const selector of [".panel-head h3", ".kpi-label", ":scope > div > span"]) {
    const label = el.querySelector(selector)?.textContent?.trim();
    if (label) return label;
  }
  return "";
};

/** The explanation step for one card. */
function stepFor(el: Element): DriveStep {
  const view = el.closest<HTMLElement>(".page-section")?.id.replace(/^view-/, "") ?? "";
  const title = titleOf(el);
  const isPanel = el.matches(".panel");
  const text = (isPanel && TEXT[`${view}|${title}#panel`]) || TEXT[`${view}|${title}`];
  const subtitle = el.querySelector(".panel-head p")?.textContent?.trim();
  return {
    element: el,
    popover: {
      title: text?.title ?? title,
      description: text?.body ?? subtitle ?? "This card summarizes data for the selected period.",
    },
  };
}

const cardSteps = (): DriveStep[] => [...document.querySelectorAll(CARD_SELECTOR)].map(stepFor);

/** Look shared by the full tour and the single-card "?" explanations. */
const LOOK = {
  popoverClass: "andes-tour",
  overlayColor: "#050606",
  overlayOpacity: 0.62,
  stagePadding: 6,
  stageRadius: 14,
  popoverOffset: 12,
  smoothScroll: true,
  allowClose: true,
  disableActiveInteraction: true,
  closeBtnLabel: "Close explanation",
  // The mascot reads which element is being explained and flies beside the box.
  onHighlighted: (element?: Element) => panduan.langkah(element),
  onDestroyed: () => panduan.selesai(),
} as const;

/** "?" on a card: the mascot flies over and explains just that card. */
export async function explainElement(trigger: Element) {
  const card = trigger.closest(".attention-cell")?.querySelector(".attention-item") ?? trigger.closest(".hero, .kpi-card, .panel");
  if (!card) return;
  const { driver } = await import("driver.js");
  const step = stepFor(card);
  driver({
    ...LOOK,
    steps: [{ ...step, popover: { ...step.popover, showButtons: ["close", "next"], doneBtnText: "Got it" } }],
    showProgress: false,
  }).drive();
}

/** Start the guided tour. Safe to call again; a running tour is replaced. */
export async function startTour() {
  const { driver } = await import("driver.js");
  const steps: DriveStep[] = [
    {
      element: '[data-tour="chat-ai"]',
      popover: {
        title: "Hi, I'm the AndesCorp Assistant!",
        description: "I'll walk you through this dashboard, one card at a time. Use the <b>Next</b> button or the arrow keys, and press Esc at any time to stop.",
      },
    },
    {
      element: ".sidebar .sidebar-scroll",
      popover: { title: "Navigation menu", description: "The whole dashboard lives on one page. Click a menu item to jump to that section — the menu also follows the section you're reading." },
    },
    ...cardSteps(),
    {
      element: ".topbar-actions",
      popover: { title: "Tour & appearance", description: "The <b>compass</b> icon starts this tour, and the button next to it switches between dark and light mode." },
    },
    {
      element: '[data-tour="chat-ai"]',
      popover: { title: "All done!", description: "That's the whole dashboard. Click me any time to watch me fly, press the <b>?</b> in a card's corner to explain just that card, or the <b>compass</b> icon in the header to replay this tour." },
    },
  ];

  const tour = driver({
    steps: steps.filter((step) => typeof step.element !== "string" || document.querySelector(step.element)),
    showProgress: true,
    progressText: "{{current}} / {{total}}",
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Done",
    ...LOOK,
    closeBtnLabel: "Close tour",
  });
  tour.drive();
}
