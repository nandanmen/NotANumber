import { type ReactNode, useLayoutEffect, useRef } from "react";
import { cn } from "~/lib/cn";

/** The spacing of the holes. */
const HOLE_SPACING = 32;

/** A margin of punched holes, showing the page behind, down the whole sheet. */
function HoleMargin({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "absolute inset-y-0 w-8 -z-10 max-lg:hidden bg-gray-1 border-border",
        className,
      )}
      style={{
        backgroundImage:
          "radial-gradient(circle, var(--color-page) 5px, var(--color-border) 5.5px, transparent 6px)",
        backgroundSize: `100% ${HOLE_SPACING}px`,
      }}
    />
  );
}

/**
 * The sheet of paper a note is written on, after the one under the encryption
 * post's Scrollers: a hole margin on either side of the text. Below lg there's
 * no room for the margins, so the text sits straight on the page.
 */
export function Paper({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  // Pad the bottom so the sheet ends on a whole hole. The observer measures the
  // content box, which leaves out that padding, so setting it doesn't trigger
  // another measurement.
  useLayoutEffect(() => {
    const paper = ref.current;
    if (!paper) return;
    const observer = new ResizeObserver(([entry]) => {
      const height = entry.contentRect.height;
      const rounded = Math.ceil(height / HOLE_SPACING) * HOLE_SPACING;
      paper.style.setProperty("--paper-fill", `${rounded - height}px`);
    });
    observer.observe(paper);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className="relative isolate lg:px-8 lg:pb-(--paper-fill,0px) lg:bg-gray-1 lg:shadow-[0_1px_3px_rgb(0_0_0/0.06)]"
    >
      <HoleMargin className="left-0 border-r" />
      <HoleMargin className="right-0 border-l" />
      <div className="lg:px-14 lg:py-16">{children}</div>
    </div>
  );
}
