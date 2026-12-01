/*
 * Pure dashboard aggregation. The route handler loads every table in a single
 * round trip (see DASHBOARD_QUERY) and hands the rows to buildDashboard(), which
 * applies the filters and computes every figure the UI shows.
 */
import type { DashboardData, ValuePoint } from "./dashboard-types";

export type Row = Record<string, unknown>;
export type DashboardParams = { from: string; to: string; branchId: number | null; departmentId: number | null };

export const DASHBOARD_TABLES = {
  branches: "SELECT id, code, name, city, province FROM branches",
  departments: "SELECT id, code, name FROM departments",
  positions: "SELECT id, title, level, department_id FROM positions",
  employees: "SELECT id, full_name, gender, branch_id, department_id, position_id, employment_type, hire_date, termination_date, status FROM employees",
  attendance: "SELECT employee_id, work_date, status, late_minutes, overtime_minutes FROM attendance",
  leaveRequests: "SELECT employee_id, leave_type, start_date, total_days, status FROM leave_requests",
  payroll: "SELECT employee_id, period_year, period_month, base_salary, allowance, overtime_pay, bonus, deduction, tax, net_salary FROM payroll",
  reviews: "SELECT employee_id, period, productivity_score, quality_score, teamwork_score, overall_score FROM performance_reviews",
  recruitments: "SELECT id, position_id, source, stage, applied_date FROM recruitments",
  customers: "SELECT id, name, segment, industry, city, province, status FROM customers",
  categories: "SELECT id, name FROM product_categories",
  suppliers: "SELECT id, name, city, province, rating FROM suppliers",
  products: "SELECT id, sku, name, category_id, supplier_id, cost, price FROM products",
  orders: "SELECT id, order_number, customer_id, sales_employee_id, branch_id, order_date, delivered_date, status, channel, discount, shipping_cost, tax, total_amount FROM orders",
  orderItems: "SELECT order_id, product_id, qty, unit_price, discount, subtotal FROM order_items",
  payments: "SELECT order_id, amount, method, status FROM payments",
  targets: "SELECT employee_id, year, month, target_amount FROM sales_targets",
  warehouses: "SELECT id, name, branch_id, city, capacity FROM warehouses",
  inventory: "SELECT product_id, warehouse_id, qty_on_hand, reorder_level FROM inventory",
  purchaseOrders: "SELECT id, supplier_id, warehouse_id, created_by, order_date, expected_date, received_date, status, total_amount FROM purchase_orders",
  accounts: "SELECT id, code, name FROM chart_of_accounts",
  expenses: "SELECT expense_date, account_id, department_id, branch_id, amount, status FROM expenses",
  budgets: "SELECT department_id, account_id, year, month, budget_amount FROM budgets",
  tickets: "SELECT ticket_number, customer_id, assigned_to, category, priority, status, created_at, resolved_at, satisfaction_score FROM support_tickets",
} as const;

export type DashboardTables = Record<keyof typeof DASHBOARD_TABLES, Row[]>;

/** One statement, one network round trip: every table comes back as a JSON array column. */
export const DASHBOARD_QUERY = `SELECT ${Object.entries(DASHBOARD_TABLES)
  .map(([key, query]) => `(SELECT coalesce(json_agg(t), '[]'::json) FROM (${query}) t) AS "${key}"`)
  .join(",\n  ")}`;

export function parseParams(search: URLSearchParams, today: string): DashboardParams | { error: string } {
  const from = search.get("from") ?? "2024-01-01";
  const to = search.get("to") ?? today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) {
    return { error: "Invalid date range." };
  }
  return {
    from,
    to,
    branchId: Number(search.get("branch") ?? 0) || null,
    departmentId: Number(search.get("department") ?? 0) || null,
  };
}

/* ------------------------------------------------------------------ helpers */

const numberOf = (value: unknown) => Number(value ?? 0) || 0;
/* The database was seeded with Indonesian names for categories, products, accounts,
   branches and warehouses; the dashboard shows them in English. People, companies,
   provinces and cities are proper nouns and pass through unchanged. */
const ENGLISH: Record<string, string> = {
  // product categories
  Komputer: "Computers", Aksesori: "Accessories", Perabot: "Furniture", Periferal: "Peripherals", Jaringan: "Networking",
  Penyimpanan: "Storage", Kantor: "Office supplies", Kabel: "Cables", Komponen: "Components", Lainnya: "Other",
  // products
  "Laptop Bisnis 14\"": "Business Laptop 14\"", "PC Desktop Kantor": "Office Desktop PC", "Workstation Desain": "Design Workstation",
  "Tas Laptop": "Laptop Bag", "Stand Monitor": "Monitor Stand", "Kursi Ergonomis": "Ergonomic Chair", "Meja Kerja Adjustable": "Adjustable Desk",
  "Lemari Arsip": "Filing Cabinet", "Scanner Dokumen": "Document Scanner", "Headset Konferensi": "Conference Headset", "Proyektor": "Projector",
  "Hard Disk Eksternal 2TB": "External Hard Drive 2TB", "Kertas HVS A4": "A4 Copy Paper", "Toner Printer": "Printer Toner",
  "Alat Tulis Kantor": "Office Stationery", "Kabel HDMI 2m": "HDMI Cable 2m", "Kabel LAN Cat6": "Cat6 LAN Cable", "Kabel USB-C": "USB-C Cable",
  "Kartu Grafis": "Graphics Card",
  // chart of accounts
  Kas: "Cash", "Piutang Usaha": "Accounts Receivable", "Persediaan Barang": "Inventory", "Aset Tetap": "Fixed Assets",
  "Utang Usaha": "Accounts Payable", "Utang Pajak": "Taxes Payable", "Utang Gaji": "Salaries Payable", "Pinjaman Bank": "Bank Loan",
  "Modal Disetor": "Paid-in Capital", "Laba Ditahan": "Retained Earnings", Prive: "Owner Drawings", "Penjualan Produk": "Product Sales",
  "Pendapatan Jasa": "Service Revenue", "Pendapatan Lain-lain": "Other Income", "Diskon Penjualan": "Sales Discounts", "Sewa Kantor": "Office Rent",
  "Listrik & Air": "Electricity & Water", "Internet & Telekomunikasi": "Internet & Telecom", "Perlengkapan Kantor": "Office Supplies",
  "Pemeliharaan Gedung": "Building Maintenance", "Pemasaran & Iklan": "Marketing & Advertising", "Perjalanan Dinas": "Business Travel",
  "Transportasi & Logistik": "Transport & Logistics", "Pelatihan Karyawan": "Employee Training", Rekrutmen: "Recruitment",
  "Lisensi Software": "Software Licenses", "Perangkat IT": "IT Equipment", "Jasa Profesional": "Professional Services", Asuransi: "Insurance",
};
const toEnglish = (text: string) =>
  ENGLISH[text] ?? text.replace(/^Cabang (.+)$/, "$1 Branch").replace(/^Gudang (.+)$/, "$1 Warehouse");
const textOf = (value: unknown) => toEnglish(String(value ?? ""));
const lower = (value: unknown) => textOf(value).trim().toLowerCase();
const dateOf = (value: unknown) => (value instanceof Date ? value.toISOString().slice(0, 10) : textOf(value).slice(0, 10));
const timeOf = (value: unknown) => (value instanceof Date ? value.getTime() : Date.parse(textOf(value).replace(" ", "T")));
const dayDiff = (start: unknown, end: unknown) => (Date.parse(dateOf(end)) - Date.parse(dateOf(start))) / 86_400_000;
const sum = <T>(rows: T[], getValue: (row: T) => number) => rows.reduce((total, row) => total + getValue(row), 0);
const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);
const monthKey = (value: unknown) => dateOf(value).slice(0, 7);
const periodKey = (year: unknown, month: unknown) => `${numberOf(year)}-${String(numberOf(month)).padStart(2, "0")}`;
const inRange = (value: unknown, from: string, to: string) => {
  const date = dateOf(value);
  return date >= from && date <= to;
};
const monthInRange = (year: unknown, month: unknown, from: string, to: string) => {
  const key = periodKey(year, month);
  const end = new Date(`${key}-01T00:00:00.000Z`);
  end.setUTCMonth(end.getUTCMonth() + 1);
  end.setUTCDate(0);
  return key <= to.slice(0, 7) && end.toISOString().slice(0, 10) >= from;
};
const monthLabel = (key: string) => {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
};
const makeMonthRange = (from: string, to: string) => {
  const months: string[] = [];
  const cursor = new Date(`${from.slice(0, 7)}-01T00:00:00.000Z`);
  const last = new Date(`${to.slice(0, 7)}-01T00:00:00.000Z`);
  while (cursor <= last) {
    months.push(cursor.toISOString().slice(0, 7));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return months;
};

/** Small Map-based accumulator: add(key, amount) then read sorted ValuePoints. */
class Tally<K = string> {
  readonly map = new Map<K, number>();
  add(key: K, amount = 1) {
    this.map.set(key, (this.map.get(key) ?? 0) + amount);
    return this;
  }
  get(key: K) {
    return this.map.get(key) ?? 0;
  }
  points(label: (key: K) => string = (key) => String(key)): ValuePoint[] {
    return [...this.map.entries()].map(([key, value]) => ({ name: label(key), value })).sort((a, b) => b.value - a.value);
  }
}

const byId = (rows: Row[]) => new Map(rows.map((row) => [numberOf(row.id), row]));

/* --------------------------------------------------------------- aggregation */

export function buildDashboard(tables: DashboardTables, { from, to, branchId, departmentId }: DashboardParams): DashboardData {
  const {
    branches, departments, positions, employees, attendance, leaveRequests, payroll, reviews, recruitments,
    customers, categories, suppliers, products, orders, orderItems, payments, targets, warehouses, inventory,
    purchaseOrders, accounts, expenses, budgets, tickets,
  } = tables;

  const employeeById = byId(employees);
  const customerById = byId(customers);
  const categoryById = byId(categories);
  const productById = byId(products);
  const supplierById = byId(suppliers);
  const warehouseById = byId(warehouses);
  const accountById = byId(accounts);
  const departmentById = byId(departments);
  const positionById = byId(positions);

  const employeeMatches = (employeeId: unknown) => {
    const employee = employeeById.get(numberOf(employeeId));
    return Boolean(employee)
      && (!branchId || numberOf(employee?.branch_id) === branchId)
      && (!departmentId || numberOf(employee?.department_id) === departmentId);
  };
  const branchMatches = (id: unknown) => !branchId || numberOf(id) === branchId;
  const warehouseMatches = (warehouseId: unknown) => branchMatches(warehouseById.get(numberOf(warehouseId))?.branch_id);
  const orderInScope = (order: Row) => branchMatches(order.branch_id) && employeeMatches(order.sales_employee_id);

  const monthKeys = makeMonthRange(from, to);
  const filteredOrders = orders.filter((order) => inRange(order.order_date, from, to) && orderInScope(order));
  const filteredOrderIds = new Set(filteredOrders.map((row) => numberOf(row.id)));
  const filteredItems = orderItems.filter((row) => filteredOrderIds.has(numberOf(row.order_id)));
  const filteredExpenses = expenses.filter((row) => inRange(row.expense_date, from, to)
    && branchMatches(row.branch_id)
    && (!departmentId || numberOf(row.department_id) === departmentId));
  const filteredTargets = targets.filter((row) => monthInRange(row.year, row.month, from, to) && employeeMatches(row.employee_id));
  const filteredEmployees = employees.filter((row) => employeeMatches(row.id));
  const filteredAttendance = attendance.filter((row) => inRange(row.work_date, from, to) && employeeMatches(row.employee_id));
  const filteredTickets = tickets.filter((row) => inRange(row.created_at, from, to) && employeeMatches(row.assigned_to));
  const filteredPurchaseOrders = purchaseOrders.filter((row) => inRange(row.order_date, from, to)
    && employeeMatches(row.created_by) && warehouseMatches(row.warehouse_id));
  const filteredPayroll = payroll.filter((row) => monthInRange(row.period_year, row.period_month, from, to) && employeeMatches(row.employee_id));
  const filteredLeave = leaveRequests.filter((row) => inRange(row.start_date, from, to) && employeeMatches(row.employee_id));
  const filteredReviews = reviews.filter((row) => {
    const period = textOf(row.period).slice(0, 7);
    return period >= from.slice(0, 7) && period <= to.slice(0, 7) && employeeMatches(row.employee_id);
  });
  const filteredRecruitments = recruitments.filter((row) => inRange(row.applied_date, from, to)
    && (!departmentId || numberOf(positionById.get(numberOf(row.position_id))?.department_id) === departmentId));
  const filteredInventory = inventory.filter((row) => warehouseMatches(row.warehouse_id));
  const scopedWarehouses = warehouses.filter((row) => branchMatches(row.branch_id));

  /* ---------------------------------------------------------------- sales */
  const revenue = sum(filteredOrders, (row) => numberOf(row.total_amount));
  // Month-over-month change of the latest *complete* month: when `to` falls mid-month, the
  // partial month would always look like a collapse, so compare the two months before it.
  const shiftMonth = (key: string, delta: number) => {
    const date = new Date(`${key}-01T00:00:00.000Z`);
    date.setUTCMonth(date.getUTCMonth() + delta);
    return date.toISOString().slice(0, 7);
  };
  const toMonthEnd = new Date(`${shiftMonth(to.slice(0, 7), 1)}-01T00:00:00.000Z`);
  toMonthEnd.setUTCDate(0);
  const compareMonthKey = dateOf(toMonthEnd) === to ? to.slice(0, 7) : shiftMonth(to.slice(0, 7), -1);
  const revenueIn = (key: string) => sum(orders.filter((row) => monthKey(row.order_date) === key && orderInScope(row)), (row) => numberOf(row.total_amount));
  const revenueThisMonth = revenueIn(compareMonthKey);
  const previousRevenue = revenueIn(shiftMonth(compareMonthKey, -1));
  const revenueChange = previousRevenue === 0 ? (revenueThisMonth > 0 ? 100 : 0) : ((revenueThisMonth - previousRevenue) / previousRevenue) * 100;
  const grossProfit = sum(filteredItems, (row) => {
    const product = productById.get(numberOf(row.product_id));
    return (numberOf(row.unit_price) - numberOf(product?.cost)) * numberOf(row.qty) - numberOf(row.discount);
  });
  const targetTotal = sum(filteredTargets, (row) => numberOf(row.target_amount));
  const activeCustomers = new Set(filteredOrders
    .filter((order) => lower(customerById.get(numberOf(order.customer_id))?.status) === "active")
    .map((order) => numberOf(order.customer_id))).size;
  const delivered = filteredOrders.filter((row) => lower(row.status) === "delivered" && row.delivered_date);

  const revenueByMonth = new Tally();
  const ordersByMonth = new Tally();
  for (const order of filteredOrders) {
    revenueByMonth.add(monthKey(order.order_date), numberOf(order.total_amount));
    ordersByMonth.add(monthKey(order.order_date));
  }
  const targetByMonth = new Tally();
  for (const target of filteredTargets) targetByMonth.add(periodKey(target.year, target.month), numberOf(target.target_amount));
  const expenseByMonth = new Tally();
  for (const expense of filteredExpenses) expenseByMonth.add(monthKey(expense.expense_date), numberOf(expense.amount));
  const payrollByMonth = new Tally();
  for (const row of filteredPayroll) payrollByMonth.add(periodKey(row.period_year, row.period_month), numberOf(row.net_salary));
  const monthly = monthKeys.map((key) => ({
    month: monthLabel(key),
    key,
    revenue: revenueByMonth.get(key),
    target: targetByMonth.get(key),
    expenses: expenseByMonth.get(key),
    payroll: payrollByMonth.get(key),
    orders: ordersByMonth.get(key),
  }));

  const categoryTotals = new Tally();
  const productTotals = new Tally<number>();
  const productQty = new Tally<number>();
  for (const item of filteredItems) {
    const product = productById.get(numberOf(item.product_id));
    categoryTotals.add(textOf(categoryById.get(numberOf(product?.category_id))?.name) || "Uncategorized", numberOf(item.subtotal));
    productTotals.add(numberOf(item.product_id), numberOf(item.subtotal));
    productQty.add(numberOf(item.product_id), numberOf(item.qty));
  }
  const topProducts = [...productTotals.map.entries()].map(([id, value]) => {
    const product = productById.get(id);
    return { name: textOf(product?.name), sku: textOf(product?.sku), value, qty: productQty.get(id) };
  }).sort((a, b) => b.value - a.value).slice(0, 10);

  const channelTotals = new Tally();
  const statusTotals = new Tally();
  const segmentTotals = new Tally();
  const industryTotals = new Tally();
  const sellerRevenue = new Tally<number>();
  const customerRevenue = new Tally<number>();
  const provinceRevenue = new Tally();
  const provinceOrders = new Tally();
  const provinceCustomers = new Map<string, Set<number>>();
  const branchRevenue = new Tally<number>();
  const branchOrders = new Tally<number>();
  const branchCustomers = new Map<number, Set<number>>();
  for (const order of filteredOrders) {
    const amount = numberOf(order.total_amount);
    const customerId = numberOf(order.customer_id);
    const customer = customerById.get(customerId);
    const province = textOf(customer?.province) || "Tidak diketahui";
    channelTotals.add(lower(order.channel) || "other", amount);
    statusTotals.add(lower(order.status) || "other");
    segmentTotals.add(lower(customer?.segment) || "other", amount);
    industryTotals.add(lower(customer?.industry) || "other", amount);
    sellerRevenue.add(numberOf(order.sales_employee_id), amount);
    customerRevenue.add(customerId, amount);
    provinceRevenue.add(province, amount);
    provinceOrders.add(province);
    provinceCustomers.set(province, (provinceCustomers.get(province) ?? new Set()).add(customerId));
    const branch = numberOf(order.branch_id);
    branchRevenue.add(branch, amount);
    branchOrders.add(branch);
    branchCustomers.set(branch, (branchCustomers.get(branch) ?? new Set()).add(customerId));
  }
  const regions = [...provinceRevenue.map.keys()].map((province) => ({
    province,
    revenue: provinceRevenue.get(province),
    orders: provinceOrders.get(province),
    customers: provinceCustomers.get(province)?.size ?? 0,
  })).sort((a, b) => b.revenue - a.revenue);

  const targetsBySeller = new Tally<number>();
  const targetsByBranch = new Tally<number>();
  for (const target of filteredTargets) {
    targetsBySeller.add(numberOf(target.employee_id), numberOf(target.target_amount));
    targetsByBranch.add(numberOf(employeeById.get(numberOf(target.employee_id))?.branch_id), numberOf(target.target_amount));
  }
  const sellerPerformance = [...new Set([...sellerRevenue.map.keys(), ...targetsBySeller.map.keys()])]
    .map((id) => ({ name: textOf(employeeById.get(id)?.full_name), revenue: sellerRevenue.get(id), target: targetsBySeller.get(id) }))
    .sort((a, b) => b.revenue - a.revenue).slice(0, 8);

  /* ----------------------------------------------------------- payments */
  const paidByOrder = new Tally<number>();
  const paymentMethods = new Tally();
  const paymentStatuses = new Tally();
  for (const payment of payments.filter((row) => filteredOrderIds.has(numberOf(row.order_id)))) {
    const status = lower(payment.status);
    paymentStatuses.add(status || "other", numberOf(payment.amount));
    if (status === "paid") {
      paidByOrder.add(numberOf(payment.order_id), numberOf(payment.amount));
      paymentMethods.add(lower(payment.method) || "other", numberOf(payment.amount));
    }
  }
  const openReceivables = filteredOrders.map((order) => ({
    order: textOf(order.order_number),
    customer: textOf(customerById.get(numberOf(order.customer_id))?.name),
    due: Math.max(0, numberOf(order.total_amount) - paidByOrder.get(numberOf(order.id))),
    status: lower(order.status),
  })).filter((row) => row.due > 0 && row.status !== "cancelled" && row.status !== "returned").sort((a, b) => b.due - a.due);

  /* ------------------------------------------------------------------ HR */
  const activeEmployees = filteredEmployees.filter((row) => lower(row.status) === "active"
    && dateOf(row.hire_date) <= to && (!row.termination_date || dateOf(row.termination_date) > to));
  const exits = filteredEmployees.filter((row) => row.termination_date && inRange(row.termination_date, from, to)).length;
  const presentCount = filteredAttendance.filter((row) => ["present", "late"].includes(lower(row.status))).length;
  const lateRows = filteredAttendance.filter((row) => lower(row.status) === "late" || numberOf(row.late_minutes) > 0);

  const departmentTotals = new Tally<number>();
  const branchEmployees = new Tally<number>();
  const genderTotals = new Tally();
  const employmentTotals = new Tally();
  for (const employee of activeEmployees) {
    departmentTotals.add(numberOf(employee.department_id));
    branchEmployees.add(numberOf(employee.branch_id));
    genderTotals.add(lower(employee.gender) || "other");
    employmentTotals.add(lower(employee.employment_type) || "other");
  }
  const employeesByDepartment = [...departmentTotals.map.entries()].map(([id, value]) => ({
    id, name: textOf(departmentById.get(id)?.name), value,
  })).sort((a, b) => b.value - a.value);

  const hires = new Tally();
  const leaving = new Tally();
  for (const employee of filteredEmployees) {
    if (inRange(employee.hire_date, from, to)) hires.add(monthKey(employee.hire_date));
    if (employee.termination_date && inRange(employee.termination_date, from, to)) leaving.add(monthKey(employee.termination_date));
  }
  const hiringTrend = monthKeys.map((key) => ({ month: monthLabel(key), key, hires: hires.get(key), exits: leaving.get(key) }));

  const funnelStages = ["applied", "screening", "interview", "offered", "hired"];
  const stageCounts = new Tally();
  const sourceApplicants = new Tally();
  const sourceHired = new Tally();
  for (const row of filteredRecruitments) {
    const source = lower(row.source) || "other";
    stageCounts.add(lower(row.stage));
    sourceApplicants.add(source);
    if (lower(row.stage) === "hired") sourceHired.add(source);
  }
  // Every candidate at a later stage has passed the earlier ones, so the funnel is cumulative.
  const recruitmentFunnel = funnelStages.map((stage, index) => ({
    name: stage,
    value: funnelStages.slice(index).reduce((total, later) => total + stageCounts.get(later), 0),
  }));
  const recruitmentSources = [...sourceApplicants.map.keys()].map((name) => ({
    name, applicants: sourceApplicants.get(name), hired: sourceHired.get(name),
  })).sort((a, b) => b.applicants - a.applicants);

  const payrollComposition: ValuePoint[] = [
    { name: "base", value: sum(filteredPayroll, (row) => numberOf(row.base_salary)) },
    { name: "allowance", value: sum(filteredPayroll, (row) => numberOf(row.allowance)) },
    { name: "overtime", value: sum(filteredPayroll, (row) => numberOf(row.overtime_pay)) },
    { name: "bonus", value: sum(filteredPayroll, (row) => numberOf(row.bonus)) },
    { name: "tax", value: sum(filteredPayroll, (row) => numberOf(row.tax)) },
    { name: "deduction", value: sum(filteredPayroll, (row) => numberOf(row.deduction)) },
  ];

  const leaveByType = new Map<string, { name: string; approved: number; pending: number; rejected: number; days: number }>();
  for (const row of filteredLeave) {
    const name = lower(row.leave_type) || "other";
    const entry = leaveByType.get(name) ?? { name, approved: 0, pending: 0, rejected: 0, days: 0 };
    const status = lower(row.status);
    if (status === "approved") { entry.approved += 1; entry.days += numberOf(row.total_days); }
    else if (status === "rejected") entry.rejected += 1;
    else entry.pending += 1;
    leaveByType.set(name, entry);
  }
  const leaveTypes = [...leaveByType.values()].sort((a, b) => (b.approved + b.pending + b.rejected) - (a.approved + a.pending + a.rejected));

  const reviewScores: ValuePoint[] = [
    { name: "productivity", value: average(filteredReviews.map((row) => numberOf(row.productivity_score))) },
    { name: "quality", value: average(filteredReviews.map((row) => numberOf(row.quality_score))) },
    { name: "teamwork", value: average(filteredReviews.map((row) => numberOf(row.teamwork_score))) },
  ];
  const reviewByEmployee = new Map<number, number[]>();
  for (const row of filteredReviews) {
    const id = numberOf(row.employee_id);
    reviewByEmployee.set(id, [...(reviewByEmployee.get(id) ?? []), numberOf(row.overall_score)]);
  }
  const topPerformers = [...reviewByEmployee.entries()].map(([id, scores]) => {
    const employee = employeeById.get(id);
    return {
      name: textOf(employee?.full_name),
      position: textOf(positionById.get(numberOf(employee?.position_id))?.title),
      department: textOf(departmentById.get(numberOf(employee?.department_id))?.name),
      score: average(scores),
    };
  }).sort((a, b) => b.score - a.score).slice(0, 5);

  /* ------------------------------------------------------------ finance */
  const expenseTotal = sum(filteredExpenses, (row) => numberOf(row.amount));
  const relevantBudgets = budgets.filter((row) => monthInRange(row.year, row.month, from, to)
    && (!departmentId || numberOf(row.department_id) === departmentId));
  const budgetTotal = sum(relevantBudgets, (row) => numberOf(row.budget_amount));
  const budgetDepartments = new Tally<number>();
  for (const row of relevantBudgets) budgetDepartments.add(numberOf(row.department_id), numberOf(row.budget_amount));
  const expenseDepartments = new Tally<number>();
  const accountTotals = new Tally();
  const expenseStatuses = new Tally();
  for (const row of filteredExpenses) {
    expenseDepartments.add(numberOf(row.department_id), numberOf(row.amount));
    accountTotals.add(textOf(accountById.get(numberOf(row.account_id))?.name) || "Akun lain", numberOf(row.amount));
    expenseStatuses.add(lower(row.status) || "other", numberOf(row.amount));
  }
  const budgetVsExpense = [...new Set([...budgetDepartments.map.keys(), ...expenseDepartments.map.keys()])].map((id) => ({
    id, name: textOf(departmentById.get(id)?.name), budget: budgetDepartments.get(id), actual: expenseDepartments.get(id),
  })).sort((a, b) => b.actual - a.actual);

  /* ---------------------------------------------------------- operations */
  const stockByWarehouse = new Tally<number>();
  for (const row of filteredInventory) stockByWarehouse.add(numberOf(row.warehouse_id), numberOf(row.qty_on_hand));
  const warehouseRows = scopedWarehouses.map((row) => ({
    name: textOf(row.name),
    city: textOf(row.city),
    stock: stockByWarehouse.get(numberOf(row.id)),
    capacity: numberOf(row.capacity),
  })).sort((a, b) => b.stock / (b.capacity || 1) - a.stock / (a.capacity || 1));
  const lowStock = filteredInventory.filter((row) => numberOf(row.qty_on_hand) <= numberOf(row.reorder_level));

  const activePurchaseOrders = filteredPurchaseOrders.filter((row) => lower(row.status) !== "cancelled");
  const receivedPurchaseOrders = filteredPurchaseOrders.filter((row) => lower(row.status) === "received");
  const purchaseStatuses = new Tally();
  for (const row of filteredPurchaseOrders) purchaseStatuses.add(lower(row.status) || "other");
  const supplierStats = new Map<number, { spend: number; orders: number; received: number; onTime: number }>();
  for (const row of filteredPurchaseOrders) {
    const id = numberOf(row.supplier_id);
    const entry = supplierStats.get(id) ?? { spend: 0, orders: 0, received: 0, onTime: 0 };
    if (lower(row.status) !== "cancelled") { entry.spend += numberOf(row.total_amount); entry.orders += 1; }
    if (lower(row.status) === "received") {
      entry.received += 1;
      if (dateOf(row.received_date) <= dateOf(row.expected_date)) entry.onTime += 1;
    }
    supplierStats.set(id, entry);
  }
  const supplierSpend = [...supplierStats.entries()].filter(([, entry]) => entry.spend > 0).map(([id, entry]) => ({
    name: textOf(supplierById.get(id)?.name),
    city: textOf(supplierById.get(id)?.city),
    spend: entry.spend,
    rating: numberOf(supplierById.get(id)?.rating),
    orders: entry.orders,
  })).sort((a, b) => b.spend - a.spend).slice(0, 6);
  const supplierDelivery = [...supplierStats.entries()].filter(([, entry]) => entry.received > 0).map(([id, entry]) => ({
    name: textOf(supplierById.get(id)?.name),
    rate: (entry.onTime / entry.received) * 100,
    total: entry.received,
  })).sort((a, b) => b.rate - a.rate || b.total - a.total).slice(0, 10);
  const onTimeReceived = receivedPurchaseOrders.filter((row) => dateOf(row.received_date) <= dateOf(row.expected_date)).length;

  const ticketCategories = new Tally();
  const ticketPriorities = new Tally();
  const satisfaction = new Tally();
  for (const ticket of filteredTickets) {
    ticketCategories.add(lower(ticket.category) || "other");
    ticketPriorities.add(lower(ticket.priority) || "other");
    const score = numberOf(ticket.satisfaction_score);
    if (score > 0) satisfaction.add(String(score));
  }
  const satisfactionValues = filteredTickets.map((row) => numberOf(row.satisfaction_score)).filter((score) => score > 0);
  const resolved = filteredTickets.filter((row) => row.resolved_at && ["resolved", "closed"].includes(lower(row.status)));
  const resolutionHours = resolved.map((row) => (timeOf(row.resolved_at) - timeOf(row.created_at)) / 3_600_000).filter((hours) => Number.isFinite(hours) && hours >= 0);

  return {
    filters: {
      branches: branches.map((row) => ({ id: numberOf(row.id), name: textOf(row.name), city: textOf(row.city), province: textOf(row.province) }))
        .sort((a, b) => a.name.localeCompare(b.name, "en")),
      departments: departments.map((row) => ({ id: numberOf(row.id), name: textOf(row.name) })).sort((a, b) => a.name.localeCompare(b.name, "en")),
    },
    kpis: {
      revenue,
      revenueChange,
      orderCount: filteredOrders.length,
      grossProfit,
      itemSales: sum(filteredItems, (row) => numberOf(row.subtotal)),
      targetTotal,
      targetPercent: targetTotal ? (revenue / targetTotal) * 100 : 0,
      activeCustomers,
      activeEmployees: activeEmployees.length,
      turnoverRate: filteredEmployees.length ? (exits / filteredEmployees.length) * 100 : 0,
      attendanceRate: filteredAttendance.length ? (presentCount / filteredAttendance.length) * 100 : 0,
      expenseTotal,
      budgetTotal,
      satisfaction: average(satisfactionValues),
      cancelledOrders: filteredOrders.filter((row) => lower(row.status) === "cancelled").length,
      avgDeliveryDays: average(delivered.map((row) => dayDiff(row.order_date, row.delivered_date)).filter((days) => days >= 0)),
      discountTotal: sum(filteredOrders, (row) => numberOf(row.discount)),
      shippingTotal: sum(filteredOrders, (row) => numberOf(row.shipping_cost)),
      taxTotal: sum(filteredOrders, (row) => numberOf(row.tax)),
      paidAmount: paymentStatuses.get("paid"),
      outstandingAmount: sum(openReceivables, (row) => row.due),
      payrollTotal: sum(filteredPayroll, (row) => numberOf(row.net_salary)),
      avgReviewScore: average(filteredReviews.map((row) => numberOf(row.overall_score))),
      lateCount: lateRows.length,
      avgLateMinutes: average(lateRows.map((row) => numberOf(row.late_minutes))),
      overtimeHours: sum(filteredAttendance, (row) => numberOf(row.overtime_minutes)) / 60,
      leaveDays: sum(leaveTypes, (row) => row.days),
      openTickets: filteredTickets.filter((row) => !["resolved", "closed"].includes(lower(row.status))).length,
      resolvedTickets: resolved.length,
      avgResolutionHours: average(resolutionHours),
      poSpend: sum(activePurchaseOrders, (row) => numberOf(row.total_amount)),
      poCount: filteredPurchaseOrders.length,
      poOnTimeRate: receivedPurchaseOrders.length ? (onTimeReceived / receivedPurchaseOrders.length) * 100 : 0,
      avgPoLeadDays: average(receivedPurchaseOrders.map((row) => dayDiff(row.order_date, row.received_date)).filter((days) => days >= 0)),
      totalStock: sum(filteredInventory, (row) => numberOf(row.qty_on_hand)),
      totalCapacity: sum(scopedWarehouses, (row) => numberOf(row.capacity)),
      lowStockItems: lowStock.length,
    },
    monthly,
    regions,
    branchPerformance: branches.filter((row) => branchMatches(row.id)).map((row) => {
      const id = numberOf(row.id);
      return {
        id,
        name: textOf(row.name),
        city: textOf(row.city),
        province: textOf(row.province),
        revenue: branchRevenue.get(id),
        orders: branchOrders.get(id),
        customers: branchCustomers.get(id)?.size ?? 0,
        employees: branchEmployees.get(id),
        target: targetsByBranch.get(id),
      };
    }).sort((a, b) => b.revenue - a.revenue),
    categorySales: categoryTotals.points(),
    topProducts,
    channelSales: channelTotals.points(),
    orderStatuses: statusTotals.points(),
    segments: segmentTotals.points(),
    industries: industryTotals.points(),
    paymentMethods: paymentMethods.points(),
    paymentStatuses: paymentStatuses.points(),
    sellerPerformance,
    employeesByDepartment,
    workforce: { gender: genderTotals.points(), employment: employmentTotals.points() },
    hiringTrend,
    recruitmentFunnel,
    recruitmentSources,
    payrollComposition,
    leaveTypes,
    reviewScores,
    topPerformers,
    budgetVsExpense,
    expenseAccounts: accountTotals.points(),
    expenseStatuses: expenseStatuses.points(),
    warehouses: warehouseRows,
    purchaseStatuses: purchaseStatuses.points(),
    supplierSpend,
    supplierDelivery,
    ticketCategories: ticketCategories.points(),
    ticketPriorities: ticketPriorities.points(),
    satisfactionScores: ["5", "4", "3", "2", "1"].map((name) => ({ name, value: satisfaction.get(name) })),
    restock: lowStock.map((row) => ({
      product: textOf(productById.get(numberOf(row.product_id))?.name),
      warehouse: textOf(warehouseById.get(numberOf(row.warehouse_id))?.name),
      stock: numberOf(row.qty_on_hand),
      minimum: numberOf(row.reorder_level),
    })).sort((a, b) => a.stock / (a.minimum || 1) - b.stock / (b.minimum || 1)).slice(0, 10),
    receivables: openReceivables.slice(0, 10),
    topCustomers: [...customerRevenue.map.entries()].map(([id, value]) => ({
      name: textOf(customerById.get(id)?.name),
      province: textOf(customerById.get(id)?.province),
      segment: lower(customerById.get(id)?.segment),
      value,
    })).sort((a, b) => b.value - a.value).slice(0, 10),
    urgentTickets: filteredTickets.filter((row) => ["high", "urgent"].includes(lower(row.priority))
      && !["resolved", "closed"].includes(lower(row.status)))
      .map((row) => ({
        ticket: textOf(row.ticket_number),
        customer: textOf(customerById.get(numberOf(row.customer_id))?.name),
        category: lower(row.category),
        priority: lower(row.priority),
      })).slice(0, 10),
  };
}
