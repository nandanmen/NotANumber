import { Slider } from "~/components/article/slider";
import { SliderPlayButton } from "~/components/article/slider-play-button";
import { atom, useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  type MotionValue,
  animate,
  motion,
  motionValue,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useSpring,
  useTransform,
  AnimatePresence,
  usePresence,
  usePresenceData,
} from "motion/react";
import {
  type CSSProperties,
  type Dispatch,
  type ReactNode,
  type Ref,
  type SetStateAction,
  memo,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  createContext,
  useContext,
} from "react";
import { CropButton } from "~/components/article/crop-button";
import {
  type FigurePlacement,
  useIsSectionActive,
  useIsWide,
  useScroller,
} from "~/components/article/scroller";
import { listItems } from "~/components/article/steps";
import { StepList } from "./step-list";
import { playLockTicks } from "./lock-tick";
import { GRID_SIZE } from "./paper";
import {
  CAESAR_STEP_MS,
  DRAW_DURATION,
  DRAW_SPRING,
  FILL_STAGGER,
  LETTER_SLIDE_MS,
  PULSE,
  PULSE_RADIUS,
  SPRING,
  introSeconds,
} from "./timing";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LETTER_STEP = 360 / ALPHABET.length;
const SIZE = 120;
const CENTER = SIZE / 2;

const messageAtom = atom("Not a Number");
const shiftAtom = atom(2);
// The receiver's shift, counted backwards from 0 to -25.
const decryptShiftAtom = atom(0);
// The character the play button has stepped to: -1 just before the first,
// null when not playing.
// Typed through the value, not `atom<number | null>(null)`: with this repo's
// non-strict tsconfig, a literal null matches jotai's read-only overload and
// the setter comes back typed `never`.
const playIndexAtom = atom(null as number | null);
const PLAY_STEP_MS = 700;
// Set by the dev toolbar to stay on a step rather than play on from it.
const playHeldAtom = atom(false);
/** The letters in `text`, once each, in the order they first appear. */
export function lettersOf(text: string) {
  return [...new Set(text)].filter((char) => ALPHABET.includes(char));
}

// Intercepted messages for the reader to break, short enough for the figure.
// Paired with their keys by hand, so no ciphertext spells anything unfortunate.
const MYSTERIES = [
  { message: "Meet at dawn", key: 7 },
  { message: "Bring snacks", key: 11 },
  { message: "Feed the cat", key: 15 },
  { message: "The cake is gone", key: 4 },
  { message: "Run for it", key: 21 },
];
// A fixed one until the page is in the browser, so the server draws the same.
const mysteryAtom = atom({ ...MYSTERIES[0], picked: false });
// The key the reader is trying on it.
const guessAtom = atom(0);

function mod(n: number, m: number) {
  return ((n % m) + m) % m;
}

/** Whether shifting back by `decryptShift` gets every letter back. */
function isUndone(encryptShift: number, decryptShift: number) {
  return mod(encryptShift + decryptShift, ALPHABET.length) === 0;
}

function shiftWithin(symbols: string, char: string, shift: number) {
  const index = symbols.indexOf(char);
  return index === -1 ? null : symbols[mod(index + shift, symbols.length)];
}

export function encrypt(text: string, shift: number) {
  return [...text.toUpperCase()]
    .map((char) => shiftWithin(ALPHABET, char, shift) ?? char)
    .join("");
}

// Rounded so server and browser trig results match during hydration.
function round(n: number) {
  return Math.round(n * 1000) / 1000;
}

function toWords(text: string) {
  const words: { word: string; start: number }[] = [];
  for (const match of text.matchAll(/\S+/g)) {
    words.push({ word: match[0], start: match.index });
  }
  return words;
}

function polar(angle: number, radius: number) {
  const radians = ((angle - 90) * Math.PI) / 180;
  return {
    x: round(CENTER + radius * Math.cos(radians)),
    y: round(CENTER + radius * Math.sin(radians)),
  };
}

const DOT_STYLES = {
  // Plain symbols: black dot, white text.
  dark: { dot: "fill-gray-12", text: "fill-gray-1" },
  // Shifted symbols: white dot, default text.
  light: { dot: "fill-surface stroke-border", text: "fill-gray-12" },
  // The Caesar wheel's symbols, drawn like a technical drawing: gray chips on
  // the plain ring and white ones on the shifted ring, both outlined in ink.
  plain: { dot: "fill-gray-4 stroke-gray-12", text: "fill-gray-12" },
  shifted: { dot: "fill-surface stroke-gray-12", text: "fill-gray-12" },
};

// While a pair is highlighted, every other symbol fades back.
const FADED_STYLES: Record<keyof typeof DOT_STYLES, (typeof DOT_STYLES)["dark"]> = {
  dark: { dot: "fill-gray-7", text: "fill-gray-1" },
  light: { dot: "fill-gray-4", text: "fill-gray-9" },
  plain: { dot: "fill-gray-2 stroke-gray-6", text: "fill-gray-8" },
  shifted: { dot: "fill-surface stroke-gray-6", text: "fill-gray-8" },
};

// A 1px line however large the wheel is drawn.
const HAIRLINE = { strokeWidth: 1, vectorEffect: "non-scaling-stroke" } as const;

type RingProps = {
  symbols: string;
  radius: number;
  dotRadius: number;
  fontSize: number;
  variant: keyof typeof DOT_STYLES;
  /** How far the ring is spun. Symbols move around it but stay upright. */
  angle?: MotionValue<number>;
  /** Draw only the dots or only the symbols, to layer something between them. */
  part?: "all" | "dots" | "text";
  /** Overrides the variant's text color. */
  textClassName?: string;
  /** The dot's outline width. */
  strokeWidth?: number;
  /** Outline the dot with a 1px line instead, whatever the wheel's size. */
  hairline?: boolean;
  /** Fade every symbol but `keep`. */
  faded?: boolean;
  keep?: string;
};

// Memoized because a ring turns through its `angle` motion value, not by
// rendering: dragging the shift slider needn't render every symbol per step.
const Ring = memo(function Ring({
  symbols,
  radius,
  angle,
  variant,
  faded = false,
  keep,
  outlined,
  highlighted,
  ...symbol
}: RingProps & {
  /** A symbol to outline in black, like the lines. */
  outlined?: string;
  /** A symbol to pick out in solid ink. */
  highlighted?: string;
}) {
  const step = 360 / symbols.length;
  return (
    <g>
      {[...symbols].map((char, index) => {
        const styles =
          char === highlighted ? DOT_STYLES.dark : (faded && char !== keep ? FADED_STYLES : DOT_STYLES)[variant];
        const outline = char === outlined;
        return (
          <Placed key={char} offset={index * step} radius={radius} angle={angle}>
            <Symbol
              char={char}
              styles={
                outline
                  ? { ...styles, dot: `${styles.dot.replace("stroke-border", "")} stroke-gray-12` }
                  : styles
              }
              {...symbol}
              strokeWidth={outline ? 0.5 : symbol.strokeWidth}
            />
          </Placed>
        );
      })}
    </g>
  );
});

function Symbol({
  char,
  styles,
  dotRadius,
  fontSize,
  part = "all",
  textClassName,
  strokeWidth = 0.3,
  hairline = false,
}: Omit<RingProps, "symbols" | "radius" | "angle" | "variant" | "faded" | "keep"> & {
  char: string;
  styles: (typeof DOT_STYLES)[keyof typeof DOT_STYLES];
}) {
  return (
    <>
      {part !== "text" && (
        <circle r={dotRadius} className={styles.dot} {...(hairline ? HAIRLINE : { strokeWidth })} />
      )}
      {part !== "dots" && (
        <text
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={fontSize}
          className={textClassName ?? styles.text}
        >
          {char}
        </text>
      )}
    </>
  );
}

/** Puts a symbol at its place on a ring, following the ring's spin if it has one. */
function Placed({
  offset,
  radius,
  angle,
  children,
}: {
  offset: number;
  radius: number;
  angle?: MotionValue<number>;
  children: ReactNode;
}) {
  if (!angle) {
    const { x, y } = polar(offset, radius);
    return <g transform={`translate(${x} ${y})`}>{children}</g>;
  }
  return (
    <Orbiting offset={offset} radius={radius} angle={angle}>
      {children}
    </Orbiting>
  );
}

function Orbiting({
  offset,
  radius,
  angle,
  children,
}: {
  offset: number;
  radius: number;
  angle: MotionValue<number>;
  children: ReactNode;
}) {
  const x = useTransform(angle, (a) => polar(offset + a, radius).x);
  const y = useTransform(angle, (a) => polar(offset + a, radius).y);
  return <motion.g style={{ x, y }}>{children}</motion.g>;
}

/** A motion value that jumps straight to each new value, without animating. */
function useJumpingValue(value: number, enabled = true) {
  const motionValue = useMotionValue(value);
  // Set during render, not in an effect, so anything mounting in the same
  // render (like the pair drawn over the pointer) starts at the new value.
  if (enabled && motionValue.get() !== value) motionValue.jump(value);
  return motionValue;
}

/**
 * `value` on a circle of `period`, unwrapped so each change takes the shorter
 * way around: shift 24 to 2 becomes 24 to 28 (four steps forward) rather than
 * 22 steps back.
 */
function useNearest(value: number, period: number) {
  const last = useRef(value);
  const half = period / 2;
  last.current += mod(value - last.current + half, period) - half;
  return last.current;
}

/**
 * The pointer's angle: it jumps straight to `target`, or springs there when
 * `swing` is on. One motion value either way, so whatever is drawn from it
 * stays attached as playback starts and stops.
 */
function usePointer(target: number, swing: boolean) {
  const pointer = useJumpingValue(target, !swing);
  useEffect(() => {
    if (!swing) return;
    const animation = animate(pointer, target, { type: "spring", ...SPRING });
    return () => animation.stop();
  }, [pointer, target, swing]);
  return pointer;
}

// How many times slower than usual a figure inside animates.
const PaceContext = createContext(1);
// The Vigenère figure's, so each of the article's steps is easy to follow.
const VIGENERE_PACE = 1.6;

/** The drawing spring and its duration, at the figure's pace. */
function useDraw() {
  const pace = useContext(PaceContext);
  return {
    pace,
    spring: { ...DRAW_SPRING, stiffness: DRAW_SPRING.stiffness / pace ** 2, damping: DRAW_SPRING.damping / pace },
    duration: DRAW_DURATION * pace,
  };
}

/** A spring that follows a changing target, or goes straight there if `jump`. */
function useFollowingSpring(target: number, jump = false) {
  const { pace } = useDraw();
  const value = useSpring(target, { stiffness: SPRING.stiffness / pace ** 2, damping: SPRING.damping / pace });
  // Jumps during render, not in an effect, so anything mounting in the same
  // render (like the white letters over the pair) starts at the new value.
  if (jump && value.get() !== target) value.jump(target);
  useEffect(() => {
    if (!jump) value.set(target);
  }, [value, target, jump]);
  return value;
}

/**
 * The solid ink dot at the pointer: whatever passes beneath it
 * is drawn again in white, clipped to the dot, so the dot stays put while the
 * symbols move under it.
 */
function PointerMark({
  pointer,
  radius,
  dotRadius,
  children,
}: {
  /** The angle the pointer is turned to. */
  pointer: MotionValue<number>;
  radius: number;
  dotRadius: number;
  /** The white copy of the symbols that can pass beneath the dot. */
  children: ReactNode;
}) {
  const clipId = `lens${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const x = useTransform(pointer, (a) => polar(a, radius).x);
  const y = useTransform(pointer, (a) => polar(a, radius).y);
  return (
    <>
      <clipPath id={clipId}>
        <motion.circle cx={x} cy={y} r={dotRadius} />
      </clipPath>
      <motion.circle cx={x} cy={y} r={dotRadius} className="fill-gray-12" />
      <g clipPath={`url(#${clipId})`}>{children}</g>
    </>
  );
}

/**
 * The pointer's mark on a shifted ring. The white copy follows the same spring
 * as the ring, so it stays exactly on top of the symbols underneath.
 */
function Lens({
  angle,
  pointer,
  ...ring
}: Omit<RingProps, "part" | "textClassName" | "faded" | "keep"> & {
  angle: MotionValue<number>;
  pointer: MotionValue<number>;
}) {
  return (
    <PointerMark pointer={pointer} radius={ring.radius} dotRadius={ring.dotRadius}>
      <Ring {...ring} angle={angle} part="text" textClassName="fill-white" />
    </PointerMark>
  );
}

/**
 * The pointer's mark on many letters at once: every letter of `text` has its
 * plain dot filled, and those in `read` are joined to what they become. One
 * clipped copy of the letters serves all the dots. With `fill`, the plain dots
 * fill as they mount, in the text's order; the `fresh` letter's line and the
 * dot it reaches are drawn in as they mount. The dot a `repeat` letter becomes
 * pulses, once for each `step` it's read on.
 */
function RestingPairs({
  text,
  read,
  fresh,
  repeat,
  step,
  fill,
  angle,
}: {
  text: string;
  read: string[];
  fresh?: string;
  repeat?: string;
  step?: number;
  fill: boolean;
  angle: MotionValue<number>;
}) {
  const ink = useDraw();
  const clipId = `pairs${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const angleOf = (char: string) => ALPHABET.indexOf(char) * LETTER_STEP;
  const dots = [
    ...lettersOf(text).map((char, order) => ({
      key: `plain-${char}`,
      ...polar(angleOf(char), OUTER_RADIUS),
      r: 3.8,
      draw: fill,
      delay: order * FILL_STAGGER,
      pulse: false,
    })),
    ...read.map((char) => ({
      // Keyed by the step too while pulsing, to mount afresh and pulse again.
      key: char === repeat ? `shifted-${char}-${step}` : `shifted-${char}`,
      ...polar(angleOf(char), INNER_RADIUS),
      r: 3.2,
      draw: char === fresh,
      // Fills as the line gets there.
      delay: ink.duration,
      pulse: char === repeat,
    })),
  ];
  // A dot grows from its middle, and with it the white letter it reveals.
  const grow = ({ r, draw, delay, pulse }: (typeof dots)[number]) =>
    pulse
      ? { initial: { r }, animate: { r: [r, PULSE_RADIUS, r] }, transition: PULSE }
      : {
          initial: draw ? { r: 0 } : (false as const),
          animate: { r },
          transition: { ...ink.spring, delay },
        };
  return (
    <>
      {read.map((char) => {
        // From the edge of the plain dot to the edge of the one it becomes, so
        // all of the drawing shows.
        const from = polar(angleOf(char), OUTER_RADIUS - 3.8);
        const to = polar(angleOf(char), INNER_RADIUS + 3.2);
        return (
          <motion.line
            key={char}
            x1={from.x}
            y1={from.y}
            initial={char === fresh ? { x2: from.x, y2: from.y } : false}
            animate={{ x2: to.x, y2: to.y }}
            transition={ink.spring}
            className="stroke-gray-12"
            {...HAIRLINE}
          />
        );
      })}
      <clipPath id={clipId}>
        {dots.map((dot) => (
          <motion.circle key={dot.key} cx={dot.x} cy={dot.y} {...grow(dot)} />
        ))}
      </clipPath>
      {dots.map((dot) => (
        <motion.circle key={dot.key} cx={dot.x} cy={dot.y} className="fill-gray-12" {...grow(dot)} />
      ))}
      <g clipPath={`url(#${clipId})`}>
        <Ring symbols={ALPHABET} radius={OUTER_RADIUS} dotRadius={3.8} fontSize={4} variant="plain" part="text" textClassName="fill-white" />
        <Ring symbols={ALPHABET} radius={INNER_RADIUS} dotRadius={3.2} fontSize={3.6} variant="shifted" angle={angle} part="text" textClassName="fill-white" />
      </g>
    </>
  );
}

/**
 * The band's outer edge, broken where the line of each letter in `read` crosses
 * it. The `fresh` letter's break opens along with its line.
 */
function RestingEdge({ read, fresh }: { read: string[]; fresh?: string }) {
  const ink = useDraw();
  const maskId = `breaks${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <>
      <mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={SIZE} height={SIZE}>
        <rect width={SIZE} height={SIZE} fill="white" />
        {read.map((char) => {
          const { x, y } = polar(ALPHABET.indexOf(char) * LETTER_STEP, BAND_OUTER_RADIUS);
          return (
            <motion.circle
              key={char}
              cx={x}
              cy={y}
              fill="black"
              initial={char === fresh ? { r: 0 } : false}
              animate={{ r: EDGE_GAP }}
              transition={ink.spring}
            />
          );
        })}
      </mask>
      <circle cx={CENTER} cy={CENTER} r={BAND_OUTER_RADIUS} className="fill-none stroke-gray-12" mask={`url(#${maskId})`} {...HAIRLINE} />
    </>
  );
}

/** The plain symbol at the pointer, drawn again over the pointer's line. */
function PointedSymbol({
  char,
  pointer,
  radius,
  dotRadius,
  fontSize,
}: {
  char: string;
  pointer: MotionValue<number>;
  radius: number;
  dotRadius: number;
  fontSize: number;
}) {
  return (
    <Orbiting offset={0} radius={radius} angle={pointer}>
      <Symbol char={char} styles={DOT_STYLES.dark} dotRadius={dotRadius} fontSize={fontSize} />
    </Orbiting>
  );
}

// The wheel's radii, each a whole number of 8px steps at the full 500px size
// (1.92 units), so the rings fall on the page's 32px grid.
const OUTER_RADIUS = 53.76;
const INNER_RADIUS = 38.4;
// The shifted ring's band, from 128px to 192px across.
const BAND_INNER_RADIUS = 30.72;
const BAND_OUTER_RADIUS = 46.08;
// The dot pattern filling the band: 8px apart.
const DOT_SPACING = 1.92;
const ARC_RADIUS = 23.04;
const ARC_LABEL_RADIUS = 16;
// Half the break in a band edge where a line crosses it, so the two lines
// don't touch: about 1.5px at the full 500px size.
const EDGE_GAP = 0.75;

/** A whole circle of radius `r`, as a path. */
function wholeCircle(r: number) {
  return `M ${CENTER - r} ${CENTER} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
}

/** A circle of radius `r`, broken where a line at `angle` crosses it. */
function brokenCircle(r: number, angle = 0) {
  const gap = ((EDGE_GAP / r) * 180) / Math.PI;
  const from = polar(angle + gap, r);
  const to = polar(angle - gap, r);
  return `M ${from.x} ${from.y} A ${r} ${r} 0 1 1 ${to.x} ${to.y}`;
}

/** A circle of radius `r`, broken wherever a line at one of `angles` crosses it. */
function circleBrokenAt(r: number, angles: number[]) {
  const gap = ((EDGE_GAP / r) * 180) / Math.PI;
  const sorted = [...angles].sort((a, b) => a - b);
  return sorted
    .map((angle, index) => {
      const next = index + 1 < sorted.length ? sorted[index + 1] : sorted[0] + 360;
      const from = polar(angle + gap, r);
      const to = polar(next - gap, r);
      const large = next - angle - 2 * gap > 180 ? 1 : 0;
      return `M ${from.x} ${from.y} A ${r} ${r} 0 ${large} 1 ${to.x} ${to.y}`;
    })
    .join(" ");
}

/**
 * The square grid of dots that fills a wheel's band, 8px apart. It sits half a
 * step off the wheel's center: the band's edges fall on whole steps, so this
 * keeps the dots off them, the nearest coming half a step short of an edge.
 */
function BandDots({ id }: { id: string }) {
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" x={CENTER} y={CENTER} width={DOT_SPACING} height={DOT_SPACING}>
      <circle cx={DOT_SPACING / 2} cy={DOT_SPACING / 2} r={0.24} className="fill-gray-9" />
    </pattern>
  );
}

/** A ring between two radii, as one path to fill with the even-odd rule. */
function annulus(inner: number, outer: number) {
  return `${wholeCircle(outer)} ${wholeCircle(inner)}`;
}

/** An open arrowhead at the arc's end, pointing the way the arc turns. */
function arrowhead(end: number) {
  if (Math.abs(end) < 1) return "";
  const tip = polar(end, ARC_RADIUS);
  const radians = ((end - 90) * Math.PI) / 180;
  const out = { x: Math.cos(radians), y: Math.sin(radians) };
  // The direction of travel, along the circle.
  const sign = end > 0 ? 1 : -1;
  const along = { x: -out.y * sign, y: out.x * sign };
  const back = 1.2;
  const wing = 0.8;
  const point = (side: number) =>
    `${round(tip.x - along.x * back + out.x * wing * side)} ${round(tip.y - along.y * back + out.y * wing * side)}`;
  return `M ${point(1)} L ${tip.x} ${tip.y} L ${point(-1)}`;
}

/**
 * An arc from the top, where a shift of 0 points, round to the inner ring's A,
 * labelled with the shift it spans. It follows the ring as it turns.
 */
function ShiftArc({
  angle,
  backward,
}: {
  /** How far the inner ring is turned. */
  angle: MotionValue<number>;
  /** Whether the shift is negative, turning the ring the other way. */
  backward: boolean;
}) {
  // The turn, kept to the side the shift goes: anticlockwise (negative) for a
  // positive shift, clockwise for a negative one. Clamped rather than wrapped,
  // so a spring overshooting 0 on its way back shows no arc, not a full circle.
  const sweep = useTransform(angle, (a) => (backward ? Math.min(Math.max(a, 0), 360) : Math.max(Math.min(a, 0), -360)));
  // An arc can't end where it starts, so a full turn stops just short.
  const end = useTransform(sweep, (a) => Math.max(-359.99, Math.min(359.99, a)));
  const path = useTransform(end, (e) => {
    const from = polar(0, ARC_RADIUS);
    const to = polar(e, ARC_RADIUS);
    const large = Math.abs(e) > 180 ? 1 : 0;
    const clockwise = e > 0 ? 1 : 0;
    return `M ${from.x} ${from.y} A ${ARC_RADIUS} ${ARC_RADIUS} 0 ${large} ${clockwise} ${to.x} ${to.y}`;
  });
  const head = useTransform(end, arrowhead);
  const labelX = useTransform(sweep, (a) => polar(a / 2, ARC_LABEL_RADIUS).x);
  const labelY = useTransform(sweep, (a) => polar(a / 2, ARC_LABEL_RADIUS).y);
  // The slice of the inner disc between the two lines, from the top round to
  // the inner A. The label sits in it, so as the shift nears 0 the slice
  // closes over the label, and at 0 there's nothing left to show it.
  const slice = useTransform(end, (e) => {
    const r = BAND_INNER_RADIUS - 0.24;
    const from = polar(0, r);
    const to = polar(e, r);
    const large = Math.abs(e) > 180 ? 1 : 0;
    const clockwise = e > 0 ? 1 : 0;
    return `M ${CENTER} ${CENTER} L ${from.x} ${from.y} A ${r} ${r} 0 ${large} ${clockwise} ${to.x} ${to.y} Z`;
  });
  const maskId = `slice${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const label = useTransform(sweep, (a) => {
    const steps = Math.round(Math.abs(a) / LETTER_STEP) % ALPHABET.length;
    return backward && steps > 0 ? `−${steps}` : `${steps}`;
  });
  return (
    <>
      <mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={SIZE} height={SIZE}>
        <motion.path d={slice} fill="white" />
      </mask>
      {/* The arrow closes with the slice too, rather than vanishing at 0. */}
      <g mask={`url(#${maskId})`}>
        <motion.path d={path} className="fill-none stroke-gray-12" {...HAIRLINE} />
        <motion.path d={head} className="fill-none stroke-gray-12" strokeLinecap="round" strokeLinejoin="round" {...HAIRLINE} />
      </g>
      <motion.text
        x={labelX}
        y={labelY}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={3.6}
        className="fill-gray-12 tabular-nums"
        mask={`url(#${maskId})`}
      >
        {label}
      </motion.text>
    </>
  );
}

function polarCenter(angle: number, radius: number) {
  const { x, y } = polar(angle, radius);
  return { cx: x, cy: y };
}

/**
 * The band's inner edge, broken where the line to a key letter crosses it. The
 * break opens along with the line, and closes as it goes, unless `instant`.
 */
function KeyEdge({ char, instant }: { char: string; instant: boolean }) {
  const ink = useDraw();
  const maskId = `key${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <>
      <mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={SIZE} height={SIZE}>
        <rect width={SIZE} height={SIZE} fill="white" />
        <AnimatePresence custom={instant}>
          <motion.circle
            key={char}
            {...polarCenter(ALPHABET.indexOf(char) * LETTER_STEP, BAND_INNER_RADIUS)}
            fill="black"
            initial={instant ? false : { r: 0 }}
            animate={{ r: EDGE_GAP }}
            exit="gone"
            variants={{ gone: (now: boolean) => ({ r: 0, transition: now ? { duration: 0 } : ink.spring }) }}
            transition={{ ...ink.spring, delay: KEY_STAGGER }}
          />
        </AnimatePresence>
      </mask>
      <path d={wholeCircle(BAND_INNER_RADIUS)} className="fill-none stroke-gray-12" mask={`url(#${maskId})`} {...HAIRLINE} />
    </>
  );
}

/**
 * A blue line from the center out to a key letter on the shifted ring, turning
 * with it. It draws outwards, and back in on its way out, unless `instant`.
 */
function KeyLine({ char, angle, instant }: { char: string; angle: MotionValue<number>; instant: boolean }) {
  const ink = useDraw();
  const drawn = useMotionValue(instant ? 1 : 0);
  const [present, safeToRemove] = usePresence();
  // Whether to leave at once, as of the render that dropped the line.
  const leaveNow = usePresenceData() as boolean;
  useEffect(() => {
    if (!present) {
      if (leaveNow) {
        safeToRemove();
        return;
      }
      const animation = animate(drawn, 0, ink.spring);
      animation.then(safeToRemove);
      return () => animation.stop();
    }
    if (instant) {
      drawn.jump(1);
      return;
    }
    const animation = animate(drawn, 1, { ...ink.spring, delay: KEY_STAGGER });
    return () => animation.stop();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new spring object each render
  }, [drawn, instant, ink.duration, present]);
  const offset = ALPHABET.indexOf(char) * LETTER_STEP;
  // To the edge of the letter's chip.
  const end = () => polar(offset + angle.get(), drawn.get() * (INNER_RADIUS - 3.2));
  const x = useTransform(() => end().x);
  const y = useTransform(() => end().y);
  return <motion.line x1={CENTER} y1={CENTER} x2={x} y2={y} className="stroke-blue-9" {...HAIRLINE} />;
}

/**
 * The Caesar wheel turned to `shift`. The pointer turns to the active pair, if
 * any. With none, it's hidden, except during playback, and every letter of
 * `restingText` is joined to what it becomes instead. With a `playStep`, the
 * pointer stays hidden and only the letters read so far are joined.
 */
function CaesarWheel({
  shift,
  activeChar,
  activeCipherChar,
  animatePointer = false,
  restingText,
  playStep,
  keyChar,
  shortArm = keyChar !== undefined,
  instant = false,
  zeroMark = false,
}: {
  shift: number;
  activeChar?: string;
  activeCipherChar?: string;
  /** Swing the pointer from pair to pair, as when playing, rather than jumping. */
  animatePointer?: boolean;
  /** The text whose pairs are all marked at rest. */
  restingText?: string;
  /** The character of `restingText` playback is on: -1 before the first. */
  playStep?: number;
  /** A letter to fill on the shifted ring, just after the plain ones. */
  keyChar?: string;
  /** Run a fixed line up from the center to the band, marking where A began. */
  zeroMark?: boolean;
  /** Stop the line towards A at the shift arc, rather than run out to it. */
  shortArm?: boolean;
  /** Show each change at once, with nothing drawing, filling or turning. */
  instant?: boolean;
}) {
  const ink = useDraw();
  const faded = activeChar !== undefined;
  const letterIndex = activeChar ? ALPHABET.indexOf(activeChar) : -1;
  const pointer = usePointer(useNearest(Math.max(letterIndex, 0) * LETTER_STEP, 360), animatePointer);
  const letterAngle = useFollowingSpring(-shift * LETTER_STEP, instant);
  // At rest no pair is picked out, nor when a non-letter, like a space, is
  // active. Playback shows A before its first letter, to swing from.
  const showLetterPair = playStep === undefined && (faded ? letterIndex >= 0 : animatePointer);
  const restingPairs = showLetterPair || animatePointer ? undefined : restingText;
  const read = lettersOf(playStep === undefined ? (restingPairs ?? "") : (restingPairs ?? "").slice(0, playStep + 1));
  // The letter being read for the first time, if this step has one.
  const current = playStep === undefined ? undefined : restingPairs?.[playStep];
  const fresh = current !== undefined && restingPairs?.indexOf(current) === playStep ? current : undefined;
  const repeat = current !== fresh ? current : undefined;
  // The hand from the center to the top of the shift arc's circle, where the
  // arc starts. It stays put; only the line joining the pointed pair turns.
  const hand = polar(0, ARC_RADIUS);
  const pairStartX = useTransform(pointer, (a) => polar(a, INNER_RADIUS).x);
  const pairStartY = useTransform(pointer, (a) => polar(a, INNER_RADIUS).y);
  const pairEndX = useTransform(pointer, (a) => polar(a, OUTER_RADIUS).x);
  const pairEndY = useTransform(pointer, (a) => polar(a, OUTER_RADIUS).y);
  const outerEdge = useTransform(pointer, (a) => brokenCircle(BAND_OUTER_RADIUS, a));
  // The inner ring's A, which the ring carries round by the shift.
  const shiftX = useTransform(letterAngle, (a) => polar(a, INNER_RADIUS).x);
  const shiftY = useTransform(letterAngle, (a) => polar(a, INNER_RADIUS).y);
  // Where that line meets the shift arc.
  const tipX = useTransform(letterAngle, (a) => polar(a, ARC_RADIUS).x);
  const tipY = useTransform(letterAngle, (a) => polar(a, ARC_RADIUS).y);
  const dotsId = `dots${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <svg
      aria-label={`Caesar cipher wheel with a shift of ${shift}: A becomes ${ALPHABET[mod(shift, ALPHABET.length)]}`}
      className="block w-full max-w-[500px] h-auto aspect-square overflow-visible font-medium select-none"
      role="img"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
    >
      <defs>
        <BandDots id={dotsId} />
      </defs>

      {/* The paper's color from the inner band's edge out to the plain ring's
          edge, so the grid shows only in the middle and outside the wheel.
          Below lg the figure sits on the page itself, not a sheet of paper. */}
      <path d={annulus(BAND_INNER_RADIUS, OUTER_RADIUS)} fillRule="evenodd" className="fill-page lg:fill-gray-1" />
      {/* A dotted guide circle, at the radius of the shift arc. Its dots are
          1px across. */}
      <circle
        cx={CENTER}
        cy={CENTER}
        r={ARC_RADIUS}
        className="fill-none stroke-gray-12"
        strokeOpacity={0.45}
        strokeWidth={0.24}
        strokeDasharray="0.01 1.2"
        strokeLinecap="round"
      />
      {/* The shifted ring's band: the dots between its edges, and the edges.
          It turns with the ring, about its own center (the wheel's), and the
          dots, laid out in its coordinates, turn with it. */}
      <motion.g style={{ rotate: letterAngle }}>
        <path d={annulus(BAND_INNER_RADIUS, BAND_OUTER_RADIUS)} fillRule="evenodd" fill={`url(#${dotsId})`} />
        {/* The inner edge: it turns with the ring, so its break stays where a
            line from the center crosses it, to the inner A or to the key letter
            when one is ringed. */}
        {keyChar ? (
          <KeyEdge char={keyChar} instant={instant} />
        ) : (
          <path
            d={shortArm ? wholeCircle(BAND_INNER_RADIUS) : brokenCircle(BAND_INNER_RADIUS)}
            className="fill-none stroke-gray-12"
            {...HAIRLINE}
          />
        )}
      </motion.g>
      {/* The outer edge, broken where the line joining the pointed pair
          crosses it. */}
      {showLetterPair ? (
        <motion.path d={outerEdge} className="fill-none stroke-gray-12" {...HAIRLINE} />
      ) : (
        <RestingEdge read={read} fresh={instant ? undefined : fresh} />
      )}
      {/* The plain ring's edge, through the middle of its letters. */}
      <circle cx={CENTER} cy={CENTER} r={OUTER_RADIUS} className="fill-none stroke-gray-12" {...HAIRLINE} />

      {/* From the center to the inner A: its angle from the top is the shift.
          Drawn under the rings, so it ends at the edge of A's chip. */}
      {/* A short arm stops at the shift arc. */}
      <motion.line
        x1={CENTER}
        y1={CENTER}
        x2={shortArm ? tipX : shiftX}
        y2={shortArm ? tipY : shiftY}
        className="stroke-gray-12"
        {...HAIRLINE}
      />
      <ShiftArc angle={letterAngle} backward={shift < 0} />

      {/* Letters: plain outside, shifted inside. */}
      <Ring symbols={ALPHABET} radius={OUTER_RADIUS} dotRadius={3.8} fontSize={4} variant="plain" hairline />
      <Ring symbols={ALPHABET} radius={INNER_RADIUS} dotRadius={3.2} fontSize={3.6} variant="shifted" hairline angle={letterAngle} />

      {/* A hand from the center up to where the shift arc starts, ending in a
          dot, and the pointer: a line joining the pair it points at. It sits
          over every ring, and the highlighted pair is drawn again on top of
          it, so the line runs over the chips between and under the pair. */}
      {zeroMark && (
        <line x1={CENTER} y1={CENTER} x2={CENTER} y2={CENTER - BAND_INNER_RADIUS} className="stroke-gray-12" strokeDasharray="4 3" {...HAIRLINE} />
      )}
      {!shortArm && <line x1={CENTER} y1={CENTER} x2={hand.x} y2={hand.y} className="stroke-gray-12" {...HAIRLINE} />}
      {/* The dot ends the hand, or else the line towards where A has gone. */}
      {shortArm ? (
        <motion.circle cx={tipX} cy={tipY} r={0.6} className="fill-gray-12" />
      ) : (
        <circle cx={hand.x} cy={hand.y} r={0.6} className="fill-gray-12" />
      )}
      <AnimatePresence custom={instant}>
        {keyChar && <KeyLine key={keyChar} char={keyChar} angle={letterAngle} instant={instant} />}
      </AnimatePresence>
      {showLetterPair && (
        <motion.line x1={pairStartX} y1={pairStartY} x2={pairEndX} y2={pairEndY} className="stroke-gray-12" {...HAIRLINE} />
      )}
      {/* The pivot: a ringed dot. */}
      <circle cx={CENTER} cy={CENTER} r={1.4} className="fill-surface stroke-gray-12" {...HAIRLINE} />
      <circle cx={CENTER} cy={CENTER} r={0.5} className="fill-gray-12" />
      {/* Keyed so the plain dots mount afresh, and fill, on the way into step 0. */}
      {restingPairs && (
        <RestingPairs
          key={playStep === -1 ? "fill" : "read"}
          text={restingPairs}
          read={read}
          fresh={instant ? undefined : fresh}
          repeat={instant ? undefined : repeat}
          step={playStep}
          fill={!instant && playStep === -1}
          angle={letterAngle}
        />
      )}
      <AnimatePresence custom={instant}>
        {keyChar && (
          <Orbiting key={keyChar} offset={ALPHABET.indexOf(keyChar) * LETTER_STEP} radius={INNER_RADIUS} angle={letterAngle}>
            {/* A blue ring drawn round its chip, from where the line reaches it.
                Its width is 1px at the wheel's full size: a non-scaling stroke
                would throw off the dashes. */}
            <motion.circle
              r={3.2}
              transform={`rotate(${ALPHABET.indexOf(keyChar) * LETTER_STEP + 90})`}
              className="fill-none stroke-blue-9"
              strokeWidth={0.24}
              pathLength={1}
              strokeDasharray="1 1"
              initial={instant ? false : { strokeDashoffset: 1 }}
              animate={{ strokeDashoffset: 0 }}
              exit="gone"
              variants={{
                gone: (now: boolean) => ({ strokeDashoffset: 1, transition: now ? { duration: 0 } : ink.spring }),
              }}
              transition={{ ...ink.spring, delay: KEY_STAGGER + ink.duration }}
            />
          </Orbiting>
        )}
      </AnimatePresence>
      {showLetterPair && (
        <>
          <PointedSymbol char={letterIndex >= 0 ? ALPHABET[letterIndex] : "A"} pointer={pointer} radius={OUTER_RADIUS} dotRadius={3.8} fontSize={4} />
          <Lens symbols={ALPHABET} radius={INNER_RADIUS} dotRadius={3.2} fontSize={3.6} variant="shifted" angle={letterAngle} pointer={pointer} />
        </>
      )}
    </svg>
  );
}

/**
 * Steps `playIndex` through the letters of `plainText`, skipping spaces, then
 * back to null after the last one. Start it by setting `playIndex` to -1.
 */
function usePlayback(
  plainText: string,
  playIndex: number | null,
  setPlayIndex: (index: number | null) => void,
  /** How long to stay before the first character. */
  introMs = 0,
  stepMs = PLAY_STEP_MS,
) {
  useEffect(() => {
    if (playIndex === null) return;
    let next = playIndex + 1;
    while (next < plainText.length && !ALPHABET.includes(plainText[next])) next++;
    const timeout = setTimeout(
      () => setPlayIndex(next < plainText.length ? next : null),
      playIndex < 0 ? introMs : stepMs,
    );
    return () => clearTimeout(timeout);
  }, [playIndex, plainText, setPlayIndex, introMs, stepMs]);
}

/**
 * What `useGridLayout` comes to for a figure at the top of its sheet with a
 * one-row message, worked out in CSS so it's right before hydration: the wheel
 * is as wide as the column, up to 500px.
 */
const GRID_LAYOUT_DEFAULT =
  "lg:gap-y-[calc(16px+mod(-1*min(50cqw,250px),32px))] lg:[transform:translateY(-15.5px)]";

/**
 * Lays the Caesar visual onto the paper's grid, for while the sticky figure
 * rests at the top of its sheet: `gap`, between the message and the wheel, puts
 * the message's chips in the grid's cells, and `offset` moves it all so the
 * wheel's center lands on a crossing. Once the figure sticks it slides over the
 * grid, which scrolls with the paper. Below lg, where there's no grid, both are
 * null and the visual keeps its own spacing.
 */
function useGridLayout(visual: React.RefObject<HTMLElement | null>) {
  const [offset, setOffset] = useState<number | null>(null);
  const [gap, setGap] = useState<number | null>(null);
  useEffect(() => {
    const element = visual.current;
    const message = element?.firstElementChild;
    const wheel = element?.querySelector("svg");
    const grid = element?.closest("[data-paper]")?.querySelector<HTMLElement>("[data-paper-grid]");
    // The sticky element and the figure it rests in.
    let sticky = element?.parentElement ?? null;
    while (sticky && getComputedStyle(sticky).position !== "sticky") sticky = sticky.parentElement;
    const figure = sticky?.parentElement;
    if (!element || !message || !wheel || !grid || !sticky || !figure) return;

    const measure = () => {
      if (grid.offsetParent === null) {
        setOffset(null);
        setGap(null);
        return;
      }
      // Each measurement is between things that move together, so none
      // depends on how far the page has scrolled or whether the figure is
      // stuck. The wheel's place comes from the message's, not its own, so
      // it doesn't matter what gap is in place while measuring.
      const messageBox = message.getBoundingClientRect();
      const wheelHeight = wheel.getBoundingClientRect().height;
      // Anything the message is padded by, such as room for key letters, sits
      // above its chips.
      const inset = Number.parseFloat(getComputedStyle(message).paddingTop);
      // A whole number of cells from the chips' top edge to the wheel's
      // center, so both fall on the grid's lines. At least 16px apart.
      let space = mod(inset - messageBox.height - wheelHeight / 2, GRID_SIZE);
      if (space < 16) space += GRID_SIZE;
      const current = new DOMMatrix(getComputedStyle(element).transform).m42;
      const center =
        messageBox.top - current - sticky.getBoundingClientRect().top + messageBox.height + space + wheelHeight / 2;
      const restingTop =
        figure.getBoundingClientRect().top + Number.parseFloat(getComputedStyle(figure).paddingTop) - grid.getBoundingClientRect().top;
      // The grid's lines run through the middle of each 1px row at 16px.
      const past = mod(restingTop + center - (GRID_SIZE / 2 + 0.5), GRID_SIZE);
      setGap(space);
      setOffset(past <= GRID_SIZE / 2 ? -past : GRID_SIZE - past);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(message);
    observer.observe(wheel);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [visual]);
  return { offset, gap };
}

/**
 * The cipher's arguments as the active section has them, with setters that work
 * backwards to whatever each one comes from.
 */
function useCipherArgs() {
  // The first section encrypts the message; the next one shows the receiver
  // shifting the encrypted message back.
  const { activeSection } = useScroller();
  const decrypting = activeSection === 1;
  // The third section: a message with an unknown key, to try them all on.
  const breaking = activeSection >= 2;
  const [mystery, setMystery] = useAtom(mysteryAtom);
  const [guess, setGuess] = useAtom(guessAtom);
  const [rawMessage, setMessage] = useAtom(messageAtom);
  const message = rawMessage.toUpperCase();
  const [encryptShift, setEncryptShift] = useAtom(shiftAtom);
  const [decryptShift, setDecryptShift] = useAtom(decryptShiftAtom);
  // What goes into the wheel, and how far the wheel is turned.
  const input = breaking
    ? encrypt(mystery.message, mystery.key)
    : decrypting
      ? encrypt(message, encryptShift)
      : message;
  const shift = breaking ? -guess : decrypting ? decryptShift : encryptShift;

  const setInput = (next: string) => {
    if (breaking) {
      setMystery({ ...mystery, message: encrypt(next, -mystery.key), picked: true });
    } else {
      setMessage(decrypting ? encrypt(next, -encryptShift) : next);
    }
  };
  const setShift = (next: number) => {
    if (breaking) setGuess(-next);
    else if (decrypting) setDecryptShift(next);
    else setEncryptShift(next);
  };
  // Encrypting shifts forwards; the receiver and the attacker shift back.
  const [minShift, maxShift] = decrypting || breaking ? [-MAX_SHIFT, 0] : [0, MAX_SHIFT];

  return { decrypting, breaking, input, shift, setInput, setShift, minShift, maxShift, encryptShift, decryptShift, mystery };
}

export function CaesarCipher() {
  const { decrypting, breaking, input: plainText, shift, encryptShift, decryptShift, mystery } = useCipherArgs();
  const setMystery = useSetAtom(mysteryAtom);
  useEffect(() => {
    setMystery((current) =>
      current.picked
        ? current
        : { ...MYSTERIES[Math.floor(Math.random() * MYSTERIES.length)], picked: true },
    );
  }, [setMystery]);
  // The receiver has found the shift that undoes the sender's.
  const solved = breaking
    ? isUndone(mystery.key, shift)
    : decrypting && isUndone(encryptShift, decryptShift);

  // The message character being hovered or focused, if any. The wheel points
  // at its pair; otherwise no pair is picked out.
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [playIndex, setPlayIndex] = useAtom(playIndexAtom);
  const [held, setHeld] = useAtom(playHeldAtom);
  usePlayback(plainText, held ? null : playIndex, setPlayIndex, introSeconds(lettersOf(plainText).length) * 1000, CAESAR_STEP_MS);
  const playing = playIndex !== null;
  // Stopping, however it happens, lets the next playback run.
  useEffect(() => {
    if (!playing) setHeld(false);
  }, [playing, setHeld]);
  // While playing, the wheel follows the playback rather than the mouse.
  const activeIndex = playing ? (playIndex >= 0 ? playIndex : null) : hoverIndex;

  // Stop playing if the figure moves on to another section.
  useEffect(() => () => setPlayIndex(null), [decrypting, breaking, setPlayIndex]);

  const visual = useRef<HTMLDivElement>(null);
  const grid = useGridLayout(visual);

  return (
    <CaesarVisual
      ref={visual}
      className={GRID_LAYOUT_DEFAULT}
      plainText={plainText}
      shift={shift}
      playIndex={playIndex}
      activeIndex={activeIndex}
      setActiveIndex={setHoverIndex}
      solved={solved}
      style={
        grid.gap === null ? undefined : { rowGap: grid.gap, transform: `translateY(${grid.offset}px)` }
      }
    />
  );
}

/**
 * The message over the wheel, drawn entirely from its props: at rest, pointing
 * at one pair, or on a step of playback. Also drawn by the dev animator.
 */
export function CaesarVisual({
  ref,
  plainText,
  shift,
  playIndex,
  activeIndex,
  setActiveIndex,
  solved,
  className = "",
  style,
}: {
  ref?: Ref<HTMLDivElement>;
  className?: string;
  plainText: string;
  shift: number;
  /** Where playback is: -1 before the first character, null when not playing. */
  playIndex: number | null;
  /** The character picked out, if any. */
  activeIndex: number | null;
  setActiveIndex: Dispatch<SetStateAction<number | null>>;
  solved: boolean;
  style?: CSSProperties;
}) {
  const playing = playIndex !== null;
  const cipherText = encrypt(plainText, shift);

  return (
    <div ref={ref} className={`grid gap-y-8 justify-items-center w-full ${className}`} style={style}>
      {/* The message above the wheel: each character over what it becomes. */}
      <PairRow
        fade={false}
        shift={shift}
        plainText={plainText}
        cipherText={cipherText}
        activeIndex={activeIndex}
        setActiveIndex={setActiveIndex}
        solved={solved && !playing}
        encodedUpTo={playing ? playIndex : undefined}
      />

      <CaesarWheel
        shift={shift}
        restingText={plainText}
        playStep={playIndex ?? undefined}
        activeChar={playing || activeIndex === null ? undefined : plainText[activeIndex]}
        activeCipherChar={playing || activeIndex === null ? undefined : cipherText[activeIndex]}
      />
    </div>
  );
}

/**
 * A letter that, when it changes, slides out to the left as the new one slides
 * in from the right. Given a `shift`, it only slides when that changes too:
 * filling an empty spot during playback scales the letter in, and any other
 * change swaps it straight. If it changes again before the slide is over, as when
 * dragging the slider quickly, it swaps straight to the new letter instead.
 * There are only ever two elements, so slides never pile up.
 */
function SlidingLetter({
  letter,
  shift,
  playing = false,
  delay = 0,
  instant = false,
}: {
  letter: string | null;
  shift?: number;
  playing?: boolean;
  /** Seconds to hold back scaling in. */
  delay?: number;
  /** Swap straight to each new letter. */
  instant?: boolean;
}) {
  const incoming = useRef<HTMLSpanElement>(null);
  const outgoing = useRef<HTMLSpanElement>(null);
  const shown = useRef(letter);
  const shownShift = useRef(shift);
  const changedAt = useRef(Number.NEGATIVE_INFINITY);
  const slides = useRef<Animation[]>([]);

  useLayoutEffect(() => {
    const previous = shown.current;
    const shifted = shift === undefined || shift !== shownShift.current;
    // Noted even if this letter stays, as a space does.
    shownShift.current = shift;
    if (previous === letter || !incoming.current || !outgoing.current) return;
    const now = performance.now();
    const rapid = now - changedAt.current < LETTER_SLIDE_MS;
    shown.current = letter;
    changedAt.current = now;

    for (const slide of slides.current) slide.cancel();
    slides.current = [];
    if (rapid || instant) return;

    const timing = { duration: LETTER_SLIDE_MS, easing: "ease-out" };
    if (playing && previous === null) {
      slides.current = [
        incoming.current.animate(
          [
            { transform: "scale(0)", opacity: 0 },
            { transform: "scale(1)", opacity: 1 },
          ],
          // Filled backwards, so the letter stays unseen through the delay.
          { ...timing, delay: delay * 1000, fill: "backwards" },
        ),
      ];
      return;
    }
    if (!shifted) return;
    outgoing.current.textContent = previous;
    slides.current = [
      outgoing.current.animate(
        [
          { transform: "translateX(0)", opacity: 1 },
          { transform: "translateX(-100%)", opacity: 0 },
        ],
        timing,
      ),
      incoming.current.animate(
        [
          { transform: "translateX(100%)", opacity: 0 },
          { transform: "translateX(0)", opacity: 1 },
        ],
        timing,
      ),
    ];
  }, [letter, shift, playing, delay, instant]);

  return (
    <>
      {/* The old letter, filled in above and only visible while it slides. */}
      <span ref={outgoing} aria-hidden="true" className="absolute inset-0 grid place-items-center opacity-0" />
      <span ref={incoming} className="absolute inset-0 grid place-items-center">
        {letter}
      </span>
    </>
  );
}

/**
 * The message, one column per character: the character above, what it becomes
 * below. Hovering or focusing a column picks that pair out on the wheel.
 */
function PairRow({
  plainText,
  cipherText,
  activeIndex,
  setActiveIndex,
  solved = false,
  keyText,
  encodedUpTo,
  fade = true,
  shift,
  instant,
}: {
  plainText: string;
  cipherText: string;
  activeIndex: number | null;
  setActiveIndex: Dispatch<SetStateAction<number | null>>;
  solved?: boolean;
  /** A key letter to show above each character, if the shift varies. */
  keyText?: string;
  /** While playing, the characters after this one are not encoded yet. */
  encodedUpTo?: number;
  /** Fade every other pair while one is active. */
  fade?: boolean;
  /** The one shift for every character, if so: only changing it slides letters. */
  shift?: number;
  /** Swap letters with no animation. */
  instant?: boolean;
}) {
  const ink = useDraw();
  const faded = fade && activeIndex !== null;
  // Moving between pairs keeps the pointer on the last one; it goes back to
  // the resting pair only once the mouse leaves the message entirely.
  return (
    <div
      className={`flex flex-wrap justify-center font-medium text-sm sm:text-base max-w-[500px] ${
        // Keyed pairs sit a cell higher on the grid, moved rather than
        // spaced, and the wheel comes up two cells to meet them.
        keyText ? "gap-y-12 pt-6 lg:-translate-y-8 lg:-mb-16" : "gap-y-6"
      }`}
      onMouseLeave={() => setActiveIndex(null)}
    >
      {toWords(plainText).map(({ word, start }) => (
        // Words run together, with no gap for the spaces between them.
        <span key={start} className="contents">
          {[...word].map((char, offset) => {
            const index = start + offset;
            const active = index === activeIndex;
            const encoded = encodedUpTo === undefined || index <= encodedUpTo;
            return (
              // biome-ignore lint/a11y/noNoninteractiveTabindex: focusing a pair shows it on the wheel
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: characters repeat
                key={offset}
                tabIndex={0}
                aria-label={`${char} becomes ${cipherText[index]}${keyText ? ` with key letter ${keyText[index]}` : ""}`}
                onMouseEnter={() => setActiveIndex(index)}
                onFocus={() => setActiveIndex(index)}
                onBlur={() => setActiveIndex((current) => (current === index ? null : current))}
                // Keyed rows are a cell apart, to fill cells of the grid.
                className={`relative grid ${keyText ? "gap-y-8" : "gap-y-4"} rounded-full cursor-default outline-offset-4 focus-visible:outline-2 focus-visible:outline-blue-8`}
              >
                {keyText && (
                  <span
                    // As tall as a grid cell, and resting on the chip, to centre in the
                    // cell above it.
                    className={`absolute bottom-full inset-x-0 h-8 grid place-items-center ${
                      active ? "text-gray-12" : faded ? "text-gray-8" : "text-gray-11"
                    }`}
                  >
                    {keyText[index]}
                  </span>
                )}
                {/* Joins the active pair, like the pointer on the wheel. */}
                {active && (
                  <span className="absolute left-1/2 inset-y-3.5 sm:inset-y-4 w-px bg-gray-12" />
                )}
                <span
                  className={`relative grid place-items-center size-7 sm:size-8 rounded-full ${
                    active
                      ? "bg-gray-12 text-gray-1"
                      : faded
                        ? "bg-gray-2 text-gray-8 inset-ring inset-ring-gray-6"
                        : "bg-gray-4 inset-ring inset-ring-gray-12"
                  }`}
                >
                  {char}
                </span>
                <span
                  className={`relative size-7 sm:size-8 rounded-full overflow-hidden ${keyText ? "lg:-translate-y-4" : ""} ${
                    active && !encoded
                      ? "bg-surface inset-ring inset-ring-gray-12"
                      : active
                        ? "bg-gray-12 text-gray-1"
                        : faded
                          ? "bg-surface text-gray-8 inset-ring inset-ring-gray-6"
                          : solved
                            ? "bg-blue-9 text-white inset-ring inset-ring-gray-12"
                            : "bg-surface inset-ring inset-ring-gray-12"
                  }`}
                >
                  <SlidingLetter
                    letter={encoded ? cipherText[index] : null}
                    shift={shift}
                    instant={instant}
                    playing={encodedUpTo !== undefined}
                    // A letter waits for its line to be drawn on the wheel:
                    // every one when keyed, else the first time it's read.
                    delay={index === encodedUpTo && (keyText || plainText.indexOf(char) === index) ? ink.duration : 0}
                  />
                </span>
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}

export function CaesarControls() {
  const [shift, setShift] = useAtom(shiftAtom);
  const active = useIsSectionActive();

  return (
    <div className="text-base">
      <Slider
        variant="boxed"
        label="Shift"
        max={MAX_SHIFT}
        disabled={!active}
        value={shift}
        action={<CaesarPlayButton disabled={!active} />}
        onChange={(next) => {
          playLockTicks(next - shift);
          setShift(next);
        }}
      />
    </div>
  );
}

// How the dev toolbars look.
const DEV_TOOLBAR =
  "flex flex-wrap items-end justify-center gap-3 rounded-lg bg-gray-2 p-3 font-mono text-xs text-gray-11 shadow-lg ring ring-border";
const DEV_FIELD = "h-7 rounded border border-gray-7 bg-surface px-2 text-gray-12 disabled:text-gray-9";

/**
 * Puts the wheel in any state: the cipher's arguments, and either at rest or
 * held on one step of the animation.
 */
function DevControls() {
  const { input, shift, setInput, setShift, minShift, maxShift } = useCipherArgs();
  const [playIndex, setPlayIndex] = useAtom(playIndexAtom);
  const setHeld = useSetAtom(playHeldAtom);
  const animating = playIndex !== null;

  // The playback's steps: just before the first letter, then each letter.
  const stepsOf = (text: string) => [
    -1,
    ...[...text.toUpperCase()].flatMap((char, index) => (ALPHABET.includes(char) ? [index] : [])),
  ];
  const steps = stepsOf(input);
  const step = animating ? Math.max(steps.indexOf(playIndex), 0) : 0;
  const hold = (next: number, within = steps) => {
    setHeld(true);
    setPlayIndex(within[Math.max(0, Math.min(next, within.length - 1))]);
  };

  return (
    <div className={DEV_TOOLBAR}>
      <label className="grid gap-1">
        input
        <input
          className={`${DEV_FIELD} w-44`}
          value={input}
          onChange={(event) => {
            const next = event.target.value.toUpperCase();
            setInput(next);
            // Stay on the same step of the new text.
            if (animating) hold(step, stepsOf(next));
          }}
        />
      </label>
      <label className="grid gap-1">
        shift
        <input
          type="number"
          className={`${DEV_FIELD} w-16`}
          min={minShift}
          max={maxShift}
          value={shift}
          onChange={(event) => setShift(Math.max(minShift, Math.min(Math.round(Number(event.target.value)), maxShift)))}
        />
      </label>
      <label className="grid gap-1">
        state
        <select
          className={DEV_FIELD}
          value={animating ? "animating" : "rest"}
          onChange={(event) => {
            if (event.target.value === "animating") hold(0);
            else setPlayIndex(null);
          }}
        >
          <option value="rest">rest</option>
          <option value="animating">animating</option>
        </select>
      </label>
      {animating && (
        <label className="grid gap-1">
          step {step}/{steps.length - 1}
          <input
            type="range"
            className="h-7 w-32"
            min={0}
            max={steps.length - 1}
            value={step}
            onChange={(event) => hold(Number(event.target.value))}
          />
        </label>
      )}
    </div>
  );
}

export const CaesarDevToolbar = import.meta.env.DEV ? DevControls : () => null;

// On small screens, the figure shows up right below its slider.
CaesarControls.figurePlacement = "after" satisfies FigurePlacement;

/** The receiver's controls: the same shift, run backwards to undo it. */
export function CaesarDecryptControls() {
  const [shift, setShift] = useAtom(decryptShiftAtom);
  const solved = isUndone(useAtomValue(shiftAtom), shift);
  const active = useIsSectionActive();

  return (
    <div className="text-base">
      <Slider
        variant="boxed"
        label="Shift"
        disabled={!active}
        value={shift}
        min={-MAX_SHIFT}
        highlighted={solved}
        max={0}
        action={<CaesarPlayButton disabled={!active} />}
        onChange={(next) => {
          playLockTicks(next - shift);
          setShift(next);
        }}
      />
    </div>
  );
}

CaesarDecryptControls.figurePlacement = "after" satisfies FigurePlacement;

const MAX_SHIFT = ALPHABET.length - 1;

/** The attacker's controls: try every key on the intercepted message. */
export function CaesarBreakControls() {
  const [guess, setGuess] = useAtom(guessAtom);
  const [mystery, setMystery] = useAtom(mysteryAtom);
  const active = useIsSectionActive();

  // Any message but the one showing, with the guess started over.
  const newText = () => {
    const others = MYSTERIES.filter(({ message }) => message !== mystery.message);
    setMystery({ ...others[Math.floor(Math.random() * others.length)], picked: true });
    setGuess(0);
  };

  return (
    <div className="grid gap-y-3 text-base">
      <Slider
        variant="boxed"
        label="Key"
        max={MAX_SHIFT}
        disabled={!active}
        value={guess}
        highlighted={guess === mystery.key}
        onChange={(next) => {
          playLockTicks(next - guess);
          setGuess(next);
        }}
      />
      <CropButton className="justify-self-start" disabled={!active} onClick={newText}>
        New text
      </CropButton>
    </div>
  );
}

CaesarBreakControls.figurePlacement = "after" satisfies FigurePlacement;

/** The Caesar figure's play button, shared by both of its sections. */
function CaesarPlayButton({ disabled }: { disabled: boolean }) {
  const [playIndex, setPlayIndex] = useAtom(playIndexAtom);
  return (
    <SliderPlayButton
      disabled={disabled}
      playing={playIndex !== null}
      onToggle={() => setPlayIndex(playIndex === null ? -1 : null)}
    />
  );
}

// A fixed starting key, so the server and the browser draw the same wheel.
const INITIAL_KEY = { letters: "QWERTYUIOPASDFGHJKLZXCVBNM" };

type SubstitutionKey = typeof INITIAL_KEY;
// Shared by the substitution figure and its buttons in the text.
const substitutionKeyAtom = atom<SubstitutionKey>(INITIAL_KEY);
const substitutionPlayAtom = atom(null as number | null);

function shuffle(symbols: string) {
  const chars = [...symbols];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function substitute(text: string, key: SubstitutionKey) {
  return [...text]
    .map((char) => {
      const letter = ALPHABET.indexOf(char);
      return letter >= 0 ? key.letters[letter] : char;
    })
    .join("");
}

/**
 * The angle of each symbol of a key around its ring. When the key changes,
 * each symbol springs the short way round to its new slot.
 */
function useSlotAngles(key: string) {
  const step = 360 / key.length;
  const [angles] = useState(
    () => new Map([...key].map((char, slot) => [char, motionValue(slot * step)])),
  );
  useEffect(() => {
    const animations = [...key].map((char, slot) => {
      const angle = angles.get(char) as MotionValue<number>;
      const current = angle.get();
      return animate(angle, current + mod(slot * step - current + 180, 360) - 180, {
        type: "spring",
        ...SPRING,
      });
    });
    return () => {
      for (const animation of animations) animation.stop();
    };
  }, [angles, key, step]);
  return angles;
}

/**
 * A scrambled ring: each symbol sits at its own angle rather than an even step.
 * White chips outlined in ink, like the shifted ring, with `highlighted` picked
 * out in solid ink.
 */
function KeyRing({
  symbols,
  angles,
  radius,
  highlighted,
  ...symbol
}: Omit<RingProps, "angle" | "variant" | "faded" | "keep"> & {
  angles: Map<string, MotionValue<number>>;
  highlighted?: string;
}) {
  return (
    <g>
      {[...symbols].map((char) => (
        <Orbiting key={char} offset={0} radius={radius} angle={angles.get(char) as MotionValue<number>}>
          <Symbol char={char} styles={char === highlighted ? DOT_STYLES.dark : DOT_STYLES.shifted} hairline {...symbol} />
        </Orbiting>
      ))}
    </g>
  );
}

/**
 * One line per pair, from each plain symbol out to the slot holding its
 * substitute. The lines stay put; a shuffle moves the substitutes along them.
 */
function PairLines({ symbols, from, to }: { symbols: string; from: number; to: number }) {
  const step = 360 / symbols.length;
  return (
    <g>
      {[...symbols].map((char, index) => {
        const start = polar(index * step, from);
        const end = polar(index * step, to);
        return (
          <g key={char}>
            <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} className="stroke-gray-12" {...HAIRLINE} />
            {/* Marks the slot, visible while its substitute is away. */}
            <circle cx={end.x} cy={end.y} r={0.6} className="fill-gray-12" />
          </g>
        );
      })}
    </g>
  );
}

/**
 * The Caesar wheel, but with the inner ring scrambled instead of turned: each
 * letter can stand for any other, not just the one a fixed distance
 * along.
 */
export function SubstitutionCipher() {
  const key = useAtomValue(substitutionKeyAtom);
  const plainText = useAtomValue(messageAtom).toUpperCase();
  const cipherText = substitute(plainText, key);
  const letterAngles = useSlotAngles(key.letters);

  // Hovering or focusing a character picks its pair out in solid ink, as does
  // playing through the message.
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [playIndex, setPlayIndex] = useAtom(substitutionPlayAtom);
  usePlayback(plainText, playIndex, setPlayIndex);
  const playing = playIndex !== null;
  const activeIndex = playing ? (playIndex >= 0 ? playIndex : null) : hoverIndex;
  // Stop playing if the figure moves on to another section.
  useEffect(() => () => setPlayIndex(null), [setPlayIndex]);
  const activeChar = activeIndex === null ? undefined : plainText[activeIndex];
  const activeCipherChar = activeIndex === null ? undefined : cipherText[activeIndex];
  const dotsId = `dots${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const visual = useRef<HTMLDivElement>(null);
  const grid = useGridLayout(visual);
  const step = 360 / ALPHABET.length;

  return (
    <div
      ref={visual}
      className={`grid gap-y-8 justify-items-center w-full ${GRID_LAYOUT_DEFAULT}`}
      style={grid.gap === null ? undefined : { rowGap: grid.gap, transform: `translateY(${grid.offset}px)` }}
    >
      {/* The message above the wheel: each character over what it becomes. */}
      <PairRow
        fade={false}
        plainText={plainText}
        cipherText={cipherText}
        activeIndex={activeIndex}
        setActiveIndex={setHoverIndex}
        encodedUpTo={playing ? playIndex : undefined}
      />

      <svg
        aria-label={`Substitution cipher wheel: ${[...ALPHABET]
          .map((char) => `${char} becomes ${substitute(char, key)}`)
          .join(", ")}`}
        className="block w-full max-w-[500px] h-auto aspect-square overflow-visible font-medium select-none"
        role="img"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
      >
        <defs>
          <BandDots id={dotsId} />
        </defs>
        {/* The same face as the Caesar wheel: the paper's color behind the
            rings, a dotted band under the key, and the plain ring's edge. */}
        <path d={annulus(BAND_INNER_RADIUS, OUTER_RADIUS)} fillRule="evenodd" className="fill-page lg:fill-gray-1" />
        <path d={annulus(BAND_INNER_RADIUS, BAND_OUTER_RADIUS)} fillRule="evenodd" fill={`url(#${dotsId})`} />
        <circle cx={CENTER} cy={CENTER} r={BAND_INNER_RADIUS} className="fill-none stroke-gray-12" {...HAIRLINE} />
        {/* The band's outer edge, broken wherever a pair's line crosses it. */}
        <path
          d={circleBrokenAt(BAND_OUTER_RADIUS, [...ALPHABET].map((_, index) => index * step))}
          className="fill-none stroke-gray-12"
          {...HAIRLINE}
        />
        <circle cx={CENTER} cy={CENTER} r={OUTER_RADIUS} className="fill-none stroke-gray-12" {...HAIRLINE} />

        {/* A line from each plain symbol to the one it becomes, under the
            chips. */}
        <PairLines symbols={ALPHABET} from={OUTER_RADIUS} to={INNER_RADIUS} />

        <Ring symbols={ALPHABET} radius={OUTER_RADIUS} dotRadius={3.8} fontSize={4} variant="plain" hairline highlighted={activeChar} />
        <KeyRing symbols={key.letters} angles={letterAngles} radius={INNER_RADIUS} dotRadius={3.2} fontSize={3.6} highlighted={activeCipherChar} />
      </svg>

    </div>
  );
}

/** The substitution figure's buttons, set in the text beside it. */
export function SubstitutionControls() {
  const setKey = useSetAtom(substitutionKeyAtom);
  const [playIndex, setPlayIndex] = useAtom(substitutionPlayAtom);
  const active = useIsSectionActive();
  const playing = playIndex !== null;

  return (
    <div className="flex gap-3">
      <CropButton
        className="w-8 px-0!"
        aria-label={playing ? "Stop" : "Play"}
        disabled={!active}
        onClick={() => setPlayIndex(playing ? null : -1)}
      >
        <svg
          viewBox="0 0 16 16"
          // The triangle sits right of centre in its viewBox; the square doesn't.
          className={`size-4 fill-current ${playing ? "" : "-translate-x-px"}`}
          aria-hidden="true"
        >
          {playing ? (
            <rect x="3.5" y="3.5" width="9" height="9" rx="1.5" />
          ) : (
            <path d="M5 3.2v9.6a.8.8 0 0 0 1.2.7l7.6-4.8a.8.8 0 0 0 0-1.4L6.2 2.5A.8.8 0 0 0 5 3.2Z" />
          )}
        </svg>
      </CropButton>
      <CropButton
        disabled={!active}
        onClick={() => setKey((current) => ({ letters: shuffle(current.letters) }))}
      >
        Shuffle key
      </CropButton>
    </div>
  );
}

// On small screens, the figure shows up right below its buttons.
SubstitutionControls.figurePlacement = "after" satisfies FigurePlacement;

// A fixed starting key, so the server and the browser agree.
// How far through the article's steps the reader is (0 is none of them), and
// whether they're playing.
const walkAtom = atom({ step: 0, playing: false });
// How many of them the figure shows done: the steps' ruler says, as it trails
// the current step until that one plays.
const walkShownAtom = atom(0);
// How long after the plain letter the key letter fills, in seconds.
const KEY_STAGGER = 0.3;
const WALK_STEP_MS = 750;
// Where the article's encrypting buttons have got to: a message, a letter of it,
// and which of the three steps that letter is on. It stays on the last one once
// it's run out, and is null until a button is pressed.
type Encrypting = { message: string; index: number; stage: number; running: boolean };
const encryptAtom = atom(null as Encrypting | null);

/**
 * The article's steps for encrypting the first letter, which the figure follows:
 * pairing it with its key letter, turning the wheel, then reading off the
 * result.
 */
export function VigenereSteps({ children }: { children: ReactNode }) {
  const items = listItems(children);
  const [{ step, playing }, setWalk] = useAtom(walkAtom);
  const setShown = useSetAtom(walkShownAtom);
  const [encrypting, setEncrypting] = useAtom(encryptAtom);

  useEffect(() => {
    if (!encrypting?.running) return;
    const { message, index, stage } = encrypting;
    const timeout = setTimeout(() => {
      if (stage < 3) setEncrypting({ ...encrypting, stage: stage + 1 });
      else if (index < message.length - 1) setEncrypting({ ...encrypting, index: index + 1, stage: 1 });
      else setEncrypting({ ...encrypting, running: false });
    }, WALK_STEP_MS);
    return () => clearTimeout(timeout);
  }, [encrypting, setEncrypting]);
  useEffect(() => () => setEncrypting(null), [setEncrypting]);
  useEffect(() => {
    if (!playing) return;
    const timeout = setTimeout(
      () => setWalk(step < items.length ? { step: step + 1, playing } : { step, playing: false }),
      WALK_STEP_MS,
    );
    return () => clearTimeout(timeout);
  }, [step, playing, items.length, setWalk]);
  useEffect(
    () => () => {
      setWalk({ step: 0, playing: false });
      setShown(0);
    },
    [setWalk, setShown],
  );

  return (
    <StepList
      items={items}
      onCover={setShown}
      step={step}
      playing={playing}
      duration={WALK_STEP_MS}
      onSelect={(next) => {
        if (next === step) return;
        setWalk({ step: next, playing: false });
        setEncrypting(null);
      }}
      onToggle={(from) => {
        setWalk(playing ? { step, playing: false } : { step: from, playing: true });
        setEncrypting(null);
      }}
    />
  );
}

/**
 * Runs the letters of `message` from `from` on through the article's three
 * steps, in the figure.
 */
function RunButton({ message, from, children }: { message: string; from: number; children: ReactNode }) {
  const [encrypting, setEncrypting] = useAtom(encryptAtom);
  const setWalk = useSetAtom(walkAtom);
  const active = useIsSectionActive();
  const running = encrypting !== null && encrypting.running && encrypting.message === message;

  return (
    <CropButton
      className="justify-self-start"
      disabled={!active}
      onClick={() => {
        setWalk({ step: 0, playing: false });
        setEncrypting(running ? null : { message, index: from, stage: 1, running: true });
      }}
    >
      {running ? "Stop" : children}
    </CropButton>
  );
}

/** Carries the encryption on from the letter the article's steps work through. */
export function EncryptButton() {
  return (
    <RunButton message={VIGENERE_MESSAGE} from={1}>
      Encrypt
    </RunButton>
  );
}

EncryptButton.figurePlacement = "before" satisfies FigurePlacement;

/** Encrypts past the key's length, where the key starts over. */
export function ContinueButton() {
  return (
    <RunButton message={VIGENERE_LONG_MESSAGE} from={VIGENERE_MESSAGE.length}>
      Continue encrypting
    </RunButton>
  );
}
// On small screens, the figure sits right above the button that drives it.
ContinueButton.figurePlacement = "before" satisfies FigurePlacement;

// On small screens, the figure sits right above the steps.
VigenereSteps.figurePlacement = "before" satisfies FigurePlacement;

// The article's example.
const VIGENERE_MESSAGE = "SECRET";
// Twice as long as the key, so it goes round exactly twice.
const VIGENERE_LONG_MESSAGE = "SECRETGARDEN";
const VIGENERE_KEY = "BRIDGE";

/**
 * The key letter for each character of `text`: the key repeated over the
 * letters, skipping everything else.
 */
function spreadKey(text: string, key: string) {
  let next = 0;
  return [...text]
    .map((char) => (ALPHABET.includes(char) ? key[next++ % key.length] : " "))
    .join("");
}

/** How far a key letter shifts: its index in the alphabet, so A is 0. */
const keyShift = (letter: string) => ALPHABET.indexOf(letter);

function vigenere(text: string, keyText: string) {
  return [...text].map((char, index) => encrypt(char, keyShift(keyText[index]))).join("");
}

/**
 * The Caesar wheel with a different shift for each character, read off a
 * repeating key: A shifts by 1, B by 2, and so on. Hovering a character turns
 * the wheel to its shift.
 */
export function VigenereCipher() {
  // Beside the text, one figure follows the steps and both buttons. On small
  // screens each has a figure of its own, which follows only that one.
  const { activeSection, slot } = useScroller();
  const isWide = useIsWide();
  // The button this figure belongs to, if it's one of theirs: the second
  // figure of the first section, or the second section's.
  const button = isWide
    ? null
    : activeSection === 1
      ? { message: VIGENERE_LONG_MESSAGE, from: VIGENERE_MESSAGE.length }
      : slot === 1
        ? { message: VIGENERE_MESSAGE, from: 1 }
        : null;
  const stored = useAtomValue(encryptAtom);
  const followed = isWide || (button !== null && stored?.message === button.message);
  const encrypting = followed ? stored : null;
  const plainText = encrypting?.message ?? button?.message ?? VIGENERE_MESSAGE;
  const keyText = spreadKey(plainText, VIGENERE_KEY);
  const cipherText = vigenere(plainText, keyText);
  const walked = useAtomValue(walkShownAtom);
  // Until its button is pressed, a button's figure shows where it carries on
  // from: the letter before, done.
  const shown = button ? 3 : walked;
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  // Only playing the steps animates them: choosing one shows it at once. The
  // pills still animate the figure, until the steps next change it.
  const { playing } = useAtomValue(walkAtom);
  const [pilled, setPilled] = useState(false);
  const progress = encrypting ? `${encrypting.index}.${encrypting.stage}` : `${shown}`;
  const [lastProgress, setLastProgress] = useState(progress);
  if (lastProgress !== progress) {
    setLastProgress(progress);
    setPilled(false);
  }
  if (hoverIndex !== null && !pilled) setPilled(true);
  const instant = !playing && !encrypting?.running && !pilled;
  // Which of the article's three steps to show, and of which letter, unless a
  // character is picked.
  const walking = hoverIndex === null ? (encrypting?.stage ?? shown) : 0;
  const letter = encrypting?.index ?? (button ? button.from - 1 : 0);
  const activeIndex = walking ? letter : hoverIndex;
  // The first step only pairs the letters, so the wheel stays where it was:
  // unturned in the article's steps, and on the letter before's shift when the
  // encryption carries on.
  const turned = walking === 1 ? (encrypting ? letter - 1 : null) : activeIndex;
  const shift = turned === null ? 0 : keyShift(keyText[turned]);
  // The steps mark the pair as the Caesar wheel does when playing: the plain
  // letter fills, then the line draws to what it becomes. The key letter is
  // ringed on the other ring all the way through. Hovering points at the pair
  // instead.
  const drawn = walking ? plainText[letter] : undefined;
  const pointed = walking ? null : activeIndex;

  const visual = useRef<HTMLDivElement>(null);
  const grid = useGridLayout(visual);

  return (
    <PaceContext.Provider value={VIGENERE_PACE}>
      <div
        ref={visual}
        className="grid gap-y-8 justify-items-center w-full"
        style={grid.gap === null ? undefined : { rowGap: grid.gap, transform: `translateY(${grid.offset}px)` }}
      >
        {/* The message above the wheel: each character under its key letter. */}
        <PairRow
          fade={false}
          plainText={plainText}
          cipherText={cipherText}
          keyText={keyText}
          activeIndex={activeIndex}
          setActiveIndex={setHoverIndex}
          instant={instant}
          encodedUpTo={walking ? (walking < 3 ? letter - 1 : letter) : undefined}
        />
        <CaesarWheel
          shift={shift}
          restingText={drawn}
          playStep={drawn === undefined ? undefined : walking === 3 ? 0 : -1}
          keyChar={walking ? keyText[letter] : undefined}
          shortArm={walking > 0 || activeIndex === null}
          instant={instant}
          zeroMark
          activeChar={pointed === null ? undefined : plainText[pointed]}
          activeCipherChar={pointed === null ? undefined : cipherText[pointed]}
        />
      </div>
    </PaceContext.Provider>
  );
}

// The letter on the one-time pad's sheet, a paragraph per line.
const PAD_LETTER = [
  "DEAR ALICE,",
  "IF YOU ARE READING THIS THEN THE KEY ARRIVED SAFELY. MEET ME BY THE OLD LIGHTHOUSE ON THE FIRST FRIDAY OF NEXT MONTH, JUST AFTER THE SUN GOES DOWN.",
  "BRING THE SECOND NOTEBOOK AND TELL NOBODY WHERE YOU ARE GOING. IF ANYONE FOLLOWS YOU, WALK STRAIGHT PAST ME AND BUY A NEWSPAPER INSTEAD.",
  "BURN THIS PAGE AND THE KEY AS SOON AS YOU HAVE READ THEM. NEITHER ONE CAN EVER BE USED AGAIN.",
  "YOURS, BOB",
];

// One shift per letter, more than the letter needs, so none is used twice.
// Seeded to start with, so the server and the browser agree.
const PAD_LENGTH = 512;
function seededPad(seed: number) {
  let state = seed;
  return Array.from({ length: PAD_LENGTH }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state >>> 16) % ALPHABET.length;
  });
}
const padAtom = atom(seededPad(7));

/**
 * Where the reader or the dev toolbar has put the pad, or null to play as it
 * comes into view: waiting below the letter, or laid over it, `y` short of
 * covering it all.
 * `slide` is whether it slides there or jumps.
 */
type HeldPad = { state: "idle" | "overlaid"; y: number; slide: boolean };
const heldPadAtom = atom(null as HeldPad | null);

// How long the pad waits once in view, then takes to slide over the letter, and
// each character to change as it's covered. With a new key they all change again,
// line by line and left to right. In seconds.
const PAD_WAIT = 0.4;
const PAD_SLIDE = 0.7;
// How far the pad is turned once laid down, in degrees: enough to look placed by
// hand, but not to take the shifts away from their letters.
const PAD_TILT = -1.2;
const PAD_LINE_STAGGER = 0.05;
const PAD_COLUMN_STAGGER = 0.008;
const PAD_TICK = 0.22;

// A page 12 cells of the paper's grid wide and 17 tall, within a hair of A4's
// shape, and the grid of characters typed on it.
const PAGE = { width: 12 * GRID_SIZE, height: 17 * GRID_SIZE };
const CHAR = { width: 13, height: 28, columns: 26 };
// How far below the letter the pad waits, a cell under it.
const PAD_DROP = PAGE.height + GRID_SIZE;
const PAGE_MARGIN = (PAGE.width - CHAR.columns * CHAR.width) / 2;

/** Every character of the letter at its place on the page. */
function typeset(paragraphs: string[]) {
  const cells: { char: string; column: number; line: number; place: number | null }[] = [];
  let line = 0;
  // Each letter's place among the letters, which is its place in the key.
  let count = 0;
  for (const paragraph of paragraphs) {
    let column = 0;
    for (const word of paragraph.split(" ")) {
      if (column > 0 && column + 1 + word.length > CHAR.columns) {
        column = 0;
        line++;
      } else if (column > 0) column++;
      for (const char of word) {
        cells.push({ char, column, line, place: ALPHABET.includes(char) ? count++ : null });
        column++;
      }
    }
    line++;
  }
  return cells;
}

const PAD_CELLS = typeset(PAD_LETTER);
// Where the first line's letters sit, centring the text down the page.
const PAGE_TOP = (PAGE.height - (PAD_CELLS[PAD_CELLS.length - 1].line + 1) * CHAR.height) / 2 + 12;

const PAD_LINES = Array.from({ length: PAD_CELLS[PAD_CELLS.length - 1].line + 1 }, (_, line) => line);

/** The nearest place to `y` that the pad can be put. */
const padWithin = (y: number, max = PAD_DROP) => Math.max(0, Math.min(Math.round(y), max));

const cellX = (column: number) => PAGE_MARGIN + column * CHAR.width + CHAR.width / 2;
const cellY = (line: number) => PAGE_TOP + line * CHAR.height;

/**
 * `plain`, counting through the alphabet to `shift` letters on while `covered`,
 * and back when not. It changes as soon as it's covered, but waits `delay`
 * seconds to change to a new shift.
 */
function TickingLetter({ plain, shift, covered, delay }: { plain: string; shift: number; covered: boolean; delay: number }) {
  const [offset, setOffset] = useState(0);
  const current = useRef(0);
  const wasCovered = useRef(covered);
  const target = covered ? shift : 0;
  useEffect(() => {
    const rekeyed = wasCovered.current === covered;
    wasCovered.current = covered;
    const animation = animate(current.current, target, {
      duration: PAD_TICK,
      delay: rekeyed ? delay : 0,
      ease: "easeOut",
      onUpdate: (value) => {
        current.current = value;
        setOffset(Math.round(value));
      },
    });
    return () => animation.stop();
  }, [target, covered, delay]);
  return encrypt(plain, offset);
}

/**
 * How far to move `element` so its top left corner lands where two of the
 * paper's grid lines cross, while the sticky figure it tops rests at the top of
 * its sheet. Nothing below lg, where there's no grid.
 */
export function useSnapToGrid(ref: React.RefObject<HTMLElement | null>) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const element = ref.current;
    const grid = element?.closest("[data-paper]")?.querySelector<HTMLElement>("[data-paper-grid]");
    let sticky = element?.parentElement ?? null;
    while (sticky && getComputedStyle(sticky).position !== "sticky") sticky = sticky.parentElement;
    const figure = sticky?.parentElement;
    if (!element || !grid || !sticky || !figure) return;

    // The shortest way from `at` to a line, lines being at `line` and every
    // GRID_SIZE from it.
    const toLine = (at: number, line: number) => mod(line - at + GRID_SIZE / 2, GRID_SIZE) - GRID_SIZE / 2;
    const measure = () => {
      if (grid.offsetParent === null) {
        setOffset({ x: 0, y: 0 });
        return;
      }
      const current = new DOMMatrix(getComputedStyle(element).transform);
      const box = element.getBoundingClientRect();
      const gridBox = grid.getBoundingClientRect();
      const restingTop =
        figure.getBoundingClientRect().top +
        Number.parseFloat(getComputedStyle(figure).paddingTop) +
        (box.top - current.m42 - sticky.getBoundingClientRect().top) -
        gridBox.top;
      setOffset({
        // A line runs down the grid's middle, and across it half a cell down.
        x: toLine(box.left - current.m41, gridBox.left + gridBox.width / 2),
        y: toLine(restingTop, GRID_SIZE / 2),
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [ref]);
  return offset;
}

/**
 * The one-time pad: a letter on a sheet of paper, and below it a see-through
 * sheet with a random shift for each letter, just below its place. When the
 * text beside it arrives (on small screens, when it comes into view), the second
 * is laid over the first, a little askew. Each letter moves on by
 * its shift as the pad covers it. The pad can be dragged up and down, and stays
 * where it's left.
 */
export function OneTimePad() {
  const pad = useAtomValue(padAtom);
  const figure = useRef<HTMLDivElement>(null);
  // Beside the text, it goes by where the text is, as long as any of it shows.
  const { reached } = useScroller();
  const isWide = useIsWide();
  const partlyInView = useInView(figure);
  const mostlyInView = useInView(figure, { amount: 0.6 });
  const shown = isWide ? reached && partlyInView : mostlyInView;
  const offset = useSnapToGrid(figure);
  const [held, setHeld] = useAtom(heldPadAtom);
  // Leaving lets go of the pad, so it plays again on the way back.
  useEffect(() => {
    if (!shown) setHeld(null);
    return () => setHeld(null);
  }, [shown, setHeld]);
  const target = held ? (held.state === "idle" ? PAD_DROP : held.y) : shown ? 0 : PAD_DROP;
  const slide = held?.slide ?? true;
  const wait = !held && shown ? PAD_WAIT : 0;

  // How far down from covering the page the pad is.
  const y = useMotionValue(PAD_DROP);
  useEffect(() => {
    if (!slide) {
      y.set(target);
      return;
    }
    const animation = animate(y, target, { duration: PAD_SLIDE, delay: wait, ease: [0.32, 0.72, 0, 1] });
    return () => animation.stop();
  }, [y, target, slide, wait]);
  const transform = useTransform(y, (value) => {
    const drop = value / PAD_DROP;
    // Waiting a cell below, less the pixel the two pages' edges share.
    return `translateY(calc((100% + ${GRID_SIZE - 1}px) * ${drop})) rotate(${PAD_TILT * (1 - drop)}deg)`;
  });
  // How many of the letter's lines are under the pad.
  const [overlap, setOverlap] = useState(0);
  useMotionValueEvent(y, "change", (value) => {
    setOverlap(PAD_LINES.filter((line) => cellY(line) > value).length);
  });
  const page = `0 0 ${PAGE.width} ${PAGE.height}`;

  // Where the pointer and the pad were when the pad was picked up.
  const grab = useRef<{ pointer: number; y: number } | null>(null);
  const pickUp = (event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    grab.current = { pointer: event.clientY, y: y.get() };
    setHeld({ state: "overlaid", y: padWithin(y.get()), slide: false });
  };
  const drag = (event: React.PointerEvent<HTMLElement>) => {
    const element = figure.current;
    if (!grab.current || !element) return;
    const scale = element.offsetWidth / (PAGE.width + 1);
    // Where the pad is clipped to the page, a strip stays in reach.
    const clipped = getComputedStyle(element).clipPath !== "none";
    const next = grab.current.y + (event.clientY - grab.current.pointer) / scale;
    setHeld({ state: "overlaid", y: padWithin(next, clipped ? PAGE.height - 2 * GRID_SIZE : PAD_DROP), slide: false });
  };
  const letGo = () => {
    grab.current = null;
  };

  return (
    // A pixel more than the page's cells each way, so its edges lie over the
    // grid lines at both ends. On small screens the pad is clipped to just past
    // the page, to stay off the text below but keep its tilted corners.
    <div
      ref={figure}
      className="relative w-[385px] max-w-[calc(100%-2rem)] aspect-[385/545] mx-auto font-mono select-none max-lg:[clip-path:inset(-12px)]"
      style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
    >
      <svg viewBox={page} className="block w-full h-full bg-surface border border-gray-12" role="img" aria-label={PAD_LETTER.join(" ")}>
        {PAD_CELLS.map(({ char, column, line, place }) => (
          <text
            key={`${line}-${column}`}
            x={cellX(column)}
            y={cellY(line)}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={16}
            className="fill-gray-12"
          >
            {place === null ? char : (
              <TickingLetter
                plain={char}
                shift={pad[place]}
                // The pad comes from below, so covers the last lines first.
                covered={line >= PAD_LINES.length - overlap}
                delay={line * PAD_LINE_STAGGER + column * PAD_COLUMN_STAGGER}
              />
            )}
          </text>
        ))}
      </svg>
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 bg-gray-9/10 border border-gray-9 shadow-[0_1px_2px_rgb(0_0_0/0.08),0_6px_16px_rgb(0_0_0/0.12)] cursor-grab active:cursor-grabbing touch-none"
        style={{ transform }}
        onPointerDown={pickUp}
        onPointerMove={drag}
        onPointerUp={letGo}
        onPointerCancel={letGo}
      >
        <svg viewBox={page} className="block w-full h-full fill-gray-11">
          {PAD_CELLS.map(({ column, line, place }) =>
            place === null ? null : (
              <text
                key={`${line}-${column}`}
                x={cellX(column)}
                // Under where the letter shows through.
                y={cellY(line) + 13}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={8}
              >
                {pad[place]}
              </text>
            ),
          )}
        </svg>
      </motion.div>
    </div>
  );
}

/** The one-time pad's button, set in the text beside it. */
export function OneTimePadControls() {
  const setPad = useSetAtom(padAtom);
  const active = useIsSectionActive();
  return (
    <CropButton
      className="justify-self-start"
      disabled={!active}
      onClick={() => setPad(seededPad(Math.floor(Math.random() * 2 ** 32)))}
    >
      New key
    </CropButton>
  );
}

// On small screens, the figure shows up right below its button.
OneTimePadControls.figurePlacement = "after" satisfies FigurePlacement;

/** Slides the pad between its two states, or holds it partway over the letter. */
function PadDevControls() {
  const [held, setHeld] = useAtom(heldPadAtom);
  const { state, y } = held ?? { state: "overlaid", y: 0 };
  const setY = (next: number) =>
    setHeld({ state: "overlaid", y: padWithin(next), slide: false });

  return (
    <div className={DEV_TOOLBAR}>
      <label className="grid gap-1">
        state
        <select
          className={DEV_FIELD}
          value={state}
          onChange={(event) => setHeld({ state: event.target.value as HeldPad["state"], y: 0, slide: true })}
        >
          <option value="idle">idle</option>
          <option value="overlaid">overlaid</option>
        </select>
      </label>
      {state === "overlaid" && (
        <>
          <label className="grid gap-1">
            y
            <input
              type="number"
              className={`${DEV_FIELD} w-16`}
              min={0}
              max={PAD_DROP}
              value={y}
              onChange={(event) => setY(Number(event.target.value))}
            />
          </label>
          <input
            type="range"
            aria-label="y"
            className="h-7 w-32"
            min={0}
            max={PAD_DROP}
            value={y}
            onChange={(event) => setY(Number(event.target.value))}
          />
        </>
      )}
    </div>
  );
}

export const OneTimePadDevToolbar = import.meta.env.DEV ? PadDevControls : () => null;
