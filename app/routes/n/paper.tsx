import { type ReactNode, useLayoutEffect, useRef } from "react";
import { cn } from "~/lib/cn";

/** The spacing of the holes and the grid lines. */
const GRID_SIZE = 32;

/** A margin of punched holes, showing the page behind, down the whole sheet. */
function HoleMargin({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("absolute inset-y-0 w-8 -z-10 border-border max-sm:hidden", className)}
      style={{
        backgroundImage:
          "radial-gradient(circle, var(--color-page) 5px, var(--color-border) 5.5px, transparent 6px)",
        backgroundSize: `100% ${GRID_SIZE}px`,
      }}
    />
  );
}

/**
 * A sheet of paper to lay a figure on, after the one under the encryption
 * post's Scrollers: a hole margin on either side, and a line grid between them
 * whose lines across run through the holes. On phones it runs edge to edge,
 * without the hole margins.
 */
export function Paper({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  // Pad the sheet so its height is a whole number of rows, ending on a full
  // hole. The observer measures the content box, which leaves out that padding,
  // so setting it doesn't trigger another measurement.
  useLayoutEffect(() => {
    const paper = ref.current;
    if (!paper) return;
    const observer = new ResizeObserver(([entry]) => {
      const height = entry.contentRect.height;
      const rounded = Math.ceil(height / GRID_SIZE) * GRID_SIZE;
      paper.style.setProperty("--paper-fill", `${(rounded - height) / 2}px`);
    });
    observer.observe(paper);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={cn(
        "relative isolate bg-gray-1 py-(--paper-fill,0px) shadow-[0_1px_3px_rgb(0_0_0/0.06)] sm:px-8",
        className,
      )}
    >
      <HoleMargin className="left-0 border-r" />
      <HoleMargin className="right-0 border-l" />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 sm:inset-x-8"
        style={{
          // A 1px line through the middle of each tile, across and down.
          backgroundImage:
            "linear-gradient(to right, transparent 16px, var(--color-border) 16px 17px, transparent 17px), linear-gradient(to bottom, transparent 16px, var(--color-border) 16px 17px, transparent 17px)",
          backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
          backgroundPosition: "50% 0",
        }}
      />
      <div className="px-5 py-12 sm:px-4 xl:px-8">{children}</div>
    </div>
  );
}
