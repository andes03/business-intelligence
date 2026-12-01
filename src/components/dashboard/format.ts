/* Formatting helpers, label translations and colour slots shared by the dashboard. */

export const SERIES = Array.from({ length: 8 }, (_, index) => `var(--series-${index + 1})`);
export const OTHER_COLOR = "var(--series-other)";

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const count = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export const money = (value: number) => `Rp ${count.format(value || 0)}`;
export const compactNumber = (value: number) => compact.format(value || 0);
export const compactMoney = (value: number) => `Rp ${compact.format(value || 0)}`;
export const countFormat = (value: number) => count.format(value || 0);
export const percent = (value: number, digits = 1) => `${(Number.isFinite(value) ? value : 0).toFixed(digits)}%`;
export const ratio = (part: number, whole: number) => (whole ? (part / whole) * 100 : 0);
export const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(value, max));

const LABELS: Record<string, string> = {
  __other__: "Other",
  other: "Other",
  // order channel & customer segment / industry
  direct: "Direct sales",
  online: "Online",
  retail: "Retail",
  business: "Business",
  enterprise: "Enterprise",
  manufacturing: "Manufacturing",
  services: "Services",
  technology: "Technology",
  healthcare: "Healthcare",
  education: "Education",
  hospitality: "Hospitality",
  // payments
  card: "Card",
  cash: "Cash",
  "e-wallet": "E-wallet",
  transfer: "Bank transfer",
  qris: "QRIS",
  // workforce
  male: "Male",
  female: "Female",
  permanent: "Permanent",
  contract: "Contract",
  annual: "Annual leave",
  sick: "Sick leave",
  personal: "Personal leave",
  maternity: "Maternity leave",
  base: "Base salary",
  allowance: "Allowances",
  overtime: "Overtime",
  bonus: "Bonus",
  tax: "Income tax",
  deduction: "Deductions",
  productivity: "Productivity",
  quality: "Work quality",
  teamwork: "Teamwork",
  "job portal": "Job portal",
  "career fair": "Career fair",
  referral: "Referral",
  // operations
  ordered: "Ordered",
  received: "Received",
  approved: "Approved",
  rejected: "Rejected",
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
  delivery: "Delivery",
  billing: "Billing",
  account: "Account",
  product: "Product",
  // order / payment status
  pending: "Pending",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
  refunded: "Refunded",
  returned: "Returned",
  paid: "Paid",
  unpaid: "Unpaid",
  // ticket priority
  urgent: "Urgent",
  high: "High",
  medium: "Medium",
  low: "Low",
  // recruitment stages
  applied: "Applied",
  screening: "Screening",
  interview: "Interview",
  offered: "Offered",
  hired: "Hired",
};

export const labelOf = (value: string) => {
  const key = value.trim().toLowerCase();
  if (LABELS[key]) return LABELS[key];
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "—";
};

export type Tone = "good" | "warning" | "serious" | "critical" | "info" | "neutral";

export const statusTone = (value: string): Tone => {
  const key = value.toLowerCase();
  if (["delivered", "completed", "paid", "resolved", "closed", "low", "approved", "received"].includes(key)) return "good";
  if (["pending", "medium", "unpaid"].includes(key)) return "warning";
  if (["processing", "shipped", "open", "ordered", "in_progress"].includes(key)) return "info";
  if (["high", "refunded", "returned"].includes(key)) return "serious";
  if (["cancelled", "urgent", "rejected"].includes(key)) return "critical";
  return "neutral";
};

const TONE_COLOR: Record<Tone, string> = {
  good: "var(--status-good)",
  warning: "var(--status-warning)",
  serious: "var(--status-serious)",
  critical: "var(--status-critical)",
  info: "var(--series-3)",
  neutral: "var(--series-other)",
};

/** Colours for a set of states (order, payment, PO …), derived from their tone; `overrides` wins. */
export function stateColors(names: string[], overrides: Record<string, string> = {}) {
  return Object.fromEntries(names.map((name) => [name, overrides[name] ?? TONE_COLOR[statusTone(name)]]));
}

export const PRIORITY_COLOR: Record<string, string> = {
  urgent: "var(--status-critical)",
  high: "var(--status-serious)",
  medium: "var(--status-warning)",
  low: "var(--status-good)",
};

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2025-03" → "Mar" or "Mar '25" when the range covers more than one year. */
export const monthTick = (key: string, withYear: boolean) => {
  const [year, month] = key.split("-");
  const name = MONTHS[Number(month) - 1] ?? key;
  return withYear ? `${name} '${year.slice(2)}` : name;
};

export const monthLong = (key: string) => {
  const [year, month] = key.split("-");
  return `${MONTHS[Number(month) - 1] ?? month} ${year}`;
};

export const formatDate = (iso: string) => {
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso;
  return `${MONTHS[Number(month) - 1]} ${Number(day)}, ${year}`;
};

/*
 * Colour follows the entity, never its rank: once a name has a slot it keeps it
 * while it stays on screen, so changing a filter never repaints the survivors.
 */
const colorRegistry = new Map<string, Map<string, number>>();

export function assignColors(chartKey: string, names: string[]) {
  const registry = colorRegistry.get(chartKey) ?? new Map<string, number>();
  colorRegistry.set(chartKey, registry);
  const used = new Set<number>();
  const result: Record<string, string> = {};
  for (const name of names) {
    const slot = registry.get(name);
    if (slot !== undefined && !used.has(slot)) {
      used.add(slot);
      result[name] = SERIES[slot];
    }
  }
  for (const name of names) {
    if (result[name]) continue;
    const slot = SERIES.findIndex((_, index) => !used.has(index));
    if (slot === -1) {
      result[name] = OTHER_COLOR;
      continue;
    }
    used.add(slot);
    registry.set(name, slot);
    result[name] = SERIES[slot];
  }
  return result;
}

/** Keeps the largest `limit` rows and folds the rest into one "Other" row (key `__other__`). */
export function foldOther<T extends { name: string; value: number }>(rows: T[], limit: number) {
  if (rows.length <= limit) return rows.map((row) => ({ name: row.name, value: row.value }));
  const head = rows.slice(0, limit - 1).map((row) => ({ name: row.name, value: row.value }));
  const rest = rows.slice(limit - 1).reduce((total, row) => total + row.value, 0);
  return [...head, { name: "__other__", value: rest }];
}

/** Colour map for a chart: stable per entity, with the folded remainder always neutral. */
export function colorsFor(chartKey: string, rows: { name: string }[]) {
  const colors = assignColors(chartKey, rows.filter((row) => row.name !== "__other__").map((row) => row.name));
  colors.__other__ = OTHER_COLOR;
  return colors;
}

export const hoursLabel = (hours: number) => (hours >= 48 ? `${(hours / 24).toFixed(1)} days` : `${Math.round(hours)} hrs`);
export const decimal = (value: number, digits = 1) => (Number.isFinite(value) ? value : 0).toFixed(digits);
