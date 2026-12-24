import { MotionGlobalConfig, frameData } from "motion/react";
import { useEffect } from "react";

// As in Motion's own loop: a long stall isn't made up in one jump.
const MAX_FRAME_MS = 40;

/**
 * Runs every Motion animation on the page at `speed` times real time, by
 * taking over its clock. Motion holds its own reference to
 * requestAnimationFrame and reads performance.now(), so replacing either from
 * outside wouldn't slow it; with manual timing it reads `frameData`, which is
 * advanced here. Animations handed to the browser (opacity or transform set on
 * an element) don't follow this clock.
 */
export function useClockSpeed(speed: number) {
  useEffect(() => {
    if (speed === 1) return;
    let previous = performance.now();
    frameData.timestamp = previous;
    frameData.delta = 0;
    MotionGlobalConfig.useManualTiming = true;
    const tick = () => {
      const now = performance.now();
      const delta = Math.min(now - previous, MAX_FRAME_MS) * speed;
      previous = now;
      frameData.delta = delta;
      frameData.timestamp += delta;
      request = requestAnimationFrame(tick);
    };
    let request = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(request);
      MotionGlobalConfig.useManualTiming = false;
    };
  }, [speed]);
}
