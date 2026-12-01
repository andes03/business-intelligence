import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import nextEnv from "@next/env";
import { Pool } from "@neondatabase/serverless";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

// Row counts the generator wrote next to the SQL file; verified after inserting.
const expectedCounts = JSON.parse(await readFile(resolve("db/seeds/001_seed_counts.json"), "utf8"));

// What the database must contain before --replace may wipe it: the previous 50-rows-per-table seed.
const previousSeedCounts = {
  branches: 6,
  departments: 6,
  positions: 20,
  employees: 50,
  attendance: 50,
  leave_requests: 50,
  payroll: 50,
  performance_reviews: 50,
  recruitments: 50,
  customers: 50,
  product_categories: 12,
  products: 50,
  orders: 50,
  order_items: 50,
  payments: 50,
  sales_targets: 50,
  suppliers: 25,
  warehouses: 6,
  inventory: 50,
  purchase_orders: 50,
  purchase_order_items: 50,
  chart_of_accounts: 30,
  expenses: 50,
  budgets: 50,
  support_tickets: 50,
};

const replaceExistingSeed = process.argv.includes("--replace");

const connectionString = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("Set DATABASE_URL_UNPOOLED or DATABASE_URL before running the seed.");
}

const pool = new Pool({ connectionString });
const client = await pool.connect();

try {
  const seedPath = resolve("db/seeds/001_seed_data.sql");
  const seedSql = await readFile(seedPath, "utf8");
  const statements = seedSql
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.replace(/^--.*$/gm, "").trim())
    .filter(Boolean);

  await client.query("BEGIN");
  try {
    const targetTables = Object.keys(expectedCounts);
    if (replaceExistingSeed) {
      const previousCountSelect = Object.keys(previousSeedCounts)
        .map((table) => `(SELECT COUNT(*)::int FROM public.${table}) AS ${table}`)
        .join(", ");
      const previousActualCounts = (await client.query(`SELECT ${previousCountSelect}`)).rows[0];
      const previousMismatches = Object.entries(previousSeedCounts)
        .filter(([table, expected]) => previousActualCounts[table] !== expected)
        .map(([table, expected]) => `${table}: expected ${expected}, got ${previousActualCounts[table]}`);

      if (previousMismatches.length > 0) {
        throw new Error(
          `Replacement stopped because the database does not match the previous seed: ${previousMismatches.join("; ")}`,
        );
      }

      await client.query(`TRUNCATE TABLE ${targetTables.map((table) => `public.${table}`).join(", ")} RESTART IDENTITY`);
    } else {
      const nonEmptyTables = [];
      for (const table of targetTables) {
        const result = await client.query(`SELECT EXISTS (SELECT 1 FROM public.${table} LIMIT 1) AS has_rows`);
        if (result.rows[0].has_rows) nonEmptyTables.push(table);
      }

      if (nonEmptyTables.length > 0) {
        throw new Error(`Seed stopped because these tables are not empty: ${nonEmptyTables.join(", ")}`);
      }
    }

    for (const statement of statements) {
      if (statement !== "BEGIN" && statement !== "COMMIT") {
        await client.query(statement);
      }
    }

    const countSelect = Object.keys(expectedCounts)
      .map((table) => `(SELECT COUNT(*)::int FROM public.${table}) AS ${table}`)
      .join(", ");
    const actualCounts = (await client.query(`SELECT ${countSelect}`)).rows[0];
    const mismatches = Object.entries(expectedCounts)
      .filter(([table, expected]) => actualCounts[table] !== expected)
      .map(([table, expected]) => `${table}: expected ${expected}, got ${actualCounts[table]}`);

    if (mismatches.length > 0) {
      throw new Error(`Seed row-count check failed: ${mismatches.join("; ")}`);
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }

  const totalRows = Object.values(expectedCounts).reduce((sum, count) => sum + count, 0);
  console.log(`Seeded ${totalRows.toLocaleString("en-US")} rows across ${Object.keys(expectedCounts).length} tables.`);
} finally {
  client.release();
  await pool.end();
}
