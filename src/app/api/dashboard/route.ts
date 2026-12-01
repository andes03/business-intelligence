import { sql } from "@/lib/db";
import { DASHBOARD_QUERY, buildDashboard, parseParams, type DashboardTables } from "@/lib/dashboard-data";

/*
 * The raw tables are cached in memory for a short while: filter changes are computed from the
 * cache instead of re-reading every table, and if the database is briefly unreachable the last
 * good snapshot keeps the dashboard working.
 */
const CACHE_TTL_MS = 5 * 60_000;
let cache: { loadedAt: number; tables: DashboardTables } | null = null;
let pending: Promise<DashboardTables> | null = null;

async function loadTables() {
  if (cache && Date.now() - cache.loadedAt < CACHE_TTL_MS) return cache.tables;
  // Concurrent requests share one database round trip.
  pending ??= (async () => {
    try {
      const [tables] = (await sql.query(DASHBOARD_QUERY)) as DashboardTables[];
      cache = { loadedAt: Date.now(), tables };
      return tables;
    } finally {
      pending = null;
    }
  })();
  try {
    return await pending;
  } catch (error) {
    if (cache) {
      console.warn("Dashboard query failed; serving the last cached snapshot", error);
      return cache.tables;
    }
    throw error;
  }
}

export async function GET(request: Request) {
  const params = parseParams(new URL(request.url).searchParams, new Date().toISOString().slice(0, 10));
  if ("error" in params) {
    return Response.json({ error: params.error }, { status: 400 });
  }

  try {
    return Response.json(buildDashboard(await loadTables(), params));
  } catch (error) {
    console.error("Dashboard data query failed", error);
    return Response.json({ error: "Dashboard data could not be loaded. Check the database connection and try again." }, { status: 500 });
  }
}
