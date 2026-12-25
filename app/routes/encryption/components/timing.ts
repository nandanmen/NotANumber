// The Caesar visual's timings, which the dev animator also reads.

/** The wheel's ring turning, and its pointer swinging. */
export const SPRING = { stiffness: 200, damping: 24 };

// Playing fills the plain dot of every letter first, in quick succession. Then,
// as each letter is first read, a line runs from its dot and the dot it reaches
// fills. Each moves on easing.dev's "Swift" spring
// (https://www.easing.dev/swift), sped up without changing its shape: stiffness
// grows by the square of the speed, damping by the speed.
const DRAW_SPEED = 1.6;
export const DRAW_SPRING = {
  type: "spring",
  mass: 0.3,
  stiffness: 280 * DRAW_SPEED ** 2,
  damping: 18 * DRAW_SPEED,
} as const;
// Seconds for that spring to all but settle, drawing a line or filling a dot.
export const DRAW_DURATION = 0.2 / DRAW_SPEED;
export const FILL_DURATION = 0.2 / DRAW_SPEED;
// A letter read again swells the dot it becomes, to this radius and back.
export const PULSE_RADIUS = 4.3;
export const PULSE = { duration: 0.3, ease: "easeInOut" } as const;
// Between one plain dot starting to fill and the next.
export const FILL_STAGGER = 0.05 / DRAW_SPEED;
// A moment to see the plain dots before the first letter is read.
export const DRAW_PAUSE = 0.4;

/** Seconds playback stays before the first letter, with `letters` dots to fill. */
export function introSeconds(letters: number) {
  return (letters - 1) * FILL_STAGGER + FILL_DURATION + DRAW_PAUSE;
}

/** How long each letter is read for during playback. */
export const CAESAR_STEP_MS = 500;
/** A letter in the message sliding out as its replacement slides in, or scaling in. */
export const LETTER_SLIDE_MS = 200;
