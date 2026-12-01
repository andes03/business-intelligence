import type { ReactNode } from "react";
import { VIEWS, type ViewId } from "../shell";

/**
 * A numbered section of a view — "01 Tren & target ———— note" — followed by its row of
 * panels. Its id is the scroll target of the matching Branched Menu item in the sidebar.
 */
export function Row({ view, section, aside, grid = true, children }: {
  view: ViewId;
  section: string;
  aside?: ReactNode;
  /** false when the children bring their own layout (e.g. a ruled strip). */
  grid?: boolean;
  children: ReactNode;
}) {
  const sections = VIEWS.find((item) => item.id === view)?.sections ?? [];
  const index = Math.max(0, sections.findIndex((item) => item.id === section));
  const title = sections[index]?.label ?? section;
  return (
    <section id={`${view}-${section}`} data-view={view} data-section={section} className="row" aria-labelledby={`${view}-${section}-title`}>
      <header className="row-head">
        <span className="row-index">{String(index + 1).padStart(2, "0")}</span>
        <h3 id={`${view}-${section}-title`}>{title}</h3>
        <span className="row-rule" aria-hidden />
        {aside && <span className="row-aside">{aside}</span>}
      </header>
      {grid ? <div className="bento">{children}</div> : children}
    </section>
  );
}
