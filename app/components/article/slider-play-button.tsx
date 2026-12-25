/**
 * A secondary button drawn like the boxed slider: a white box the ruler's
 * height, with crop marks running past its corners.
 */
export function SliderPlayButton({
  playing = false,
  disabled = false,
  onToggle,
}: {
  playing?: boolean;
  disabled?: boolean;
  onToggle?: () => void;
}) {
  return (
    // The margin centres it on the ruler, which starts 4px down its row.
    <div
      className={`crop-marks mt-1 ${disabled ? "[--crop-mark-color:var(--color-gray-10)]" : "[--crop-mark-color:var(--color-gray-12)]"}`}
    >
      <button
        type="button"
        aria-label={playing ? "Stop" : "Play"}
        disabled={disabled}
        onClick={onToggle}
        className="grid size-8 place-items-center bg-surface text-gray-12 cursor-pointer hover:bg-gray-3 disabled:text-gray-10 disabled:cursor-not-allowed disabled:hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-8"
      >
        <svg
          viewBox="0 0 16 16"
          // The triangle sits right of centre in its viewBox; the square doesn't.
          className={`size-3.5 fill-current ${playing ? "" : "-translate-x-px"}`}
          aria-hidden="true"
        >
          {playing ? (
            <rect x="3.5" y="3.5" width="9" height="9" rx="1.5" />
          ) : (
            <path d="M5 3.2v9.6a.8.8 0 0 0 1.2.7l7.6-4.8a.8.8 0 0 0 0-1.4L6.2 2.5A.8.8 0 0 0 5 3.2Z" />
          )}
        </svg>
      </button>
    </div>
  );
}
