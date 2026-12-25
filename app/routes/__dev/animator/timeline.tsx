import { curveOf, describeEasing, durationOf } from "./easing";
import type { Track } from "./types";

/** The shortest axis, so a transition of instant changes still has one. */
const MIN_SPAN = 0.2;

const ms = (seconds: number) => `${Math.round(seconds * 1000)}ms`;

/** The transition's changes against time, one row each. */
export function Timeline({
  title,
  trigger,
  tracks,
  replaying,
  onReplay,
  onClose,
}: {
  title: string;
  trigger: string;
  tracks: Track[];
  /** Changes each time the transition starts playing, restarting the playhead. */
  replaying: number | null;
  onReplay: () => void;
  onClose: () => void;
}) {
  const rows = tracks.map((track) => ({
    ...track,
    delay: track.delay ?? 0,
    duration: durationOf(track.easing),
  }));
  const total = Math.max(0, ...rows.map((row) => row.delay + row.duration));
  // Rounded up to the next 100ms.
  const span = Math.ceil(Math.max(total, MIN_SPAN) * 10) / 10;
  const at = (seconds: number) => `${(seconds / span) * 100}%`;
  const marks = Array.from(
    { length: Math.round(span * 10) + 1 },
    (_, i) => i / 10,
  );
  const columns = "grid grid-cols-[minmax(0,22rem)_1fr_13rem] gap-x-4";

  return (
    <section
      aria-label="Timeline"
      className="max-h-[40vh] overflow-auto border-t border-gray-6 bg-page px-5 pb-4 text-sm"
    >
      <header className="sticky top-0 z-10 flex items-center gap-x-4 bg-page py-3">
        <h2 className="font-medium whitespace-nowrap">{title}</h2>
        <p className="min-w-0 flex-1 text-gray-11">{trigger}</p>
        <span className="font-mono text-xs tabular-nums whitespace-nowrap">
          {total ? ms(total) : "instant"}
        </span>
        <button
          type="button"
          className="h-7 rounded bg-gray-12 px-3 text-gray-1 cursor-pointer"
          onClick={onReplay}
        >
          Replay
        </button>
        <button
          type="button"
          className="h-7 rounded px-2 hover:bg-gray-4 cursor-pointer"
          onClick={onClose}
        >
          Close
        </button>
      </header>
      <div className={`${columns} font-mono text-[11px] text-gray-10`}>
        <span />
        <div className="relative h-4">
          {marks.map((mark) => (
            <span
              key={mark}
              className="absolute -translate-x-1/2 whitespace-nowrap"
              style={{ left: at(mark) }}
            >
              {ms(mark)}
            </span>
          ))}
        </div>
        <span />
      </div>
      <div className="relative">
        <ul>
          {rows.map((row) => (
            <li
              key={`${row.target}-${row.change}`}
              className={`${columns} items-center border-t border-gray-6 py-1`}
            >
              <div
                className="min-w-0 truncate"
                title={`${row.target}: ${row.change}`}
              >
                <span className="font-medium">{row.target}</span>{" "}
                <span className="text-gray-11">{row.change}</span>
              </div>
              <div className="relative h-6">
                {row.easing.type === "instant" ? (
                  <span
                    className="absolute top-1/2 size-2.5 -translate-1/2 rotate-45 bg-gray-12"
                    style={{ left: at(row.delay) }}
                  />
                ) : (
                  <div
                    className="absolute inset-y-0 rounded-sm bg-blue-4 inset-ring inset-ring-blue-8"
                    style={{ left: at(row.delay), width: at(row.duration) }}
                    title={`${ms(row.delay)} to ${ms(row.delay + row.duration)}`}
                  >
                    {/* The easing's curve, with room above for overshoot. */}
                    <svg
                      aria-hidden="true"
                      className="size-full"
                      viewBox="0 0 39 1.3"
                      preserveAspectRatio="none"
                    >
                      <polyline
                        points={curveOf(row.easing)
                          .map((progress, i) => `${i},${1.2 - progress}`)
                          .join(" ")}
                        className="fill-none stroke-blue-11"
                        strokeWidth={1}
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                  </div>
                )}
              </div>
              <div className="font-mono text-[11px] leading-tight text-gray-11">
                <div>{describeEasing(row.easing)}</div>
                <div className="tabular-nums">
                  {row.delay ? `+${ms(row.delay)} ` : ""}
                  {row.duration ? ms(row.duration) : ""}
                </div>
              </div>
            </li>
          ))}
        </ul>
        {replaying !== null && (
          <div
            aria-hidden="true"
            className={`${columns} pointer-events-none absolute inset-0`}
          >
            <span />
            <div className="relative">
              <span
                key={replaying}
                ref={(element) => {
                  element?.animate([{ left: "0%" }, { left: at(total) }], {
                    duration: total * 1000,
                    fill: "forwards",
                  });
                }}
                className="absolute inset-y-0 w-px bg-red-9"
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
