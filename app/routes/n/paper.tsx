import { type ReactNode, useLayoutEffect, useRef } from "react";
import { cn } from "~/lib/cn";

/** The spacing of the holes. */
const HOLE_SPACING = 32;

/** A margin of punched holes, showing the page behind, down the whole sheet. */
function HoleMargin({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("absolute inset-y-0 w-8 -z-10 border-border max-sm:hidden", className)}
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
 * post's Scrollers, with a hole margin on either side. On phones it runs edge to
 * edge, without the hole margins.
 */
export function Paper({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  // Pad the sheet so its height is a whole number of holes. The observer
  // measures the content box, which leaves out that padding, so setting it
  // doesn't trigger another measurement. It goes at the bottom, so it doesn't
  // move the text.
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
      className="relative isolate bg-gray-1 pb-(--paper-fill,0px) shadow-[0_1px_3px_rgb(0_0_0/0.06)] sm:px-8"
    >
      <HoleMargin className="left-0 border-r" />
      <HoleMargin className="right-0 border-l" />
      <div className="px-5 py-12 sm:px-8 sm:py-16 lg:px-5 lg:pt-[75px] xl:px-8">{children}</div>
    </div>
  );
}
