import {
  Children,
  type ComponentProps,
  createContext,
  Fragment,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useRef,
} from "react";
import {
  Scroller,
  ScrollerLayoutContext,
} from "~/components/article/scroller";
import { cn } from "~/lib/cn";
import { TableOfContents } from "./table-of-contents";

/*
  On large screens the article is laid out on four columns:

    hole margin · text · hole margin · figures

  (see the article's grid in route.tsx). Introduction and Paper are subgrids
  of it, so their text and the Scrollers inside share the same columns.
  Text outside them goes in the text column, on the page's background.
*/

/** Text in the text column: inset from the hole margins on either side. */
export const TEXT_INSET = "lg:mx-14 lg:max-w-[60ch]";

/**
 * The paragraphs before the first Scroller, with the table of contents beside
 * them in the figure column. Sits on the page's background.
 */
export function Introduction({ children }: { children: ReactNode }) {
  return (
    <div data-full-width className="col-span-full grid grid-cols-subgrid">
      <div className={cn("col-start-2 grid gap-y-6", TEXT_INSET)}>
        {children}
      </div>
      {/* -ml-px puts its border on the line of the hole margin's below. */}
      <div className="max-lg:hidden col-start-4 row-start-1 -ml-px">
        <TableOfContents selector="#encryption-article" />
      </div>
    </div>
  );
}

/**
 * A hole margin, running the whole height of the Paper. Its holes are a layer
 * of their own, above the sheet's contents, so a line across the margin passes
 * under them.
 */
export function HoleMargin({ className }: { className: string }) {
  return (
    <>
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-0 -z-10 max-lg:hidden bg-gray-1 border-border",
          className,
        )}
      />
      <div
        aria-hidden="true"
        // The same borders, unseen, so the holes are placed as before.
        className={cn(
          "pointer-events-none absolute inset-0 max-lg:hidden",
          className,
          "border-transparent",
        )}
        style={{
          backgroundImage:
            "radial-gradient(circle, var(--color-page) 5px, var(--color-border) 5.5px, transparent 6px)",
          backgroundSize: "100% 32px",
        }}
      />
    </>
  );
}

/** The spacing of the holes and the grid lines. */
export const GRID_SIZE = 32;

/** The line grid behind a sheet's figures. */
export const GRID_STYLE = {
  backgroundImage:
    // A 1px line through the middle of each tile, across and down.
    "linear-gradient(to right, transparent 16px, var(--color-border) 16px 17px, transparent 17px), linear-gradient(to bottom, transparent 16px, var(--color-border) 16px 17px, transparent 17px)",
  // 32px apart both ways, the holes' spacing. Centred across, so a
  // line runs down the middle of the figures (which are centred in
  // the column) at any width; from the top down, so the lines across
  // run through the holes.
  backgroundSize: "32px 32px",
  backgroundPosition: "50% 0",
};

/**
 * A sheet of paper under a Scroller: a hole margin on either side of its
 * text, and a line grid behind its figures, its lines across running
 * through the holes. The Scroller lies flat on it.
 */
export function Paper({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  // Pad the bottom so the sheet's height is a whole number of rows of the
  // grid, ending on a full row of holes and grid. The observer measures the
  // content box, which leaves out that padding, so setting it doesn't
  // trigger another measurement.
  useLayoutEffect(() => {
    const paper = ref.current;
    if (!paper) return;
    const observer = new ResizeObserver(([entry]) => {
      const height = entry.contentRect.height;
      const rounded = Math.ceil(height / GRID_SIZE) * GRID_SIZE;
      paper.style.setProperty("--paper-fill", `${rounded - height}px`);
    });
    observer.observe(paper);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-full-width
      data-paper
      className={cn(
        // No row gap, so a group's Scrollers and dividers meet.
        "relative isolate col-span-full grid grid-cols-subgrid gap-y-0 my-6 lg:my-10",
        // Sheets one after another sit 8px apart: no margin between them,
        // and the second pulled up over 16px of the article's 24px row gap.
        "lg:[&:has(+[data-paper])]:mb-0 lg:[[data-paper]+&]:-mt-4",
        "lg:bg-gray-1 lg:shadow-[0_1px_3px_rgb(0_0_0/0.06)] lg:pb-(--paper-fill,0px)",
        // The Scroller spans the text, the hole margin and the figures.
        "[&>[data-scroller]]:col-span-full lg:[&>[data-scroller]]:col-[2/-1] max-lg:[&>[data-scroller]]:px-5",
      )}
    >
      {/* Absolutely placed between their column lines (both must be given,
          or the box runs on to the Paper's edge), so they take the Paper's
          full height whatever the rows inside. */}
      <HoleMargin className="col-[1/2] border-r" />
      <HoleMargin className="col-[3/4] border-x" />
      <div
        aria-hidden="true"
        data-paper-grid
        className="absolute inset-0 -z-10 col-[4/5] max-lg:hidden"
        style={GRID_STYLE}
      />
      <ScrollerLayoutContext value="inset">{children}</ScrollerLayoutContext>
    </div>
  );
}

/** Whether the surrounding sheet is a ScrollerGroup's. */
const GroupContext = createContext(false);

/** A Scroller on its own sheet of paper, or on its group's. */
export function PaperScroller(props: ComponentProps<typeof Scroller>) {
  const grouped = useContext(GroupContext);
  const scroller = <Scroller {...props} />;
  return grouped ? scroller : <Paper>{scroller}</Paper>;
}

/**
 * The line between a group's Scrollers. On large screens it stops at the
 * figures' grid, and lies level with one of its lines.
 */
function GroupDivider() {
  const ref = useRef<HTMLHRElement>(null);

  // Space the line down onto the next of the grid's lines. It takes no height
  // itself.
  useLayoutEffect(() => {
    const divider = ref.current;
    const above = divider?.previousElementSibling;
    const sheet = divider?.parentElement;
    if (!divider || !above || !sheet) return;
    const observer = new ResizeObserver(() => {
      const top =
        above.getBoundingClientRect().bottom - sheet.getBoundingClientRect().top;
      // The grid's lines are half a cell down from each row.
      const line =
        Math.ceil((top - GRID_SIZE / 2) / GRID_SIZE) * GRID_SIZE + GRID_SIZE / 2;
      divider.style.setProperty("--divider-fill", `${line - top}px`);
    });
    // The sheet too, for changes higher up that move the Scroller above.
    observer.observe(above);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, []);

  return (
    <hr
      ref={ref}
      className="col-span-full w-full h-px border-0 bg-border max-lg:my-12 lg:col-[1/4] lg:mt-(--divider-fill,0px) lg:-mb-px"
    />
  );
}

/**
 * Scrollers sharing one sheet of paper, each with its own figure, with a solid
 * line between them where separate sheets would have a gap.
 */
export function ScrollerGroup({ children }: { children: ReactNode }) {
  return (
    <Paper>
      <GroupContext value>
        {Children.toArray(children).map((child, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the Scrollers never reorder
          <Fragment key={index}>
            {index > 0 && (
              <GroupDivider />
            )}
            {child}
          </Fragment>
        ))}
      </GroupContext>
    </Paper>
  );
}
