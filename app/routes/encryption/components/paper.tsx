import type { ReactNode } from "react";
import { ScrollerLayoutContext } from "~/components/article/scroller";
import { cn } from "~/lib/cn";
import { TableOfContents } from "./table-of-contents";

/*
  On large screens the article is laid out on four columns:

    hole margin · text · hole margin · figures

  (see the article's grid in route.tsx). Introduction and Paper are subgrids
  of it, so their text and the Scrollers inside share the same columns.
*/

/** Text in the text column: inset from the hole margins on either side. */
export const TEXT_INSET = "lg:mx-14 lg:max-w-[60ch]";

/**
 * The paragraphs before the first Scroller, with the table of contents beside
 * them in the figure column. Sits on the page's background, above the Paper.
 */
export function Introduction({ children }: { children: ReactNode }) {
  return (
    <div
      data-full-width
      className="col-span-full grid grid-cols-subgrid lg:pb-10"
    >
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

/** A hole margin, running the whole height of the Paper. */
function HoleMargin({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("absolute inset-0 -z-10 max-lg:hidden bg-gray-1 border-border", className)}
      style={{
        backgroundImage:
          "radial-gradient(circle, var(--color-page) 5px, var(--color-border) 5.5px, transparent 6px)",
        backgroundSize: "100% 32px",
      }}
    />
  );
}

/**
 * The rest of the article, on a sheet of paper: a hole margin on either side
 * of the text, and a dot grid behind the figures, its rows level with the
 * holes. Scrollers inside lie flat on it.
 */
export function Paper({ children }: { children: ReactNode }) {
  return (
    <div
      data-full-width
      className={cn(
        "relative isolate col-span-full grid grid-cols-subgrid content-start gap-y-6",
        "lg:bg-gray-1 lg:pb-16 lg:shadow-[0_1px_3px_rgb(0_0_0/0.06)]",
        // Text goes in the text column; Scrollers span the text, the hole
        // margin and the figures.
        "[&>*:not([data-full-width],[aria-hidden])]:col-start-2 [&>[data-full-width]]:col-span-full lg:[&>[data-scroller]]:col-[2/-1]",
        "lg:[&>*:not([data-full-width],[aria-hidden])]:mx-14 lg:[&>*:not([data-full-width],[aria-hidden])]:max-w-[60ch]",
        "max-lg:[&>[data-scroller]]:px-5",
      )}
    >
      {/* Absolutely placed between their column lines (both must be given,
          or the box runs on to the Paper's edge), so they take the Paper's
          full height whatever the rows inside. */}
      <HoleMargin className="col-[1/2] border-r" />
      <HoleMargin className="col-[3/4] border-x" />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 col-[4/5] max-lg:hidden"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgb(0 0 0 / 0.14) 1px, transparent 1.5px)",
          // 32px apart both ways, the holes' spacing. Centred across, so a
          // dot column runs down the middle of the figures (which are centred
          // in the column) at any width; from the top down, so the rows stay
          // level with the holes.
          backgroundSize: "32px 32px",
          backgroundPosition: "50% 0",
        }}
      />
      <ScrollerLayoutContext value="inset">{children}</ScrollerLayoutContext>
    </div>
  );
}
