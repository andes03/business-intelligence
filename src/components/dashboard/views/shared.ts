import type { DashboardData } from "@/lib/dashboard-types";
import type { ViewId } from "../shell";

export type ViewProps = {
  data: DashboardData;
  tickFormat: (key: string) => string;
  goTo: (view: ViewId, section?: string) => void;
};

export const PRIORITY_ORDER = ["urgent", "high", "medium", "low"];

export const byPriority = <T extends { name: string }>(rows: T[]) =>
  [...rows].sort((a, b) => ((PRIORITY_ORDER.indexOf(a.name) + 5) % 5) - ((PRIORITY_ORDER.indexOf(b.name) + 5) % 5));
