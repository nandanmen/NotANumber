import type { Easing } from "./types";

const FRAME = 1 / 1000;
// A spring counts as settled once it stays this close to its target.
const REST = 0.005;

/** The spring's position from 0 to 1, sampled every millisecond until it settles. */
function springSamples({
  stiffness,
  damping,
  mass = 1,
}: Extract<Easing, { type: "spring" }>) {
  const samples = [0];
  let position = 0;
  let velocity = 0;
  let settledFor = 0;
  while (settledFor < 0.05 && samples.length < 5000) {
    velocity +=
      ((stiffness * (1 - position) - damping * velocity) / mass) * FRAME;
    position += velocity * FRAME;
    samples.push(position);
    settledFor = Math.abs(1 - position) < REST ? settledFor + FRAME : 0;
  }
  // Drop the time spent confirming that it had settled.
  return samples.slice(0, samples.length - Math.round(settledFor / FRAME) + 1);
}

/** How long an easing runs for, in seconds. */
export function durationOf(easing: Easing) {
  if (easing.type === "instant") return 0;
  if (easing.type === "spring")
    return (springSamples(easing).length - 1) * FRAME;
  return easing.duration;
}

/** Progress at `t` from 0 to 1, for drawing the curve. */
export function curveOf(easing: Easing, points = 40): number[] {
  const at = (i: number) => i / (points - 1);
  if (easing.type === "spring") {
    const samples = springSamples(easing);
    return Array.from(
      { length: points },
      (_, i) => samples[Math.round(at(i) * (samples.length - 1))],
    );
  }
  return Array.from({ length: points }, (_, i) => {
    const t = at(i);
    if (easing.type === "ease-out") return 1 - (1 - t) ** 2;
    if (easing.type === "ease-in-out")
      return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
    return 1;
  });
}

export function describeEasing(easing: Easing) {
  if (easing.type === "instant") return "instant";
  if (easing.type === "spring") {
    const mass = easing.mass === undefined ? "" : `, mass ${easing.mass}`;
    return `spring ${Math.round(easing.stiffness)} / ${Math.round(easing.damping * 10) / 10}${mass}`;
  }
  return easing.type;
}
