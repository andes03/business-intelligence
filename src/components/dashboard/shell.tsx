"use client";

import {
  AlertTriangle, Banknote, ChartColumn, ChartLine, ChartPie, CreditCard, Headset, ListChecks, Map as MapIcon, MapPin,
  Package, TrendingUp, Truck, UserPlus, Users, UsersRound, Warehouse, X, type LucideIcon,
} from "lucide-react";
import BranchedMenu, { type BranchedMenuItem } from "@/components/ui/branched-menu";

export type ViewId = "overview" | "sales" | "people" | "finance" | "operations";
export type ViewSection = { id: string; label: string; icon: LucideIcon };

/** Each view is a branch of the sidebar menu; its sections are the rows of panels inside it. */
export const VIEWS: { id: ViewId; label: string; title: string; description: string; sections: ViewSection[] }[] = [
  {
    id: "overview", label: "Overview", title: "Business overview",
    description: "A complete picture of AndesCorp performance for the selected period.",
    sections: [
      { id: "trend", label: "Trend & target", icon: ChartLine },
      { id: "regions", label: "Regions & branches", icon: MapIcon },
      { id: "attention", label: "Needs attention", icon: AlertTriangle },
    ],
  },
  {
    id: "sales", label: "Sales", title: "Sales",
    description: "Products, customers, channels and branch performance.",
    sections: [
      { id: "products", label: "Products", icon: Package },
      { id: "channels", label: "Channels & segments", icon: ChartPie },
      { id: "branches", label: "Branches & regions", icon: MapPin },
      { id: "team", label: "Sales team & customers", icon: Users },
    ],
  },
  {
    id: "people", label: "People", title: "People & HR",
    description: "Team composition, attendance, recruitment, payroll and performance.",
    sections: [
      { id: "workforce", label: "Team composition", icon: UsersRound },
      { id: "recruitment", label: "Recruitment", icon: UserPlus },
      { id: "payroll", label: "Payroll, leave & performance", icon: Banknote },
    ],
  },
  {
    id: "finance", label: "Finance", title: "Finance",
    description: "Budgets, expenses, payments and receivables.",
    sections: [
      { id: "cash-flow", label: "Cash flow", icon: TrendingUp },
      { id: "budget", label: "Budget", icon: ChartColumn },
      { id: "collections", label: "Collections", icon: CreditCard },
    ],
  },
  {
    id: "operations", label: "Operations", title: "Operations",
    description: "Warehouses, procurement, suppliers and customer service.",
    sections: [
      { id: "warehouses", label: "Warehouses & POs", icon: Warehouse },
      { id: "suppliers", label: "Suppliers", icon: Truck },
      { id: "service", label: "Customer service", icon: Headset },
      { id: "follow-up", label: "Follow-up", icon: ListChecks },
    ],
  },
];

/** Menu values: a view id for a branch, "view/section" for a leaf. */
export const sectionValue = (view: ViewId, section: string) => `${view}/${section}`;

export function Sidebar({ view, active, onNavigate, open, onClose }: {
  view: ViewId;
  active: string;
  onNavigate: (view: ViewId, section?: string) => void;
  open: boolean;
  onClose: () => void;
}) {
  const items: BranchedMenuItem[] = VIEWS.map((item) => ({
    label: item.label,
    value: item.id,
    children: item.sections.map((section) => ({ value: sectionValue(item.id, section.id), label: section.label, icon: <section.icon /> })),
  }));

  return (
    <>
      <div className={`scrim ${open ? "show" : ""}`} onClick={onClose} aria-hidden />
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Dashboard navigation">
        <div className="brand">
          <span className="brand-mark" aria-hidden><LogoMark /></span>
          <span className="brand-text"><strong>AndesCorp</strong><small>Business Intelligence</small></span>
          <button type="button" className="icon-btn sidebar-close" onClick={onClose} aria-label="Close navigation"><X /></button>
        </div>

        <span className="nav-label">Dashboard</span>
        <div className="sidebar-scroll">
          <BranchedMenu
            className="sidebar-menu"
            items={items}
            active={active}
            forceOpen={VIEWS.findIndex((item) => item.id === view)}
            defaultOpen={VIEWS.map((_, index) => index)}
            selectOnHead
            onSelect={(value) => {
              const [target, section] = value.split("/") as [ViewId, string | undefined];
              onNavigate(target, section);
            }}
            color="var(--ink)"
            accentColor="var(--accent)"
            lineColor="var(--line-2)"
            width={232}
            rowHeight={28}
            indent={38}
            fontSize={13.5}
          />
        </div>

      </aside>
    </>
  );
}

/** AndesCorp monogram: a peaked "A" (a nod to the Andes) beside an open "C". Same drawing as app/icon.svg. */
export function LogoMark({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4.5 23.5 10.5 8.5 16.5 23.5M7 17.6h7" />
      <path d="M27.5 11.6a6.2 6.2 0 1 0 0 8.8" />
    </svg>
  );
}
