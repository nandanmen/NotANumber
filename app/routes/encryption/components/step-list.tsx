import cn from "clsx";
import { motion } from "motion/react";
import { type ReactNode, useEffect, useId, useState } from "react";
import { Slider } from "~/components/article/slider";
import { SliderPlayButton } from "~/components/article/slider-play-button";

// The slider's lines between one step and the next: it draws every fifth taller.
const NOTCHES_PER_STEP = 5;

/**
 * An ordered list of steps over a ruler that fills as far as the current
 * step. Hovering or clicking a step jumps to it, and the button beside the
 * ruler plays through them. Step 0 is before the first, and what the first
 * step goes back to once it's neither playing nor under the mouse.
 */
export function StepList({
  items,
  step,
  playing,
  duration,
  disabled,
  onSelect,
  onToggle,
  onCover,
}: {
  items: ReactNode[];
  step: number;
  playing: boolean;
  /** How long each step lasts while playing, in milliseconds. */
  duration: number;
  disabled?: boolean;
  onSelect: (step: number) => void;
  /** Stops, or plays from the step given. */
  onToggle: (from: number) => void;
  /**
   * Told how many steps the ruler covers, which is what there is to show: at
   * the start of a step, the end of the one before.
   */
  onCover?: (covered: number) => void;
}) {
  const notches = items.length * NOTCHES_PER_STEP;
  // Each list's highlight is its own, to travel among its own steps.
  const highlight = useId();
  // Whether playback ran out on the last step, which leaves the ruler full.
  const [finished, setFinished] = useState(false);
  const [last, setLast] = useState({ step, playing });
  if (last.step !== step || last.playing !== playing) {
    setLast({ step, playing });
    if (last.playing !== playing) setFinished(!playing && step === items.length && last.step === step);
  }
  // From the step the ruler rests at, or over again once it's run out.
  const toggle = () => {
    // Stopped by hand rather than run out.
    if (playing) setLast({ step, playing: false });
    onToggle(step === 0 || finished ? 1 : step);
  };
  const select = (number: number) => {
    setFinished(false);
    // Chosen, not run out, even if this is what stops playback.
    setLast({ step, playing: false });
    onSelect(number);
  };
  // Playback starts a couple of frames late, so that the ruler first snaps to
  // where the step starts, as when playing again from the end.
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setStarted(true));
    });
    return () => {
      cancelAnimationFrame(frame);
      setStarted(false);
    };
  }, [playing]);
  const gliding = playing && started;
  // How many steps the ruler has covered: up to where the current one starts,
  // or through it once it plays.
  const covered = gliding || finished ? step : Math.max(step - 1, 0);
  useEffect(() => onCover?.(covered), [covered, onCover]);
  // The step whose stretch of the ruler starts at, or holds, a value.
  const stepAt = (value: number) => Math.min(Math.floor(value / NOTCHES_PER_STEP) + 1, items.length);
  return (
    <div className="grid gap-y-3">
      {/* The highlight lies under every row, so it passes behind their text. */}
      <ol className="relative isolate">
        {items.map((item, index) => {
          const number = index + 1;
          return (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: the steps never reorder
              key={index}
              aria-current={number === step ? "step" : undefined}
              className={cn(
                "relative grid grid-cols-[1rem_minmax(0,1fr)] gap-x-2 py-3 not-first:border-t border-border",
                !disabled && "cursor-pointer",
              )}
              onClick={() => select(number)}
              onPointerEnter={(e) => e.pointerType === "mouse" && select(number)}
              onPointerLeave={(e) => e.pointerType === "mouse" && number === 1 && !playing && select(0)}
            >
              {/* Past the text on both sides, so the text stays on its edge.
                  It slides over from the step before. */}
              {number === step && (
                <motion.span
                  layoutId={highlight}
                  aria-hidden="true"
                  className="absolute -inset-x-3 inset-y-1.5 -z-10 bg-gray-3"
                  // Set here for motion to keep it round while resizing.
                  style={{ borderRadius: 3 }}
                  transition={{ type: "spring", duration: 0.3, bounce: 0 }}
                />
              )}
              <span className={cn("tabular-nums", number === step ? "text-gray-12" : "text-gray-10")}>
                {number}.
              </span>
              <div>{item}</div>
            </li>
          );
        })}
      </ol>
      {/* Back to rest once the mouse leaves it on the first step. */}
      <div onPointerLeave={(e) => e.pointerType === "mouse" && step === 1 && !playing && !e.buttons && select(0)}>
        <Slider
          variant="boxed"
          label="Step"
          hideLabel
          disabled={disabled}
          value={covered * NOTCHES_PER_STEP}
          max={items.length * NOTCHES_PER_STEP}
          step={NOTCHES_PER_STEP}
          glide={gliding ? duration : undefined}
          format={stepAt}
          tickLabel={(tick) =>
            tick < items.length * NOTCHES_PER_STEP && (
              <span className={cn(stepAt(tick) === step && "font-medium text-gray-12")}>{stepAt(tick)}</span>
            )
          }
          onChange={(value) => {
            if (playing) toggle();
            select(stepAt(value));
            // All the way along covers the last step.
            setFinished(value === items.length * NOTCHES_PER_STEP);
          }}
          action={
            <SliderPlayButton
              playing={playing}
              disabled={disabled}
              onToggle={() => {
                toggle();
                // Stopped on the first step, with the mouse on the button.
                if (playing && step === 1) select(0);
              }}
            />
          }
        />
      </div>
    </div>
  );
}
