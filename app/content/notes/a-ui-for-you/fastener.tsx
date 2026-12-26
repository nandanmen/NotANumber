import { cn } from "~/lib/cn";

/** Where the sheet's edge is in the drawing: touching the inside of the clip's bend. */
const EDGE = 54.75;

/** In along the top, round the big loop, and back out to the middle of the bend. */
const FRONT = "M43 3 H11 A7 7 0 0 0 11 17 H50 A5.75 5.75 0 0 0 55.75 11.25";

/** The rest of the bend, on its way behind the sheets. */
const BACK = "M55.75 11.25 A5.75 5.75 0 0 0 50 5.5";

function Wire({ d }: { d: string }) {
  return (
    <>
      <path d={d} stroke="var(--color-gray-10)" strokeWidth="2" />
      <path d={d} stroke="var(--color-gray-6)" strokeWidth="0.75" transform="translate(0 -0.35)" />
    </>
  );
}

/** A number from 0 to 1 that looks random, but is always the same for the same text. */
function random(seed: string) {
  let hash = 0x811c9dc5;
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  return ((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32;
}

/** Staples are shorter, so they can tilt further. */
const MAX_STAPLE_TILT = 20;

/** The most a clip tilts either way, in degrees. More would touch the mocks. */
const MAX_TILT = 6;

/**
 * What holds a figure's sheet to the note's paper: a paper clip where the sheet has
 * room to hang over the paper's edges, or a staple where the paper fills the screen
 * and there's no edge to clip.
 *
 * The seed picks the side and the tilt, so each one looks placed by hand but is the
 * same on the server and in the browser.
 */
export function Fastener({ seed }: { seed: string }) {
  const onLeft = random(`${seed} side`) < 0.5;
  const tilt = random(`${seed} tilt`) * 2 - 1;

  // 47.5rem fits the paper (60ch + 8rem), the sheet's 8px overhang and the end of the
  // clip, on both sides.
  return (
    <>
      <PaperClip onLeft={onLeft} tilt={tilt * MAX_TILT} className="max-[47.5rem]:hidden" />
      <Staple onLeft={onLeft} tilt={tilt * MAX_STAPLE_TILT} className="min-[47.5rem]:hidden" />
    </>
  );
}

interface FastenerProps {
  onLeft: boolean;
  /** In degrees. */
  tilt: number;
  className: string;
}

/**
 * Pushed all the way onto the edge of the sheet. It's on a side because that's where
 * the two sheets' edges meet. Only the parts in front of the sheets, or past their
 * edge, show.
 */
function PaperClip({ onLeft, tilt, className }: FastenerProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${EDGE + 5} 20`}
      height="24"
      fill="none"
      // 6px past the edge: the 5 units to the right of it, at 1.2px each.
      className={cn(
        "pointer-events-none absolute top-2 overflow-visible drop-shadow-[0_1px_1px_rgb(0_0_0/0.2)] lg:top-3",
        onLeft ? "-left-1.5 -scale-x-100" : "-right-1.5",
        className,
      )}
    >
      {/* Turned about the point where the bend meets the sheet's edge, so it stays flush. */}
      <g transform={`rotate(${tilt.toFixed(1)} ${EDGE} 11.25)`}>
        {/* A nested svg cuts off what's outside it: here, what's behind the sheet. */}
        <svg aria-hidden="true" x={EDGE} width="5" height="20" viewBox={`${EDGE} 0 5 20`}>
          <Wire d={BACK} />
        </svg>
        <Wire d={FRONT} />
      </g>
    </svg>
  );
}

/** In a top corner of the sheet: the wire on top, going through the paper at either end. */
function Staple({ onLeft, tilt, className }: FastenerProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 8"
      width="28"
      height="8"
      fill="none"
      className={cn(
        "pointer-events-none absolute top-4 overflow-visible drop-shadow-[0_1px_1px_rgb(0_0_0/0.25)]",
        onLeft ? "left-4 sm:left-6" : "right-4 sm:right-6",
        className,
      )}
      style={{ rotate: `${tilt.toFixed(1)}deg` }}
    >
      <ellipse cx="2.75" cy="4.25" rx="1.25" ry="1.5" fill="var(--color-gray-12)" />
      <ellipse cx="25.25" cy="4.25" rx="1.25" ry="1.5" fill="var(--color-gray-12)" />
      <Wire d="M3 4 H25" />
    </svg>
  );
}
