import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import nextEnv from "@next/env";
import { Pool } from "@neondatabase/serverless";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const tables = [
  "branches",
  "departments",
  "positions",
  "employees",
  "attendance",
  "leave_requests",
  "payroll",
  "performance_reviews",
  "recruitments",
  "customers",
  "product_categories",
  "suppliers",
  "products",
  "orders",
  "order_items",
  "payments",
  "sales_targets",
  "warehouses",
  "inventory",
  "purchase_orders",
  "purchase_order_items",
  "chart_of_accounts",
  "expenses",
  "budgets",
  "support_tickets",
];

const connectionString = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("Set DATABASE_URL_UNPOOLED or DATABASE_URL before running the migration.");
}

const pool = new Pool({ connectionString });

try {
  const existing = await pool.query(
    `SELECT table_name
       FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name = ANY($1::text[])`,
    [tables],
  );

  if (existing.rows.length > 0) {
    throw new Error(
      `Migration stopped because these target tables already exist: ${existing.rows
        .map(({ table_name }) => table_name)
        .join(", ")}`,
    );
  }

  const migrationPath = resolve("db/migrations/001_initial_schema.sql");
  const migration = await readFile(migrationPath, "utf8");
  const statements = migration
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.trim())
    .filter(Boolean);

  await pool.query("BEGIN");
  try {
    for (const statement of statements) {
      await pool.query(statement);
    }
    await pool.query("COMMIT");
  } catch (error) {
    await pool.query("ROLLBACK");
    throw error;
  }

  console.log(`Created ${tables.length} tables and their foreign keys.`);
} finally {
  await pool.end();
}
