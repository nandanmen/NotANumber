/**
 * The wire you can see from the front: in along the top, round the big loop, back
 * out past the edge (x = 48), and round to where it slips behind the sheets.
 */
const WIRE = "M41 3 H11 A7 7 0 0 0 11 17 H50 A5.75 5.75 0 0 0 50 5.5 H48";

/** The small loop on the other side, which only shows as a faint ridge in the paper. */
const HIDDEN_WIRE = "M48 5.5 H22.5 A4.4 4.4 0 0 0 22.5 14.3 H43";

/**
 * A paper clip over the right edge of a figure's sheet, holding it to the note's
 * paper. It's on the side because that's where the two sheets' edges meet. On
 * phones the sheets end at the screen's edge, so the end of the clip does too.
 */
export function PaperClip() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 60 20"
      width="72"
      height="24"
      fill="none"
      className="pointer-events-none absolute top-2 -right-[14.4px] drop-shadow-[0_1px_1px_rgb(0_0_0/0.2)] xl:top-3"
    >
      <path d={HIDDEN_WIRE} stroke="var(--color-gray-4)" strokeWidth="1.75" />
      <path d={WIRE} stroke="var(--color-gray-10)" strokeWidth="2" />
      <path d={WIRE} stroke="var(--color-gray-6)" strokeWidth="0.75" transform="translate(0 -0.35)" />
    </svg>
  );
}
