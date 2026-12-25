import type { ReactNode } from "react";
import { GRID_STYLE, HoleMargin } from "~/routes/encryption/components/paper";

/**
 * A small copy of a Scroller on its sheet of paper: hole margin, text, hole
 * margin, figure. `children` is the control being shown, in the text
 * column, between the post's own words; the figure is an outline of its wheel.
 */
export function ScrollerMock({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate grid h-full lg:grid-cols-[24px_minmax(0,1fr)_24px_minmax(0,1fr)] bg-gray-1 shadow-[0_1px_3px_rgb(0_0_0/0.06)]">
      <HoleMargin className="col-[1/2] row-start-1 border-r" />
      <HoleMargin className="col-[3/4] row-start-1 border-x" />

      <div className="row-start-1 lg:col-start-2 grid content-center gap-y-6 overflow-y-auto px-5 py-8 text-base leading-relaxed">
        <div className="grid gap-y-4">
          <h3 className="text-2xl font-medium">Caesar cipher</h3>
          <p>
            A Caesar cipher works by shifting each letter in the text a fixed
            number of positions along the alphabet, looping back around to A
            once it passes Z.
          </p>
          <p>
            Here, we're shifting each letter by two spaces such that A is
            encoded as C, B is encoded as D, C as E, and so on until Z, which
            gets encoded as B.
          </p>
        </div>
        {children}
        <p>
          In this cipher, the{" "}
          <strong className="font-medium">secret key</strong>
          —the value needed to decode the message—is the amount the alphabet is
          shifted by. Here, that's 2.
        </p>
      </div>

      <div
        aria-hidden="true"
        className="relative max-lg:hidden col-start-4 row-start-1 flex items-center justify-center p-6"
        style={GRID_STYLE}
      >
        {/* The cipher wheel, in outline. */}
        <svg
          viewBox="0 0 100 100"
          className="w-full max-w-56 fill-none stroke-gray-12"
        >
          {[46, 36, 24].map((r) => (
            <circle
              key={r}
              cx={50}
              cy={50}
              r={r}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <line
            x1={50}
            y1={50}
            x2={50}
            y2={4}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          <circle cx={50} cy={4} r={4} className="fill-gray-12" />
          <circle cx={50} cy={50} r={1.5} className="fill-gray-12" />
        </svg>
      </div>
    </div>
  );
}
