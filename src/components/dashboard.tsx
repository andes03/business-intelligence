"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { AlertTriangle, ChevronRight, Compass, Menu, Moon, RotateCcw, Sun } from "lucide-react";
import { startTour } from "./dashboard/tour";
import type { DashboardData } from "@/lib/dashboard-types";
import { MagicBentoScope } from "@/components/ui/magic-bento";
import { monthTick } from "./dashboard/format";
import { Sidebar, VIEWS, sectionValue, type ViewId } from "./dashboard/shell";
import { ViewSkeleton } from "./dashboard/ui";
import { FinanceView } from "./dashboard/views/finance";
import { OperationsView } from "./dashboard/views/operations";
import { OverviewView } from "./dashboard/views/overview";
import { PeopleView } from "./dashboard/views/people";
import { SalesView } from "./dashboard/views/sales";
import type { ViewProps } from "./dashboard/views/shared";

// The mascot reads localStorage and WebGL on first render, so it only runs in the browser.
const MaskotChatButton = dynamic(() => import("../../maskot/MaskotChatButton"), { ssr: false });

const VIEW_COMPONENTS: Record<ViewId, (props: ViewProps) => React.ReactNode> = {
  overview: OverviewView,
  sales: SalesView,
  people: PeopleView,
  finance: FinanceView,
  operations: OperationsView,
};

/* Theme lives on <html data-theme>, set before paint by the inline script in layout.tsx. */
const subscribeTheme = (callback: () => void) => {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== "dashboard-theme") return;
    document.documentElement.dataset.theme = event.newValue === "dark" ? "dark" : "light";
    callback();
  };
  window.addEventListener("dashboard-theme-change", callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("dashboard-theme-change", callback);
    window.removeEventListener("storage", onStorage);
  };
};
const getThemeSnapshot = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
const getServerThemeSnapshot = () => "dark" as const;

/* Everything lives on one page. The URL hash ("#sales/branches") is only a scroll target,
   so a link or reload lands on the right section. */
const firstSection = (view: ViewId) => (VIEWS.find((item) => item.id === view) ?? VIEWS[0]).sections[0].id;
const DEFAULT_ACTIVE = sectionValue(VIEWS[0].id, firstSection(VIEWS[0].id));
const parseHash = (hash: string) => {
  const [viewPart = "", sectionPart] = hash.replace(/^#/, "").split("/");
  const meta = VIEWS.find((item) => item.id === viewPart);
  if (!meta) return null;
  const section = meta.sections.some((item) => item.id === sectionPart) ? sectionPart : undefined;
  return { view: meta.id, section };
};
const scrollToTarget = (view: ViewId, section?: string, smooth = true) => {
  document.getElementById(section ? `${view}-${section}` : `view-${view}`)
    ?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
};

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [navOpen, setNavOpen] = useState(false);
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);
  const [spy, setSpy] = useState(DEFAULT_ACTIVE);
  const spyLock = useRef(0);
  const ready = Boolean(data);
  const spyView = spy.split("/")[0] as ViewId;
  const spyMeta = VIEWS.find((item) => item.id === spyView) ?? VIEWS[0];
  const spySectionLabel = spyMeta.sections.find((item) => item.id === spy.split("/")[1])?.label;

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/dashboard", { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Data could not be loaded.");
        setData(result as DashboardData);
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : "Dashboard data could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [reloadKey]);

  // Deep links: land on the hash target once the panels exist, and follow later hash changes.
  useEffect(() => {
    if (!ready) return;
    const initial = parseHash(window.location.hash);
    if (initial) scrollToTarget(initial.view, initial.section, false);
    const onHash = () => {
      const target = parseHash(window.location.hash);
      if (!target) return;
      spyLock.current = Date.now() + 900;
      setSpy(sectionValue(target.view, target.section ?? firstSection(target.view)));
      scrollToTarget(target.view, target.section);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [ready]);

  // Scroll-spy across the whole page: the menu follows the section under the top of the viewport.
  useEffect(() => {
    if (!ready) return;
    const nodes = [...document.querySelectorAll<HTMLElement>("[data-section][data-view]")];
    const mark = (node: HTMLElement | undefined) => {
      if (node?.dataset.view && node.dataset.section) setSpy(sectionValue(node.dataset.view as ViewId, node.dataset.section));
    };
    const observer = new IntersectionObserver((entries) => {
      if (Date.now() < spyLock.current) return;
      const hit = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      mark(hit?.target as HTMLElement | undefined);
    }, { rootMargin: "-10% 0px -78% 0px" });
    // The last sections can never reach the top band, so the page bottom selects the last one.
    const onScroll = () => {
      if (Date.now() < spyLock.current) return;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) mark(nodes[nodes.length - 1]);
    };
    nodes.forEach((node) => observer.observe(node));
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { observer.disconnect(); window.removeEventListener("scroll", onScroll); };
  }, [ready]);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setNavOpen(false); };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", onKey); };
  }, [navOpen]);

  // Sidebar clicks only scroll; the hash is updated silently so the link stays shareable.
  const navigate = useCallback((next: ViewId, section?: string) => {
    setNavOpen(false);
    setSpy(sectionValue(next, section ?? firstSection(next)));
    spyLock.current = Date.now() + 900; // let the smooth scroll settle before the spy takes over again
    window.history.replaceState(null, "", section ? `#${next}/${section}` : `#${next}`);
    requestAnimationFrame(() => scrollToTarget(next, section));
  }, []);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    try { localStorage.setItem("dashboard-theme", next); } catch { /* storage unavailable */ }
    document.documentElement.dataset.theme = next;
    window.dispatchEvent(new Event("dashboard-theme-change"));
  };


  const tickFormat = useCallback((key: string) => monthTick(key, true), []);
  const viewProps = { tickFormat, goTo: navigate };

  return (
    <div className="app">
      <Sidebar view={spyView} active={spy} onNavigate={navigate} open={navOpen} onClose={() => setNavOpen(false)} />

      <div className="main">
        {/* Sticky app header: where you are and quick actions — always within reach on the long page. */}
        <header className="topbar">
          <button type="button" className="icon-btn menu-btn" onClick={() => setNavOpen(true)} aria-label="Open navigation"><Menu /></button>
          <nav className="crumbs" aria-label="Location">
            <button type="button" className="crumb-link" onClick={() => navigate(spyView)}>{spyMeta.label}</button>
            {spySectionLabel && <><ChevronRight className="crumb-sep" aria-hidden /><b>{spySectionLabel}</b></>}
          </nav>

          <div className="topbar-actions">
            <button className="icon-btn" type="button" onClick={() => void startTour()} disabled={!data}
              aria-label="Start the dashboard tour" title="Tour: a guided explanation of every part of the dashboard">
              <Compass />
            </button>
            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"} title={theme === "light" ? "Dark mode" : "Light mode"}>
              {theme === "light" ? <Moon /> : <Sun />}
            </button>
            <span className="avatar topbar-avatar" title="Admin" aria-label="Admin">AD</span>
          </div>
        </header>

        <main className="content">
          <h1 className="sr-only">AndesCorp Business Dashboard</h1>

          {error && (
            <div className="alert" role="alert">
              <AlertTriangle size={17} />
              <div><strong>Data could not be loaded</strong><span>{error}</span></div>
              <button type="button" className="btn btn-ghost" onClick={() => setReloadKey((key) => key + 1)}><RotateCcw size={14} />Try again</button>
            </div>
          )}

          <MagicBentoScope className={loading && data ? "is-refreshing" : undefined} refreshKey={String(ready)}>
            {data ? (
              <div className="page-sections">
                {VIEWS.map((item) => {
                  const View = VIEW_COMPONENTS[item.id];
                  return (
                    <section key={item.id} id={`view-${item.id}`} className="page-section" aria-labelledby={`view-${item.id}-title`}>
                      <header className="section-head">
                        <h2 id={`view-${item.id}-title`}>{item.title}</h2>
                        <p>{item.description}</p>
                      </header>
                      <View data={data} {...viewProps} />
                    </section>
                  );
                })}
              </div>
            ) : error ? null : <ViewSkeleton />}
          </MagicBentoScope>

          <footer className="footer">
            <span>© 2026 AndesCorp Business Intelligence</span>
            <span>Data refreshed when the page loads</span>
          </footer>
          {data && <div className="sr-only" aria-live="polite">Dashboard updated with {data.kpis.orderCount} orders.</div>}
        </main>
      </div>

      {/* Mascot: clicking it flies it across to the opposite side of the screen. */}
      <MaskotChatButton />
    </div>
  );
}
