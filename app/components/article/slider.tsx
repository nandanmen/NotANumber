import { Slider as BaseSlider } from "@base-ui/react/slider";
import type { ReactNode } from "react";

/** A ruler: a line for every step, the value below the handle while in use. */
export function Slider({
  label,
  variant = "default",
  value,
  min = 0,
  max = 100,
  disabled = false,
  highlighted = false,
  action,
  step = 1,
  hideLabel = false,
  format = (value) => value,
  tickLabel = (tick) => tick,
  glide,
  onChange,
}: {
  label: string;
  /** Keeps the label for screen readers only. */
  hideLabel?: boolean;
  /** How far the handle moves at a time. The lines stay one apart. */
  step?: number;
  /** What the value badge says. */
  format?: (value: number) => ReactNode;
  /** What goes under each fifth line. */
  tickLabel?: (tick: number) => ReactNode;
  /** Makes the handle travel to a new value evenly, over this many ms. */
  glide?: number;
  /** "boxed" frames the ruler, with the chosen span outlined inside it. */
  variant?: "default" | "boxed";
  /** A button beside the slider, such as play. */
  action?: ReactNode;
  /** Turns the value badge blue, e.g. once the right shift is found. */
  highlighted?: boolean;
  value: number;
  /** Off until its section is the one the figure shows. */
  disabled?: boolean;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}) {
  const percent = `${((value - min) / (max - min)) * 100}%`;
  const ticks = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  // Where a value falls along the track.
  const at = (tick: number) => `${((tick - min) / (max - min)) * 100}%`;

  const boxed = variant === "boxed";
  const travel =
    glide === undefined
      ? undefined
      : {
          transition: ["width", "inset-inline-start", "clip-path"]
            .map((property) => `${property} ${glide}ms linear`)
            .join(", "),
        };

  // How a line is drawn: taller at every fifth.
  const tickSize = (tick: number) =>
    tick % 5 === 0 ? `w-0.5 ${boxed ? "h-4.5" : "h-6"}` : `w-px ${boxed ? "h-2.5" : "h-3"}`;
  // In the box, its sides stand in for the two end lines.
  const isEdge = (tick: number) => boxed && (tick === min || tick === max);

  return (
    <BaseSlider.Root
      value={value}
      onValueChange={(next) => onChange(next as number)}
      min={min}
      max={max}
      disabled={disabled}
      step={step}
      className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-0.5 transition-opacity data-[disabled]:opacity-50"
    >
      <BaseSlider.Label className={hideLabel ? "sr-only" : "col-span-2 text-sm text-gray-11"}>
        {label}
      </BaseSlider.Label>
      {/* Room below the ruler for the numbers, and the value over them. */}
      <BaseSlider.Control
        className={`group/control px-px pt-1 pb-6 touch-none select-none cursor-pointer in-data-[disabled]:cursor-not-allowed ${action ? "" : "col-span-2"}`}
      >
        <BaseSlider.Track className="relative h-8 text-sm tabular-nums">
          {boxed && (
            <div className="absolute inset-0">
              <div className="crop-marks h-full bg-surface [--crop-mark-color:var(--color-gray-12)]" />
            </div>
          )}
          {/* The span chosen so far. In the box it has crop marks of its own,
              in its color, over the box's. None while it's empty, which would
              leave stubs behind. */}
          {/* Clipped at the handle, so the marks don't run on past it. */}
          <div
            className="absolute inset-y-0 left-0 [clip-path:inset(-4px_0_-4px_-4px)]"
            style={{ width: percent, ...travel }}
          >
            <div
              className={`h-full ${disabled ? "bg-gray-9/25" : "bg-blue-9/25"} ${boxed && value > min ? `crop-marks ${disabled ? "[--crop-mark-color:var(--color-gray-10)]" : "[--crop-mark-color:var(--color-blue-9)]"}` : ""}`}
            />
          </div>
          {/* A line for every step, taller and darker at every fifth. */}
          {ticks.map((tick) => {
            const major = tick % 5 === 0;
            const color = major ? "bg-gray-9" : "bg-gray-8";
            return (
              <span
                key={tick}
                aria-hidden="true"
                className={`absolute top-1/2 -translate-1/2 rounded-full ${tickSize(tick)} ${isEdge(tick) ? "bg-transparent" : color}`}
                style={{ left: at(tick) }}
              >
                {major && (
                  <span
                    className={`absolute top-full ${tick === min ? "left-0" : tick === max ? "right-0" : "left-1/2 -translate-x-1/2"} text-gray-11 ${boxed ? "pt-[13px]" : "pt-2.5"}`}
                  >
                    {tickLabel(tick)}
                  </span>
                )}
              </span>
            );
          })}
          {/* The lines again in blue, over the gray ones, showing only as far as
              the handle: they turn as it passes, however long it takes. */}
          {!disabled && (
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{ clipPath: `inset(0 calc(100% - ${percent}) 0 -4px)`, ...travel }}
            >
              {ticks.map((tick) => (
                <span
                  key={tick}
                  className={`absolute top-1/2 -translate-1/2 rounded-full ${tickSize(tick)} ${isEdge(tick) ? "bg-transparent" : "bg-blue-8"}`}
                  style={{ left: at(tick) }}
                />
              ))}
            </div>
          )}
          <BaseSlider.Thumb
            aria-label={label}
            style={travel}
            className={`group flex w-6 justify-center rounded-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blue-8 h-10`}
          >
            <span
              className={`h-full w-[3px] rounded-full ${disabled ? "bg-gray-10" : "bg-blue-9"}`}
            />
            <span
              className={`absolute top-full opacity-0 transition-opacity duration-150 pointer-events-none group-hover/control:opacity-100 group-data-[disabled]/control:opacity-0! group-data-[dragging]:opacity-100 group-has-[:focus-visible]:opacity-100 min-w-7 rounded px-1.5 py-0.5 text-center font-medium shadow-sm ${highlighted ? "bg-blue-9 text-white" : "bg-gray-12 text-gray-1"}`}
            >
              {format(value)}
            </span>
          </BaseSlider.Thumb>
        </BaseSlider.Track>
      </BaseSlider.Control>
      {/* Centred on the ruler, not on the numbers below it. */}
      {action && <div className="self-start">{action}</div>}
    </BaseSlider.Root>
  );
}
