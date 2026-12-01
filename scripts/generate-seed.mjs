/*
 * Synthetic, deterministic seed for the AndesCorp dashboard.
 *
 * Every table is filled so that each dashboard panel has data across the whole default range
 * (Jan 2024 → today): orders every day of every month with mild growth and seasonality,
 * customers in all 34 provinces, branches across the archipelago, hires and exits spread over
 * time, attendance / payroll / reviews for every active employee, budgets for every month,
 * tickets of every priority, low-stock items, on-time and late purchase orders, and so on.
 *
 * Output: db/seeds/001_seed_data.sql and db/seeds/001_seed_counts.json (row counts that the
 * seed runner verifies after inserting). Same input → same output (seeded PRNG).
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

/* ------------------------------------------------------------------ randomness & calendar */

let state = 20261201;
const rand = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const between = (min, max) => min + rand() * (max - min);
const pick = (list) => list[Math.floor(rand() * list.length)];
const chance = (probability) => rand() < probability;
const weighted = (entries) => {
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = rand() * total;
  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll < 0) return value;
  }
  return entries[entries.length - 1][0];
};
const roundTo = (value, step = 1000) => Math.round(value / step) * step;
const money = (value) => Number(value).toFixed(2);
const pad = (value, length = 2) => String(value).padStart(length, "0");

const START = "2024-01-01";
const END = "2026-12-01"; // "today" for the dashboard's default range
const toDate = (iso) => new Date(`${iso}T00:00:00.000Z`);
const isoOf = (date) => date.toISOString().slice(0, 10);
const addDays = (iso, days) => {
  const date = toDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return isoOf(date);
};
const minIso = (a, b) => (a < b ? a : b);
const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 86_400_000);

const MONTHS = [];
for (let cursor = toDate(START); cursor <= toDate(END); cursor.setUTCMonth(cursor.getUTCMonth() + 1)) {
  const year = cursor.getUTCFullYear();
  const month = cursor.getUTCMonth() + 1;
  const first = `${year}-${pad(month)}-01`;
  const last = minIso(isoOf(new Date(Date.UTC(year, month, 0))), END);
  MONTHS.push({ year, month, key: `${year}-${pad(month)}`, first, last, days: daysBetween(first, last) + 1, index: MONTHS.length });
}
const dayInMonth = (m) => addDays(m.first, int(0, m.days - 1));
const weekdayInMonth = (m) => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const day = dayInMonth(m);
    const weekday = toDate(day).getUTCDay();
    if (weekday !== 0 && weekday !== 6) return day;
  }
  return dayInMonth(m);
};
const time = (hourMin, hourMax) => `${pad(int(hourMin, hourMax))}:${pad(int(0, 59))}:00`;

/* ------------------------------------------------------------------ reference data */

// [province, capital, demand weight] — all 34 provinces of the 2017 boundary set.
const PROVINCES = [
  ["Aceh", "Banda Aceh", 1.0], ["Sumatera Utara", "Medan", 1.6], ["Sumatera Barat", "Padang", 1.1], ["Riau", "Pekanbaru", 1.2],
  ["Kepulauan Riau", "Batam", 1.1], ["Jambi", "Jambi", 0.9], ["Bengkulu", "Bengkulu", 0.7], ["Sumatera Selatan", "Palembang", 1.3],
  ["Kepulauan Bangka Belitung", "Pangkal Pinang", 0.7], ["Lampung", "Bandar Lampung", 1.1], ["Banten", "Serang", 1.5],
  ["DKI Jakarta", "Jakarta Pusat", 2.3], ["Jawa Barat", "Bandung", 2.0], ["Jawa Tengah", "Semarang", 1.8], ["DI Yogyakarta", "Yogyakarta", 1.2],
  ["Jawa Timur", "Surabaya", 2.0], ["Bali", "Denpasar", 1.3], ["Nusa Tenggara Barat", "Mataram", 0.9], ["Nusa Tenggara Timur", "Kupang", 0.8],
  ["Kalimantan Barat", "Pontianak", 0.9], ["Kalimantan Tengah", "Palangka Raya", 0.7], ["Kalimantan Selatan", "Banjarmasin", 0.9],
  ["Kalimantan Timur", "Samarinda", 1.2], ["Kalimantan Utara", "Tanjung Selor", 0.6], ["Sulawesi Utara", "Manado", 0.9],
  ["Gorontalo", "Gorontalo", 0.6], ["Sulawesi Tengah", "Palu", 0.7], ["Sulawesi Barat", "Mamuju", 0.6], ["Sulawesi Selatan", "Makassar", 1.4],
  ["Sulawesi Tenggara", "Kendari", 0.7], ["Maluku", "Ambon", 0.7], ["Maluku Utara", "Ternate", 0.6], ["Papua", "Jayapura", 0.8],
  ["Papua Barat", "Manokwari", 0.6],
];

// [code, city, province, provinces served]
const BRANCHES = [
  ["JKT", "Jakarta Pusat", "DKI Jakarta", ["DKI Jakarta", "Banten"]],
  ["BDG", "Bandung", "Jawa Barat", ["Jawa Barat"]],
  ["SBY", "Surabaya", "Jawa Timur", ["Jawa Timur"]],
  ["SMG", "Semarang", "Jawa Tengah", ["Jawa Tengah"]],
  ["YOG", "Yogyakarta", "DI Yogyakarta", ["DI Yogyakarta"]],
  ["MDN", "Medan", "Sumatera Utara", ["Aceh", "Sumatera Utara", "Sumatera Barat", "Riau", "Kepulauan Riau"]],
  ["PLM", "Palembang", "Sumatera Selatan", ["Jambi", "Bengkulu", "Sumatera Selatan", "Kepulauan Bangka Belitung", "Lampung"]],
  ["DPS", "Denpasar", "Bali", ["Bali", "Nusa Tenggara Barat", "Nusa Tenggara Timur"]],
  ["BPN", "Balikpapan", "Kalimantan Timur", ["Kalimantan Barat", "Kalimantan Tengah", "Kalimantan Selatan", "Kalimantan Timur", "Kalimantan Utara"]],
  ["MKS", "Makassar", "Sulawesi Selatan", ["Sulawesi Utara", "Gorontalo", "Sulawesi Tengah", "Sulawesi Barat", "Sulawesi Selatan", "Sulawesi Tenggara", "Maluku", "Maluku Utara", "Papua", "Papua Barat"]],
];
const branchIdForProvince = (province) => BRANCHES.findIndex((branch) => branch[3].includes(province)) + 1;

const DEPARTMENTS = ["Sales", "Finance", "Human Resources", "Operations", "IT", "Customer Support"];
const LEVELS = [["Staff", "L1", 5_500_000, 8_500_000], ["Senior", "L2", 8_500_000, 13_000_000], ["Lead", "L3", 13_000_000, 19_000_000], ["Manager", "L4", 19_000_000, 30_000_000]];
const GIVEN = ["Adi", "Bayu", "Citra", "Dewi", "Eka", "Fajar", "Gita", "Hana", "Indra", "Joko", "Kirana", "Laras", "Maya", "Nanda", "Oki", "Putri", "Rizky", "Sari", "Tegar", "Utami", "Vina", "Wahyu", "Yoga", "Zahra"];
const FAMILY = ["Pratama", "Saputra", "Wijaya", "Lestari", "Kusuma", "Permata", "Santoso", "Nugraha", "Hidayat", "Siregar", "Simanjuntak", "Rahman", "Halim", "Setiawan", "Gunawan", "Wibowo"];
const COMPANY_WORDS = ["Nusantara", "Sejahtera", "Mandiri", "Abadi", "Makmur", "Karya", "Prima", "Sentosa", "Jaya", "Mulia", "Gemilang", "Utama", "Cipta", "Bersama", "Sinergi", "Lestari", "Global", "Digital", "Teknik", "Niaga"];
const COMPANY_KIND = [["PT", 0.55], ["CV", 0.25], ["UD", 0.1], ["Koperasi", 0.05], ["Toko", 0.05]];

const CATEGORIES = ["Komputer", "Aksesori", "Perabot", "Periferal", "Jaringan", "Audio", "Video", "Penyimpanan", "Kantor", "Kabel", "Komponen", "Lainnya"];
// [name, category index (1-based), unit, price range]
const PRODUCT_TEMPLATES = [
  ["Laptop Bisnis 14\"", 1, "unit", [11_000_000, 18_000_000]], ["Laptop Ultrabook", 1, "unit", [15_000_000, 24_000_000]], ["PC Desktop Kantor", 1, "unit", [7_500_000, 12_000_000]],
  ["Mini PC", 1, "unit", [4_500_000, 7_500_000]], ["Workstation Desain", 1, "unit", [22_000_000, 38_000_000]],
  ["Tas Laptop", 2, "unit", [250_000, 650_000]], ["Docking Station", 2, "unit", [1_200_000, 2_800_000]], ["Stand Monitor", 2, "unit", [300_000, 900_000]],
  ["Kursi Ergonomis", 3, "unit", [1_800_000, 4_500_000]], ["Meja Kerja Adjustable", 3, "unit", [3_500_000, 7_500_000]], ["Lemari Arsip", 3, "unit", [1_500_000, 3_500_000]],
  ["Printer Laser", 4, "unit", [2_500_000, 6_500_000]], ["Printer Inkjet", 4, "unit", [1_500_000, 3_500_000]], ["Scanner Dokumen", 4, "unit", [2_000_000, 5_000_000]],
  ["Keyboard Wireless", 4, "unit", [250_000, 900_000]], ["Mouse Wireless", 4, "unit", [150_000, 550_000]],
  ["Router WiFi 6", 5, "unit", [900_000, 2_500_000]], ["Switch 24 Port", 5, "unit", [2_500_000, 6_500_000]], ["Access Point", 5, "unit", [1_200_000, 3_000_000]],
  ["Headset Konferensi", 6, "unit", [450_000, 1_800_000]], ["Speakerphone", 6, "unit", [1_500_000, 4_000_000]],
  ["Monitor 24\"", 7, "unit", [1_800_000, 3_200_000]], ["Monitor 27\" 4K", 7, "unit", [3_800_000, 7_500_000]], ["Proyektor", 7, "unit", [4_500_000, 9_500_000]], ["Webcam HD", 7, "unit", [400_000, 1_500_000]],
  ["SSD 1TB", 8, "unit", [1_000_000, 1_900_000]], ["Hard Disk Eksternal 2TB", 8, "unit", [1_100_000, 1_800_000]], ["NAS 4 Bay", 8, "unit", [6_500_000, 12_000_000]], ["Flashdisk 64GB", 8, "pack", [350_000, 650_000]],
  ["Kertas HVS A4", 9, "box", [220_000, 320_000]], ["Toner Printer", 9, "unit", [450_000, 1_200_000]], ["Alat Tulis Kantor", 9, "pack", [150_000, 400_000]],
  ["Kabel HDMI 2m", 10, "unit", [80_000, 220_000]], ["Kabel LAN Cat6", 10, "box", [900_000, 1_800_000]], ["Kabel USB-C", 10, "pack", [120_000, 350_000]],
  ["RAM 16GB", 11, "unit", [700_000, 1_400_000]], ["Kartu Grafis", 11, "unit", [4_500_000, 12_000_000]], ["Power Supply", 11, "unit", [700_000, 1_800_000]],
  ["UPS 1200VA", 12, "unit", [1_300_000, 2_800_000]], ["Stabilizer", 12, "unit", [450_000, 1_200_000]],
];

// Chart of accounts: [code, name, type]
const ACCOUNTS = [
  ["1100", "Kas", "asset"], ["1110", "Bank", "asset"], ["1200", "Piutang Usaha", "asset"], ["1300", "Persediaan Barang", "asset"], ["1500", "Aset Tetap", "asset"],
  ["2100", "Utang Usaha", "liability"], ["2200", "Utang Pajak", "liability"], ["2300", "Utang Gaji", "liability"], ["2400", "Pinjaman Bank", "liability"],
  ["3100", "Modal Disetor", "equity"], ["3200", "Laba Ditahan", "equity"], ["3300", "Prive", "equity"],
  ["4100", "Penjualan Produk", "revenue"], ["4200", "Pendapatan Jasa", "revenue"], ["4300", "Pendapatan Lain-lain", "revenue"], ["4400", "Diskon Penjualan", "revenue"],
  ["6100", "Sewa Kantor", "expense"], ["6110", "Listrik & Air", "expense"], ["6120", "Internet & Telekomunikasi", "expense"], ["6130", "Perlengkapan Kantor", "expense"],
  ["6140", "Pemeliharaan Gedung", "expense"], ["6200", "Pemasaran & Iklan", "expense"], ["6210", "Perjalanan Dinas", "expense"], ["6220", "Transportasi & Logistik", "expense"],
  ["6300", "Pelatihan Karyawan", "expense"], ["6310", "Rekrutmen", "expense"], ["6400", "Lisensi Software", "expense"], ["6410", "Perangkat IT", "expense"],
  ["6500", "Jasa Profesional", "expense"], ["6600", "Asuransi", "expense"],
];
const accountId = (name) => ACCOUNTS.findIndex((account) => account[1] === name) + 1;
// Typical monthly spend per expense account (min, max) for one department.
const ACCOUNT_SCALE = {
  "Sewa Kantor": [28_000_000, 40_000_000], "Listrik & Air": [6_000_000, 12_000_000], "Internet & Telekomunikasi": [3_000_000, 7_000_000],
  "Perlengkapan Kantor": [1_500_000, 5_000_000], "Pemeliharaan Gedung": [3_000_000, 10_000_000], "Pemasaran & Iklan": [15_000_000, 45_000_000],
  "Perjalanan Dinas": [4_000_000, 16_000_000], "Transportasi & Logistik": [8_000_000, 22_000_000], "Pelatihan Karyawan": [3_000_000, 12_000_000],
  "Rekrutmen": [1_500_000, 7_000_000], "Lisensi Software": [6_000_000, 18_000_000], "Perangkat IT": [5_000_000, 25_000_000],
  "Jasa Profesional": [6_000_000, 22_000_000], "Asuransi": [4_000_000, 9_000_000],
};
const DEPARTMENT_ACCOUNTS = {
  "Sales": ["Pemasaran & Iklan", "Perjalanan Dinas", "Transportasi & Logistik", "Internet & Telekomunikasi"],
  "Finance": ["Jasa Profesional", "Asuransi", "Perlengkapan Kantor", "Internet & Telekomunikasi"],
  "Human Resources": ["Pelatihan Karyawan", "Rekrutmen", "Perlengkapan Kantor", "Perjalanan Dinas"],
  "Operations": ["Sewa Kantor", "Listrik & Air", "Pemeliharaan Gedung", "Transportasi & Logistik"],
  "IT": ["Lisensi Software", "Perangkat IT", "Internet & Telekomunikasi", "Jasa Profesional"],
  "Customer Support": ["Internet & Telekomunikasi", "Pelatihan Karyawan", "Perlengkapan Kantor", "Lisensi Software"],
};

/* ------------------------------------------------------------------ tables */

const data = {};
const add = (table, row) => {
  (data[table] ??= []).push(row);
  return data[table].length;
};

// branches
BRANCHES.forEach(([code, city, province], index) => {
  add("branches", [index + 1, `BR-${code}`, `Cabang ${city}`, city, province, `Jl. Jend. Sudirman No. ${int(10, 220)}, ${city}`, `0${int(21, 99)}-${int(3000000, 8999999)}`, `${int(2008, 2020)}-${pad(int(1, 12))}-${pad(int(1, 28))}`, true]);
});

// departments & positions
DEPARTMENTS.forEach((name, index) => add("departments", [index + 1, `DPT-${pad(index + 1, 3)}`, name, 0, `CC-${pad(index + 1, 4)}`]));
const positionId = (departmentIndex, levelIndex) => departmentIndex * LEVELS.length + levelIndex + 1;
DEPARTMENTS.forEach((department, d) => LEVELS.forEach(([title, level, min, max], l) => {
  add("positions", [positionId(d, l), `${department} ${title}`, level, d + 1, money(min), money(max)]);
}));

// employees: 16 per department (1 manager, 2 leads, 5 seniors, 8 staff)
const LEVEL_PLAN = [3, 2, 2, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0];
const SALES_BRANCHES = [1, 1, 2, 2, 3, 3, 4, 4, 6, 6, 10, 10, 5, 7, 8, 9]; // ≥1 seller per branch, two in the busiest
const employees = [];
DEPARTMENTS.forEach((department, d) => {
  for (let slot = 0; slot < 16; slot += 1) {
    const level = LEVEL_PLAN[slot];
    const [, , min, max] = LEVELS[level];
    employees.push({
      id: employees.length + 1,
      department: d + 1,
      departmentName: department,
      level,
      head: slot === 0,
      branch: department === "Sales" ? SALES_BRANCHES[slot] : slot === 0 ? 1 : (slot % BRANCHES.length) + 1,
      gender: chance(0.5) ? "male" : "female",
      name: `${pick(GIVEN)} ${pick(FAMILY)}`,
      hireDate: `${int(2014, 2023)}-${pad(int(1, 12))}-${pad(int(1, 28))}`,
      type: level === 0 && chance(0.35) ? "contract" : "permanent",
      salary: roundTo(between(min, max), 50_000),
      termination: null,
      reason: "",
    });
  }
});
const heads = DEPARTMENTS.map((_, d) => employees.find((employee) => employee.department === d + 1 && employee.head));
// Sales keeps a stable, long-tenured team so every branch always has its own seller.
const movers = employees.filter((employee) => !employee.head && employee.departmentName !== "Sales" && employee.level <= 1);
// ~1 hire per month: every other staff/senior outside Sales joins between Feb 2024 and Oct 2026.
const newHires = movers.filter((_, index) => index % 2 === 0);
newHires.forEach((employee, index) => {
  employee.hireDate = dayInMonth(MONTHS[1 + Math.floor((index * (MONTHS.length - 3)) / newHires.length)]);
});
// 12 exits spread over the range, taken from the long-tenured half.
const tenured = movers.filter((_, index) => index % 2 === 1);
for (let index = 0; index < 12; index += 1) {
  const employee = tenured[(index * 3) % tenured.length];
  // Mar 2024 → Oct 2026, so even a three-month window shows some turnover.
  employee.termination = dayInMonth(MONTHS[MONTHS.length - 2 - Math.floor(((11 - index) * (MONTHS.length - 4)) / 11)]);
  employee.reason = pick(["Mengundurkan diri", "Kontrak berakhir", "Pindah kota", "Melanjutkan studi"]);
}
for (const employee of employees) {
  const manager = employee.head ? employee.id : heads[employee.department - 1].id;
  add("employees", [
    employee.id, `EMP-${pad(employee.id, 5)}`, employee.name, employee.gender,
    `${int(1972, 2001)}-${pad(int(1, 12))}-${pad(int(1, 28))}`, `${employee.name.toLowerCase().replace(/\s+/g, ".")}.${employee.id}@andescorp.test`,
    `08${int(1100000000, 1399999999)}`, `Jl. Melati No. ${int(1, 180)}, ${BRANCHES[employee.branch - 1][1]}`,
    employee.branch, employee.department, positionId(employee.department - 1, employee.level), manager,
    employee.type, employee.hireDate, employee.termination, employee.reason, money(employee.salary), employee.termination ? "inactive" : "active",
  ]);
}
data.departments.forEach((row, index) => { row[3] = heads[index].id; });
const activeIn = (employee, month) => employee.hireDate <= month.last && (!employee.termination || employee.termination >= month.first);
const activeOn = (employee, day) => employee.hireDate <= day && (!employee.termination || employee.termination >= day);
const byDepartment = (name) => employees.filter((employee) => employee.departmentName === name);
const sellers = byDepartment("Sales");
const supportAgents = byDepartment("Customer Support");
const operationsStaff = byDepartment("Operations");

// attendance: one sampled working day per employee per active month
for (const employee of employees) {
  for (const month of MONTHS) {
    if (!activeIn(employee, month)) continue;
    const day = weekdayInMonth(month);
    if (!activeOn(employee, day)) continue;
    const status = weighted([["present", 0.86], ["late", 0.08], ["sick", 0.03], ["absent", 0.02], ["leave", 0.01]]);
    const late = status === "late" ? int(6, 55) : 0;
    const checkIn = status === "late" ? `${pad(8)}:${pad(Math.min(59, late))}:00` : time(7, 7);
    add("attendance", [null, employee.id, day, status === "present" || status === "late" ? checkIn : "00:00:00", status === "present" || status === "late" ? time(16, 18) : "00:00:00", status, late, chance(0.22) ? int(30, 180) : 0]);
  }
}

// leave requests: ~10 per month
for (const month of MONTHS) {
  const count = month.days < 5 ? 1 : int(8, 12);
  for (let index = 0; index < count; index += 1) {
    const day = dayInMonth(month);
    const employee = pick(employees.filter((candidate) => activeOn(candidate, day)));
    const type = weighted([["annual", 0.5], ["sick", 0.25], ["personal", 0.2], ["maternity", employee.gender === "female" ? 0.05 : 0]]);
    const days = type === "annual" ? int(1, 5) : type === "sick" ? int(1, 3) : type === "personal" ? int(1, 2) : int(20, 45);
    const recent = daysBetween(day, END) <= 21;
    const status = recent ? weighted([["pending", 0.6], ["approved", 0.35], ["rejected", 0.05]]) : weighted([["approved", 0.8], ["rejected", 0.2]]);
    add("leave_requests", [null, employee.id, type, day, addDays(day, days - 1), days, status, heads[employee.department - 1].id]);
  }
}

// payroll: every active employee, every completed month (paid on the 25th)
for (const month of MONTHS) {
  if (month.days < 25) continue;
  for (const employee of employees) {
    if (!activeIn(employee, month)) continue;
    const base = employee.salary;
    const allowance = roundTo(base * between(0.08, 0.14), 10_000);
    const overtime = chance(0.45) ? roundTo(between(150_000, 1_800_000), 10_000) : 0;
    const bonus = (month.month === 6 || month.month === 12) && employee.type === "permanent" ? roundTo(base * 0.5, 10_000) : 0;
    const deduction = roundTo(between(50_000, 350_000), 10_000);
    const gross = base + allowance + overtime + bonus;
    const tax = roundTo(gross * (employee.level >= 2 ? 0.1 : 0.05), 1_000);
    add("payroll", [null, employee.id, month.year, month.month, money(base), money(allowance), money(overtime), money(bonus), money(deduction), money(tax), money(gross - deduction - tax), `${month.key}-25`]);
  }
}

// performance reviews: quarterly (March, June, September, December)
for (const month of MONTHS.filter((m) => m.month % 3 === 0 && m.days >= 28)) {
  for (const employee of employees) {
    if (!activeIn(employee, month) || daysBetween(employee.hireDate, month.last) < 60) continue;
    const base = between(3.1, 4.6);
    const scores = [base + between(-0.5, 0.4), base + between(-0.4, 0.4), base + between(-0.3, 0.5)].map((score) => Math.max(2.5, Math.min(5, score)));
    const overall = scores.reduce((sum, score) => sum + score, 0) / 3;
    const reviewer = employee.head ? heads[(employee.department % DEPARTMENTS.length)].id : heads[employee.department - 1].id;
    add("performance_reviews", [null, employee.id, reviewer, month.key, ...scores.map((score) => score.toFixed(1)), overall.toFixed(1), overall >= 4.3 ? "Kinerja sangat baik, siap promosi" : overall >= 3.6 ? "Kinerja baik dan konsisten" : "Perlu pendampingan dan target perbaikan"]);
  }
}

// recruitments: ~9 applications per month, funnel-shaped outcomes
for (const month of MONTHS) {
  const count = month.days < 5 ? 1 : int(7, 11);
  for (let index = 0; index < count; index += 1) {
    const applied = dayInMonth(month);
    const age = daysBetween(applied, END);
    const stage = age > 60
      ? weighted([["applied", 0.3], ["screening", 0.25], ["interview", 0.2], ["offered", 0.1], ["hired", 0.15]])
      : age > 21 ? weighted([["applied", 0.35], ["screening", 0.35], ["interview", 0.2], ["offered", 0.1]]) : weighted([["applied", 0.7], ["screening", 0.3]]);
    add("recruitments", [null, positionId(int(0, DEPARTMENTS.length - 1), int(0, 2)), `${pick(GIVEN)} ${pick(FAMILY)}`, weighted([["job portal", 0.45], ["referral", 0.3], ["career fair", 0.25]]), applied, stage, addDays(applied, int(25, 60))]);
  }
}

// customers: 10 per province (all 34)
const customers = [];
PROVINCES.forEach(([province, city, weight]) => {
  for (let index = 0; index < 10; index += 1) {
    const id = customers.length + 1;
    const kind = weighted(COMPANY_KIND);
    const segment = weighted([["retail", 0.45], ["business", 0.35], ["enterprise", 0.2]]);
    const name = `${kind} ${pick(COMPANY_WORDS)} ${pick(COMPANY_WORDS)}`;
    customers.push({ id, province, city, weight, segment, active: chance(0.86) });
    add("customers", [id, `CUS-${pad(id, 5)}`, name, segment, weighted([["technology", 0.2], ["retail", 0.2], ["manufacturing", 0.18], ["services", 0.17], ["healthcare", 0.09], ["education", 0.09], ["hospitality", 0.07]]), `kontak${id}@pelanggan.test`, `0${int(21, 99)}-${int(3000000, 8999999)}`, `Jl. Merdeka No. ${int(1, 300)}, ${city}`, city, province, `${int(2018, 2023)}-${pad(int(1, 12))}-${pad(int(1, 28))}`, customers[id - 1].active ? "active" : "inactive"]);
  }
});
const customerPool = customers.map((customer) => [customer, customer.weight * (customer.segment === "enterprise" ? 0.7 : 1)]);

// product categories, suppliers, products
CATEGORIES.forEach((name, index) => add("product_categories", [index + 1, name, index + 1]));
for (let id = 1; id <= 30; id += 1) {
  const [province, city] = pick(PROVINCES.filter(([, , weight]) => weight >= 1.1));
  add("suppliers", [id, `PT ${pick(COMPANY_WORDS)} ${pick(["Teknologi", "Distribusi", "Elektronika", "Furnindo", "Komputindo", "Sarana", "Niaga"])}`, `${pick(GIVEN)} ${pick(FAMILY)}`, `sales${id}@pemasok.test`, `0${int(21, 99)}-${int(3000000, 8999999)}`, city, province, pick(["net 15", "net 30", "net 45", "net 60"]), between(3.2, 5).toFixed(1)]);
}
const products = PRODUCT_TEMPLATES.flatMap(([name, category, unit, [min, max]], index) => {
  const variants = index % 3 === 0 ? 2 : 1;
  return Array.from({ length: variants }, (_, variant) => ({ name: variants > 1 ? `${name} ${variant ? "Pro" : "Standar"}` : name, category, unit, price: roundTo(between(min, max) * (variant ? 1.25 : 1), 5_000) }));
}).slice(0, 60);
products.forEach((product, index) => {
  product.id = index + 1;
  product.cost = roundTo(product.price * between(0.62, 0.8), 5_000);
  product.supplier = int(1, 30);
  add("products", [product.id, `SKU-${pad(product.id, 5)}`, product.name, product.category, product.supplier, product.unit, money(product.price), money(product.cost), chance(0.95), `${int(2021, 2024)}-${pad(int(1, 12))}-${pad(int(1, 28))}`]);
});
const productPick = () => weighted(products.map((product) => [product, product.price > 10_000_000 ? 0.6 : product.price > 2_000_000 ? 1 : 1.4]));

// orders, items, payments
const orderRows = [];
const sellerRevenue = new Map(); // `${sellerId}|${monthKey}` → revenue
for (const month of MONTHS) {
  const growth = 1 + month.index * 0.012;
  const seasonal = { 1: 0.92, 3: 1.08, 4: 1.12, 6: 1.02, 7: 0.95, 11: 1.06, 12: 1.22 }[month.month] ?? 1;
  const count = Math.max(1, Math.round(42 * growth * seasonal * between(0.92, 1.08) * (month.days / 30)));
  for (let index = 0; index < count; index += 1) {
    const orderDate = dayInMonth(month);
    const customer = weighted(customerPool);
    const seller = pick(sellers.filter((candidate) => candidate.branch === branchIdForProvince(customer.province) && activeOn(candidate, orderDate)))
      ?? pick(sellers.filter((candidate) => activeOn(candidate, orderDate)));
    const branchId = seller.branch; // an order always belongs to its seller's branch
    const age = daysBetween(orderDate, END);
    const status = age <= 3 ? weighted([["pending", 0.5], ["processing", 0.5]])
      : age <= 10 ? weighted([["processing", 0.3], ["shipped", 0.4], ["delivered", 0.3]])
      : weighted([["delivered", 0.9], ["cancelled", 0.06], ["returned", 0.04]]);
    const itemCount = customer.segment === "enterprise" ? int(2, 4) : customer.segment === "business" ? int(1, 3) : int(1, 2);
    const items = [];
    for (let item = 0; item < itemCount; item += 1) {
      const product = productPick();
      const pricey = product.price > 10_000_000;
      const qty = customer.segment === "enterprise" ? (pricey ? int(2, 5) : int(3, 10))
        : customer.segment === "business" ? (pricey ? int(1, 2) : int(2, 5)) : int(1, 2);
      const discount = chance(0.25) ? roundTo(product.price * qty * between(0.02, 0.06), 1_000) : 0;
      items.push({ product, qty, discount, subtotal: product.price * qty - discount });
    }
    const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
    const orderDiscount = customer.segment !== "retail" && chance(0.3) ? roundTo(subtotal * between(0.01, 0.04), 1_000) : 0;
    const shipping = roundTo(between(15_000, 250_000), 1_000);
    const tax = roundTo((subtotal - orderDiscount) * 0.11, 100);
    const total = subtotal - orderDiscount + shipping + tax;
    const shipDate = ["shipped", "delivered", "returned"].includes(status) ? minIso(addDays(orderDate, int(1, 3)), END) : null;
    const deliveredDate = ["delivered", "returned"].includes(status) && shipDate ? minIso(addDays(shipDate, int(1, 5)), END) : null;
    const id = add("orders", [null, null, customer.id, seller.id, branchId, orderDate, shipDate, deliveredDate, status, weighted([["online", 0.45], ["retail", 0.3], ["direct", 0.25]]), money(orderDiscount), money(shipping), money(tax), money(total)]);
    orderRows.push({ id, orderDate, status, total, customer, seller });
    for (const item of items) add("order_items", [null, id, item.product.id, item.qty, money(item.product.price), money(item.discount), money(item.subtotal)]);
    if (status !== "cancelled" && status !== "returned") {
      const key = `${seller.id}|${month.key}`;
      sellerRevenue.set(key, (sellerRevenue.get(key) ?? 0) + total);
    }
  }
}
// Order numbers follow chronological order.
orderRows.sort((a, b) => (a.orderDate < b.orderDate ? -1 : a.orderDate > b.orderDate ? 1 : a.id - b.id));
orderRows.forEach((order, index) => { data.orders[order.id - 1][1] = `ORD-${order.orderDate.slice(0, 4)}-${pad(index + 1, 5)}`; });
const method = () => weighted([["transfer", 0.4], ["e-wallet", 0.25], ["card", 0.2], ["cash", 0.1], ["qris", 0.05]]);
for (const order of orderRows) {
  const payDate = minIso(addDays(order.orderDate, int(0, 20)), END);
  if (order.status === "delivered") {
    if (chance(0.92)) add("payments", [null, order.id, payDate, money(order.total), method(), "paid"]);
    else {
      const first = roundTo(order.total * 0.6, 1_000);
      add("payments", [null, order.id, payDate, money(first), method(), "paid"]);
      add("payments", [null, order.id, minIso(addDays(payDate, 30), END), money(order.total - first), method(), "pending"]);
    }
  } else if (order.status === "shipped" || order.status === "processing") {
    add("payments", [null, order.id, payDate, money(order.total), method(), chance(0.5) ? "paid" : "pending"]);
  } else if (order.status === "pending") {
    add("payments", [null, order.id, order.orderDate, money(order.total), method(), "pending"]);
  } else if (order.status === "returned" || (order.status === "cancelled" && chance(0.5))) {
    add("payments", [null, order.id, payDate, money(order.total), method(), "refunded"]);
  }
}

// sales targets: every seller, every month — around each seller's own run-rate
for (const seller of sellers) {
  const months = MONTHS.map((month) => sellerRevenue.get(`${seller.id}|${month.key}`) ?? 0).filter((value, index) => value > 0 && MONTHS[index].days >= 28);
  const runRate = months.length ? months.reduce((sum, value) => sum + value, 0) / months.length : 150_000_000;
  for (const month of MONTHS) {
    const trend = 0.9 + month.index * 0.006;
    add("sales_targets", [null, seller.id, month.year, month.month, money(roundTo(runRate * trend * between(0.95, 1.15), 500_000))]);
  }
}

// warehouses & inventory (every product in every warehouse; ~7% below reorder level)
BRANCHES.forEach(([, city], index) => add("warehouses", [index + 1, `Gudang ${city}`, index + 1, city, roundTo(between(14_000, 24_000), 500)]));
for (let warehouse = 1; warehouse <= BRANCHES.length; warehouse += 1) {
  for (const product of products) {
    const reorder = int(15, 70);
    const low = chance(0.07);
    const qty = low ? int(0, reorder) : int(reorder + 20, product.price > 10_000_000 ? 160 : 420);
    add("inventory", [null, product.id, warehouse, qty, reorder, `${addDays(END, -int(0, 20))} ${time(8, 17)}`]);
  }
}

// purchase orders & items (~12 per month; ~78% of received POs on time)
let poNumber = 0;
for (const month of MONTHS) {
  const count = month.days < 5 ? 1 : int(10, 14);
  for (let index = 0; index < count; index += 1) {
    const orderDate = dayInMonth(month);
    const expected = addDays(orderDate, int(7, 21));
    const age = daysBetween(orderDate, END);
    const status = age > 30 ? weighted([["received", 0.88], ["cancelled", 0.07], ["ordered", 0.05]]) : weighted([["ordered", 0.6], ["received", 0.4]]);
    const received = status === "received" ? minIso(chance(0.78) ? addDays(expected, -int(0, 5)) : addDays(expected, int(1, 10)), END) : expected;
    // A PO is raised by operations staff of the receiving warehouse's branch.
    const warehouse = int(1, BRANCHES.length);
    const creator = pick(operationsStaff.filter((employee) => employee.branch === warehouse && activeOn(employee, orderDate)))
      ?? pick(operationsStaff.filter((employee) => activeOn(employee, orderDate))) ?? heads[3];
    const lines = Array.from({ length: int(1, 4) }, () => {
      const product = pick(products);
      const qty = int(10, product.price > 10_000_000 ? 40 : 200);
      return { product, qty, subtotal: product.cost * qty };
    });
    const total = lines.reduce((sum, line) => sum + line.subtotal, 0);
    poNumber += 1;
    const id = add("purchase_orders", [null, `PO-${orderDate.slice(0, 4)}-${pad(poNumber, 5)}`, int(1, 30), warehouse, creator.id, orderDate, expected, received, status, money(total)]);
    for (const line of lines) add("purchase_order_items", [null, id, line.product.id, line.qty, money(line.product.cost), money(line.subtotal)]);
  }
}

// chart of accounts, expenses, budgets
ACCOUNTS.forEach(([code, name, type], index) => add("chart_of_accounts", [index + 1, code, name, type]));
const vendors = ["PLN", "Telkom Indonesia", "Indosat Business", "Gramedia Office", "Tokopedia Bisnis", "Garuda Indonesia", "Traveloka Corporate", "JNE Logistik", "SiCepat Ekspres", "Microsoft", "Google Cloud", "Atlassian", "KPMG Advisory", "Allianz", "Jobstreet", "Prakerja Partner", "ISS Facility", "Media Iklan Nusantara"];
const branchWeights = BRANCHES.map((_, index) => [index + 1, index === 0 ? 3 : index < 5 ? 1.4 : 1]);
DEPARTMENTS.forEach((department, d) => {
  for (const account of DEPARTMENT_ACCOUNTS[department]) {
    const [min, max] = ACCOUNT_SCALE[account];
    for (const month of MONTHS) {
      const expected = ((min + max) / 2) * (month.days / 30);
      add("budgets", [null, d + 1, accountId(account), month.year, month.month, money(roundTo(expected * between(1.02, 1.18), 100_000))]);
      const entries = month.days < 5 ? (chance(0.5) ? 1 : 0) : chance(0.45) ? 2 : 1;
      for (let entry = 0; entry < entries; entry += 1) {
        const day = dayInMonth(month);
        const amount = roundTo((between(min, max) * (month.days / 30)) / entries, 10_000);
        const age = daysBetween(day, END);
        const status = age <= 20 ? weighted([["pending", 0.5], ["approved", 0.5]]) : weighted([["paid", 0.93], ["approved", 0.07]]);
        add("expenses", [null, day, accountId(account), d + 1, weighted(branchWeights), `${account} — ${department} ${month.key}`, pick(vendors), money(amount), status]);
      }
    }
  }
});

// support tickets (~20 per month, every priority; recent urgent/high ones still open)
let ticketNumber = 0;
for (const month of MONTHS) {
  const count = month.days < 5 ? 2 : int(17, 23);
  for (let index = 0; index < count; index += 1) {
    const day = dayInMonth(month);
    const order = chance(0.7) ? pick(orderRows.filter((candidate) => candidate.orderDate <= day && daysBetween(candidate.orderDate, day) < 60)) : null;
    const customer = order?.customer ?? weighted(customerPool);
    const agent = pick(supportAgents.filter((employee) => activeOn(employee, day))) ?? heads[5];
    const priority = weighted([["low", 0.35], ["medium", 0.35], ["high", 0.2], ["urgent", 0.1]]);
    const age = daysBetween(day, END);
    const status = age > 21 ? weighted([["resolved", 0.8], ["closed", 0.2]])
      : weighted([["open", priority === "urgent" || priority === "high" ? 0.55 : 0.4], ["in_progress", 0.25], ["resolved", 0.2]]);
    const done = status === "resolved" || status === "closed";
    const createdAt = `${day} ${time(8, 17)}`;
    const hours = priority === "urgent" ? int(2, 20) : priority === "high" ? int(4, 48) : int(8, 120);
    const resolvedAt = done ? new Date(new Date(`${day}T${createdAt.slice(11)}Z`).getTime() + hours * 3_600_000).toISOString().slice(0, 19).replace("T", " ") : null;
    const score = done ? weighted([[5, 0.35], [4, 0.35], [3, 0.18], [2, 0.08], [1, 0.04]]) : 0;
    ticketNumber += 1;
    add("support_tickets", [null, `TKT-${day.slice(0, 4)}-${pad(ticketNumber, 5)}`, customer.id, order?.id ?? null, agent.id, weighted([["delivery", 0.32], ["product", 0.28], ["billing", 0.24], ["account", 0.16]]), priority, status, createdAt, resolvedAt, score]);
  }
}

/* ------------------------------------------------------------------ SQL output */

const columns = {
  branches: ["id", "code", "name", "city", "province", "address", "phone", "opened_date", "is_active"],
  departments: ["id", "code", "name", "head_employee_id", "cost_center"],
  positions: ["id", "title", "level", "department_id", "min_salary", "max_salary"],
  employees: ["id", "employee_code", "full_name", "gender", "birth_date", "email", "phone", "address", "branch_id", "department_id", "position_id", "manager_id", "employment_type", "hire_date", "termination_date", "termination_reason", "base_salary", "status"],
  attendance: ["id", "employee_id", "work_date", "check_in", "check_out", "status", "late_minutes", "overtime_minutes"],
  leave_requests: ["id", "employee_id", "leave_type", "start_date", "end_date", "total_days", "status", "approved_by"],
  payroll: ["id", "employee_id", "period_year", "period_month", "base_salary", "allowance", "overtime_pay", "bonus", "deduction", "tax", "net_salary", "paid_date"],
  performance_reviews: ["id", "employee_id", "reviewer_id", "period", "productivity_score", "quality_score", "teamwork_score", "overall_score", "comments"],
  recruitments: ["id", "position_id", "candidate_name", "source", "applied_date", "stage", "hired_date"],
  customers: ["id", "customer_code", "name", "segment", "industry", "email", "phone", "address", "city", "province", "registered_date", "status"],
  product_categories: ["id", "name", "parent_id"],
  suppliers: ["id", "name", "contact_person", "email", "phone", "city", "province", "payment_terms", "rating"],
  products: ["id", "sku", "name", "category_id", "supplier_id", "unit", "price", "cost", "is_active", "created_at"],
  orders: ["id", "order_number", "customer_id", "sales_employee_id", "branch_id", "order_date", "ship_date", "delivered_date", "status", "channel", "discount", "shipping_cost", "tax", "total_amount"],
  order_items: ["id", "order_id", "product_id", "qty", "unit_price", "discount", "subtotal"],
  payments: ["id", "order_id", "payment_date", "amount", "method", "status"],
  sales_targets: ["id", "employee_id", "year", "month", "target_amount"],
  warehouses: ["id", "name", "branch_id", "city", "capacity"],
  inventory: ["id", "product_id", "warehouse_id", "qty_on_hand", "reorder_level", "last_updated"],
  purchase_orders: ["id", "po_number", "supplier_id", "warehouse_id", "created_by", "order_date", "expected_date", "received_date", "status", "total_amount"],
  purchase_order_items: ["id", "po_id", "product_id", "qty", "unit_cost", "subtotal"],
  chart_of_accounts: ["id", "code", "name", "type"],
  expenses: ["id", "expense_date", "account_id", "department_id", "branch_id", "description", "vendor", "amount", "status"],
  budgets: ["id", "department_id", "account_id", "year", "month", "budget_amount"],
  support_tickets: ["id", "ticket_number", "customer_id", "order_id", "assigned_to", "category", "priority", "status", "created_at", "resolved_at", "satisfaction_score"],
};
const insertOrder = Object.keys(columns);

// Fill sequential ids for tables generated with a null id placeholder.
for (const table of insertOrder) data[table].forEach((row, index) => { if (row[0] === null) row[0] = index + 1; });

const sqlValue = (value) => {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "number") return String(value);
  return `'${String(value).replaceAll("'", "''")}'`;
};

const lines = [
  "-- Synthetic deterministic seed dataset (scripts/generate-seed.mjs). Generated only; not executed by this script.",
  "-- The seed runner checks target row counts before applying this file.",
  "BEGIN;",
  "SET CONSTRAINTS ALL DEFERRED;",
];
for (const table of insertOrder) {
  const rows = data[table];
  for (let offset = 0; offset < rows.length; offset += 500) {
    const chunk = rows.slice(offset, offset + 500);
    lines.push(`INSERT INTO ${table} (${columns[table].join(", ")}) VALUES\n${chunk.map((row) => `  (${row.map(sqlValue).join(", ")})`).join(",\n")};`);
  }
}
for (const table of insertOrder) {
  lines.push(`SELECT setval(pg_get_serial_sequence('public.${table}', 'id'), (SELECT MAX(id) FROM ${table}), true);`);
}
lines.push("COMMIT;", "");

const counts = Object.fromEntries(insertOrder.map((table) => [table, data[table].length]));
const sqlPath = resolve("db/seeds/001_seed_data.sql");
const countsPath = resolve("db/seeds/001_seed_counts.json");
await mkdir(dirname(sqlPath), { recursive: true });
await writeFile(sqlPath, lines.join("\n"), "utf8");
await writeFile(countsPath, `${JSON.stringify(counts, null, 2)}\n`, "utf8");

console.log(`Generated ${sqlPath}`);
console.log(`Rows: ${Object.values(counts).reduce((sum, count) => sum + count, 0).toLocaleString("en-US")}`);
console.table(counts);
