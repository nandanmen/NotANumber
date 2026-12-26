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
 * ruler plays through them. Each step's number marks where the ruler is once
 * it's done. Step 0, unnumbered, is before the first.
 *
 * A step chosen by the mouse lasts only while it's over the list.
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
  /** Stops, or plays the step given and those after it. */
  onToggle: (from: number) => void;
  /**
   * Told how many steps the ruler covers, which is what there is to show: the
   * current one, but for the moment before playback sets off towards it.
   */
  onCover?: (covered: number) => void;
}) {
  // Each list's highlight is its own, to travel among its own steps.
  const highlight = useId();
  // Whether playback has run out on the last step, which then loses its
  // highlight until a step is chosen again.
  const [done, setDone] = useState(false);
  const [wasPlaying, setWasPlaying] = useState(playing);
  if (wasPlaying !== playing) {
    setWasPlaying(playing);
    setDone(!playing && step === items.length);
  }
  const choose = (number: number) => {
    setDone(false);
    onSelect(number);
  };
  // On to the next step, or over again from the last.
  const toggle = () => onToggle(step >= items.length ? 1 : step + 1);
  // Playback starts a couple of frames late, so that the ruler first snaps to
  // where the step sets off from, as when playing again from the end.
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
  const covered = playing && !started ? Math.max(step - 1, 0) : step;
  useEffect(() => onCover?.(covered), [covered, onCover]);
  return (
    <div className="grid gap-y-3">
      {/* The highlight lies under every row, so it passes behind their text. */}
      {/* Back to rest once the mouse leaves the steps, unless playing. */}
      <ol
        className="relative isolate"
        onPointerLeave={(e) => e.pointerType === "mouse" && !playing && onSelect(0)}
      >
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
              onClick={() => choose(number)}
              onPointerEnter={(e) => e.pointerType === "mouse" && choose(number)}
            >
              {/* Past the text on both sides, so the text stays on its edge.
                  While playing it slides over from the step before; a step
                  chosen by hand has it at once. */}
              {number === step && !done && (
                <motion.span
                  layoutId={highlight}
                  aria-hidden="true"
                  className="absolute -inset-x-3 inset-y-1.5 -z-10 bg-gray-3"
                  // Set here for motion to keep it round while resizing.
                  style={{ borderRadius: 3 }}
                  transition={playing ? { type: "spring", duration: 0.3, bounce: 0 } : { duration: 0 }}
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
      <Slider
        variant="boxed"
        label="Step"
        hideLabel
        disabled={disabled}
        value={covered * NOTCHES_PER_STEP}
        max={items.length * NOTCHES_PER_STEP}
        step={NOTCHES_PER_STEP}
        glide={playing && started ? duration : undefined}
        format={(value) => value / NOTCHES_PER_STEP}
        tickLabel={(tick) =>
          tick > 0 && (
            <span className={cn(tick === step * NOTCHES_PER_STEP && "font-medium text-gray-12")}>
              {tick / NOTCHES_PER_STEP}
            </span>
          )
        }
        onChange={(value) => {
          if (playing) toggle();
          onSelect(value / NOTCHES_PER_STEP);
        }}
        action={
          <SliderPlayButton
            playing={playing}
            disabled={disabled}
            onToggle={() => {
              toggle();
              // Stopped on the first step, with the mouse on the button.
              if (playing && step === 1) onSelect(0);
            }}
          />
        }
      />
    </div>
  );
}
