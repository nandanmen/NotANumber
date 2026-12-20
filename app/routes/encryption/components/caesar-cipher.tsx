import { Slider } from "@base-ui/react/slider";
import { atom, useAtom, useAtomValue } from "jotai";
import {
  AnimatePresence,
  type MotionValue,
  animate,
  motion,
  motionValue,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";
import { type Dispatch, type ReactNode, type SetStateAction, useEffect, useId, useRef, useState } from "react";
import { useIsSectionActive, useScroller } from "~/components/article/scroller";
import { playLockTicks } from "./lock-tick";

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
const playIndexAtom = atom<number | null>(null);
const PLAY_STEP_MS = 700;

const SPRING = { stiffness: 200, damping: 24 };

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

function encrypt(text: string, shift: number) {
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
};

// While a pair is highlighted, every other symbol fades back.
const FADED_STYLES: Record<keyof typeof DOT_STYLES, (typeof DOT_STYLES)["dark"]> = {
  dark: { dot: "fill-gray-7", text: "fill-gray-1" },
  light: { dot: "fill-gray-4", text: "fill-gray-9" },
};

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
  /** Fade every symbol but `keep`. */
  faded?: boolean;
  keep?: string;
};

function Ring({
  symbols,
  radius,
  angle,
  variant,
  faded = false,
  keep,
  outlined,
  ...symbol
}: RingProps & {
  /** A symbol to outline in black, like the lines. */
  outlined?: string;
}) {
  const step = 360 / symbols.length;
  return (
    <g>
      {[...symbols].map((char, index) => {
        const styles = (faded && char !== keep ? FADED_STYLES : DOT_STYLES)[variant];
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
}

function Symbol({
  char,
  styles,
  dotRadius,
  fontSize,
  part = "all",
  textClassName,
  strokeWidth = 0.3,
}: Omit<RingProps, "symbols" | "radius" | "angle" | "variant" | "faded" | "keep"> & {
  char: string;
  styles: (typeof DOT_STYLES)[keyof typeof DOT_STYLES];
}) {
  return (
    <>
      {part !== "text" && <circle r={dotRadius} className={styles.dot} strokeWidth={strokeWidth} />}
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

/** A spring that follows a changing target. */
function useFollowingSpring(target: number) {
  const value = useSpring(target, SPRING);
  useEffect(() => {
    value.set(target);
  }, [value, target]);
  return value;
}

/**
 * The blue dot with a black border at the pointer: whatever passes beneath it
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
      <motion.circle cx={x} cy={y} r={dotRadius} className="fill-blue-9 stroke-gray-12" strokeWidth={0.5} />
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

const ARC_RADIUS = 22;
const ARC_LABEL_RADIUS = 16;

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
  const path = useTransform(sweep, (a) => {
    // An arc can't end where it starts, so a full turn stops just short.
    const end = Math.max(-359.99, Math.min(359.99, a));
    const from = polar(0, ARC_RADIUS);
    const to = polar(end, ARC_RADIUS);
    const large = Math.abs(end) > 180 ? 1 : 0;
    const clockwise = end > 0 ? 1 : 0;
    return `M ${from.x} ${from.y} A ${ARC_RADIUS} ${ARC_RADIUS} 0 ${large} ${clockwise} ${to.x} ${to.y}`;
  });
  const labelX = useTransform(sweep, (a) => polar(a / 2, ARC_LABEL_RADIUS).x);
  const labelY = useTransform(sweep, (a) => polar(a / 2, ARC_LABEL_RADIUS).y);
  const label = useTransform(sweep, (a) => {
    const steps = Math.round(Math.abs(a) / LETTER_STEP) % ALPHABET.length;
    return backward && steps > 0 ? `−${steps}` : `${steps}`;
  });
  return (
    <>
      <motion.path d={path} className="fill-none stroke-gray-12" strokeWidth={0.5} />
      <motion.text
        x={labelX}
        y={labelY}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={3.6}
        className="fill-gray-12 tabular-nums"
      >
        {label}
      </motion.text>
    </>
  );
}

/**
 * The Caesar wheel turned to `shift`. The pointer turns to the active pair, if
 * any, fading the rest; otherwise it rests on A.
 */
function CaesarWheel({
  shift,
  activeChar,
  activeCipherChar,
  animatePointer = false,
}: {
  shift: number;
  activeChar?: string;
  activeCipherChar?: string;
  /** Swing the pointer from pair to pair, as when playing, rather than jumping. */
  animatePointer?: boolean;
}) {
  const faded = activeChar !== undefined;
  const letterIndex = activeChar ? ALPHABET.indexOf(activeChar) : -1;
  const pointer = usePointer(useNearest(Math.max(letterIndex, 0) * LETTER_STEP, 360), animatePointer);
  const letterAngle = useFollowingSpring(-shift * LETTER_STEP);
  // The pair stays highlighted unless a non-letter, like a space, is active.
  const showLetterPair = !faded || letterIndex >= 0;
  const lineX = useTransform(pointer, (a) => polar(a, 53).x);
  const lineY = useTransform(pointer, (a) => polar(a, 53).y);
  // The inner ring's A, which the ring carries round by the shift.
  const shiftX = useTransform(letterAngle, (a) => polar(a, 40).x);
  const shiftY = useTransform(letterAngle, (a) => polar(a, 40).y);

  return (
  <svg
      aria-label={`Caesar cipher wheel with a shift of ${shift}: A becomes ${ALPHABET[mod(shift, ALPHABET.length)]}`}
      className="block w-full max-w-[500px] h-auto aspect-square overflow-visible font-medium select-none"
      role="img"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
    >
      {/* A gray band under the shifted ring, as wide as the gap between the rings. */}
      <circle cx={CENTER} cy={CENTER} r={40} className="fill-none stroke-gray-3" strokeWidth={12.5} />

      {/* From the center to the inner A: its angle from the top is the shift.
          Drawn under the rings, so it ends at the edge of A's chip. */}
      <motion.line x1={CENTER} y1={CENTER} x2={shiftX} y2={shiftY} className="stroke-gray-12" strokeWidth={0.5} />
      <ShiftArc angle={letterAngle} backward={shift < 0} />

      {/* Letters: plain outside, shifted inside. */}
      <Ring symbols={ALPHABET} radius={53} dotRadius={3.8} fontSize={4} variant="dark" faded={faded} keep={activeChar} />
      {/* The inner A is outlined: the line from the center ends at it. */}
      <Ring symbols={ALPHABET} radius={40} dotRadius={3.2} fontSize={3.6} variant="light" angle={letterAngle} faded={faded} keep={activeCipherChar} outlined="A" />

      {/* The pointer: from the center out through the pair it points at. It
          sits over every ring, and the highlighted pair is drawn again on
          top of it, so the line runs over faded chips and under the pair. */}
      <motion.line x1={CENTER} y1={CENTER} x2={lineX} y2={lineY} className="stroke-gray-12" strokeWidth={0.5} />
      <circle cx={CENTER} cy={CENTER} r={1.5} className="fill-gray-12" />
      {showLetterPair && (
        <>
          <PointedSymbol char={letterIndex >= 0 ? ALPHABET[letterIndex] : "A"} pointer={pointer} radius={53} dotRadius={3.8} fontSize={4} />
          <Lens symbols={ALPHABET} radius={40} dotRadius={3.2} fontSize={3.6} variant="light" angle={letterAngle} pointer={pointer} />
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
) {
  useEffect(() => {
    if (playIndex === null) return;
    let next = playIndex + 1;
    while (next < plainText.length && !ALPHABET.includes(plainText[next])) next++;
    const timeout = setTimeout(
      () => setPlayIndex(next < plainText.length ? next : null),
      playIndex < 0 ? 0 : PLAY_STEP_MS,
    );
    return () => clearTimeout(timeout);
  }, [playIndex, plainText, setPlayIndex]);
}

export function CaesarCipher() {
  // The first section encrypts the message; the next one shows the receiver
  // shifting the encrypted message back.
  const decrypting = useScroller().activeSection >= 1;
  const message = useAtomValue(messageAtom).toUpperCase();
  const encryptShift = useAtomValue(shiftAtom);
  const decryptShift = useAtomValue(decryptShiftAtom);
  const plainText = decrypting ? encrypt(message, encryptShift) : message;
  const shift = decrypting ? decryptShift : encryptShift;
  const cipherText = encrypt(plainText, shift);
  // The receiver has found the shift that undoes the sender's.
  const solved = decrypting && isUndone(encryptShift, decryptShift);

  // The message character being hovered or focused, if any. The wheel points
  // at its pair; otherwise it rests on A.
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [playIndex, setPlayIndex] = useAtom(playIndexAtom);
  usePlayback(plainText, playIndex, setPlayIndex);
  const playing = playIndex !== null;
  // While playing, the wheel follows the playback rather than the mouse.
  const activeIndex = playing ? (playIndex >= 0 ? playIndex : null) : hoverIndex;

  // Stop playing if the figure moves on to another section.
  useEffect(() => () => setPlayIndex(null), [decrypting, setPlayIndex]);

  return (
    <div className="grid gap-y-8 justify-items-center w-full">
      <CaesarWheel
        shift={shift}
        animatePointer={playing}
        activeChar={activeIndex === null ? undefined : plainText[activeIndex]}
        activeCipherChar={activeIndex === null ? undefined : cipherText[activeIndex]}
      />

      <PairRow
        plainText={plainText}
        cipherText={cipherText}
        activeIndex={activeIndex}
        setActiveIndex={setHoverIndex}
        solved={solved && !playing}
        encodedUpTo={playing ? playIndex : undefined}
      />
    </div>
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
}) {
  const faded = activeIndex !== null;
  // Moving between pairs keeps the pointer on the last one; it goes back to
  // the resting pair only once the mouse leaves the message entirely.
  return (
    <div
      className={`flex flex-wrap justify-center gap-x-1 font-medium text-sm sm:text-base max-w-[500px] ${
        keyText ? "gap-y-12 pt-6" : "gap-y-6"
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
                className="relative grid gap-y-2.5 rounded-full cursor-default outline-offset-4 focus-visible:outline-2 focus-visible:outline-blue-8"
              >
                {keyText && (
                  <span
                    className={`absolute bottom-full mb-1.5 inset-x-0 text-center text-xs ${
                      active ? "text-gray-12" : faded ? "text-gray-8" : "text-gray-11"
                    }`}
                  >
                    {keyText[index]}
                  </span>
                )}
                {/* Joins the active pair, like the pointer on the wheel. */}
                {active && (
                  <span className="absolute left-1/2 -translate-x-1/2 inset-y-3.5 sm:inset-y-4 w-[1.5px] bg-gray-12" />
                )}
                <span
                  className={`relative grid place-items-center size-7 sm:size-8 rounded-full ${
                    active
                      ? "bg-gray-12 text-gray-1"
                      : faded
                        ? "bg-gray-4 text-gray-9"
                        : "bg-gray-3 ring ring-border"
                  }`}
                >
                  {char}
                </span>
                <span
                  className={`relative size-7 sm:size-8 rounded-full overflow-hidden ${
                    active && !encoded
                      ? "bg-surface ring-2 ring-gray-12"
                      : active
                      ? "bg-blue-9 text-white ring-2 ring-gray-12"
                      : faded
                        ? "bg-gray-4 text-gray-9"
                        : solved
                          ? "bg-blue-9 text-white"
                          : "bg-surface ring ring-border"
                  }`}
                >
                  {/* A new shift slides the old letter out to the left and
                      the new one in from the right. */}
                  <AnimatePresence initial={false}>
                    {encoded && (
                      <motion.span
                        key={cipherText[index]}
                        className="absolute inset-0 grid place-items-center"
                        initial={{ x: "100%", opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        exit={{ x: "-100%", opacity: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                      >
                        {cipherText[index]}
                      </motion.span>
                    )}
                  </AnimatePresence>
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
      <ShiftSlider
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

/** The receiver's controls: the same shift, run backwards to undo it. */
export function CaesarDecryptControls() {
  const [shift, setShift] = useAtom(decryptShiftAtom);
  const solved = isUndone(useAtomValue(shiftAtom), shift);
  const active = useIsSectionActive();

  return (
    <div className="text-base">
      <ShiftSlider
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

const MAX_SHIFT = ALPHABET.length - 1;

/** The Caesar figure's play button, shared by both of its sections. */
function CaesarPlayButton({ disabled }: { disabled: boolean }) {
  const [playIndex, setPlayIndex] = useAtom(playIndexAtom);
  return (
    <PlayButton
      disabled={disabled}
      playing={playIndex !== null}
      onToggle={() => setPlayIndex(playIndex === null ? -1 : null)}
    />
  );
}

/** Steps the figure through the message, encoding one character at a time. */
function PlayButton({
  playing,
  onToggle,
  disabled = false,
  small = false,
}: {
  playing: boolean;
  onToggle: () => void;
  disabled?: boolean;
  /** Matches the h-8 buttons under the later figures. */
  small?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={playing ? "Stop" : "Play"}
      onClick={onToggle}
      className={`grid place-items-center ${small ? "size-8 rounded-md" : "size-10 rounded-lg"} bg-gray-3 ring ring-border text-gray-12 hover:bg-gray-4 focus-visible:outline-2 focus-visible:outline-blue-8 disabled:cursor-not-allowed disabled:hover:bg-gray-3`}
    >
      <svg viewBox="0 0 16 16" className="size-4 fill-current" aria-hidden="true">
        {playing ? (
          <rect x="3.5" y="3.5" width="9" height="9" rx="1.5" />
        ) : (
          <path d="M5 3.2v9.6a.8.8 0 0 0 1.2.7l7.6-4.8a.8.8 0 0 0 0-1.4L6.2 2.5A.8.8 0 0 0 5 3.2Z" />
        )}
      </svg>
    </button>
  );
}

function ShiftSlider({
  value,
  min = 0,
  max = MAX_SHIFT,
  disabled = false,
  highlighted = false,
  action,
  onChange,
}: {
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
  // Hide an end label once the value badge would cover it.
  const nearStart = value <= min + 2;
  const nearEnd = value >= max - 2;

  return (
    <Slider.Root
      value={value}
      onValueChange={(next) => onChange(next as number)}
      min={min}
      max={max}
      disabled={disabled}
      step={1}
      className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-1.5 transition-opacity data-[disabled]:opacity-50"
    >
      <Slider.Label className="col-span-2 text-sm text-gray-11">Shift</Slider.Label>
      <Slider.Control className="h-10 p-1 rounded-lg bg-gray-3 ring ring-border touch-none select-none cursor-pointer in-data-[disabled]:cursor-not-allowed">
        {/* Inset by half the handle so the handle stays inside at either end. */}
        <Slider.Track className="relative h-full mx-3.5">
          <div
            className="absolute inset-y-0 -left-3.5 rounded-md bg-surface ring ring-border shadow-sm"
            style={{ width: `calc(${percent} + 1.75rem)` }}
          />
          <Slider.Thumb
            aria-label="Shift"
            className="h-full w-7 flex items-center justify-center rounded-md has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blue-8"
          >
            <span className="w-0.5 h-4 rounded-full bg-gray-8" />
          </Slider.Thumb>
        </Slider.Track>
      </Slider.Control>
      {action}
      <div className="col-start-1 relative h-7 mx-[1.125rem] text-sm tabular-nums">
        <span
          className={`absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 text-gray-10 transition-opacity ${nearStart ? "opacity-0" : ""}`}
        >
          {min}
        </span>
        <span
          className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-md ${highlighted ? "bg-blue-9 text-white" : "bg-gray-12 text-gray-1"}`}
          style={{ left: percent }}
        >
          {value}
        </span>
        <span
          className={`absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 text-gray-10 transition-opacity ${nearEnd ? "opacity-0" : ""}`}
        >
          {max}
        </span>
      </div>
    </Slider.Root>
  );
}

// A fixed starting key, so the server and the browser draw the same wheel.
const INITIAL_KEY = { letters: "QWERTYUIOPASDFGHJKLZXCVBNM" };

type SubstitutionKey = typeof INITIAL_KEY;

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

// The key's symbols: white dots outlined in black, like the line joining each pair.
const KEY_STYLES = { dot: "fill-surface stroke-gray-12", text: "fill-gray-12" };

/** A scrambled ring: each symbol sits at its own angle rather than an even step. */
function KeyRing({
  symbols,
  angles,
  radius,
  faded = false,
  keep,
  ...symbol
}: Omit<RingProps, "angle" | "variant"> & { angles: Map<string, MotionValue<number>> }) {
  return (
    <g>
      {[...symbols].map((char) => (
        <Orbiting key={char} offset={0} radius={radius} angle={angles.get(char) as MotionValue<number>}>
          <Symbol
            char={char}
            styles={faded && char !== keep ? FADED_STYLES.light : KEY_STYLES}
            strokeWidth={0.5}
            {...symbol}
          />
        </Orbiting>
      ))}
    </g>
  );
}

/**
 * One line per pair, from each plain symbol out to the slot holding its
 * substitute. The lines stay put; a shuffle moves the substitutes along them.
 */
function PairLines({
  symbols,
  from,
  to,
  faded,
  keep,
}: {
  symbols: string;
  from: number;
  to: number;
  faded: boolean;
  keep?: string;
}) {
  const step = 360 / symbols.length;
  return (
    <g>
      {[...symbols].map((char, index) => {
        const start = polar(index * step, from);
        const end = polar(index * step, to);
        const muted = faded && char !== keep;
        return (
          <g key={char}>
            <line
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              className={muted ? "stroke-gray-6" : "stroke-gray-12"}
              strokeWidth={0.5}
            />
            {/* Marks the slot, visible while its substitute is away. */}
            <circle cx={end.x} cy={end.y} r={0.8} className={muted ? "fill-gray-6" : "fill-gray-12"} />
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
  const [key, setKey] = useState(INITIAL_KEY);
  const plainText = useAtomValue(messageAtom).toUpperCase();
  const cipherText = substitute(plainText, key);
  const letterAngles = useSlotAngles(key.letters);

  // Hovering or focusing a character fades every pair but its own, as does
  // playing through the message.
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [playIndex, setPlayIndex] = useState<number | null>(null);
  usePlayback(plainText, playIndex, setPlayIndex);
  const playing = playIndex !== null;
  const activeIndex = playing ? (playIndex >= 0 ? playIndex : null) : hoverIndex;
  const activeChar = activeIndex === null ? undefined : plainText[activeIndex];
  const activeCipherChar = activeIndex === null ? undefined : cipherText[activeIndex];
  const faded = activeIndex !== null;

  return (
    <div className="grid gap-y-8 justify-items-center w-full">
      <svg
        aria-label={`Substitution cipher wheel: ${[...ALPHABET]
          .map((char) => `${char} becomes ${substitute(char, key)}`)
          .join(", ")}`}
        className="block w-full max-w-[500px] h-auto aspect-square overflow-visible font-medium select-none"
        role="img"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
      >
        <circle cx={CENTER} cy={CENTER} r={40} className="fill-none stroke-gray-3" strokeWidth={12.5} />

        {/* A line from each plain symbol to the one it becomes, under the
            chips. */}
        <PairLines symbols={ALPHABET} from={53} to={40} faded={faded} keep={activeChar} />

        <Ring symbols={ALPHABET} radius={53} dotRadius={3.8} fontSize={4} variant="dark" faded={faded} keep={activeChar} />
        <KeyRing symbols={key.letters} angles={letterAngles} radius={40} dotRadius={3.2} fontSize={3.6} faded={faded} keep={activeCipherChar} />

      </svg>

      <PairRow
        plainText={plainText}
        cipherText={cipherText}
        activeIndex={activeIndex}
        setActiveIndex={setHoverIndex}
        encodedUpTo={playing ? playIndex : undefined}
      />

      <div className="flex gap-2">
        <PlayButton small playing={playing} onToggle={() => setPlayIndex(playing ? null : -1)} />
        <button
          type="button"
          onClick={() => setKey((current) => ({ letters: shuffle(current.letters) }))}
          className="h-8 px-3 rounded-md bg-gray-3 ring ring-border text-sm hover:bg-gray-4 focus-visible:outline-2 focus-visible:outline-blue-8"
        >
          Shuffle key
        </button>
      </div>
    </div>
  );
}

// A fixed starting key, so the server and the browser agree.
const INITIAL_VIGENERE_KEY = "LEMON";
const VIGENERE_KEY_LENGTH = INITIAL_VIGENERE_KEY.length;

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

function vigenere(text: string, keyText: string) {
  return [...text].map((char, index) => encrypt(char, ALPHABET.indexOf(keyText[index]))).join("");
}

function randomKey() {
  return Array.from({ length: VIGENERE_KEY_LENGTH }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");
}

/** Where Vigenère playback is: which character, and which half of its step. */
type VigenereStep = { index: number; phase: "shift" | "match" };

/**
 * Plays the Vigenère cipher one letter at a time, in two steps each: first the
 * wheel turns to the letter's shift, then the pointer finds the letter. Start
 * it at index -1, in the match phase, which holds the wheel at a shift of 0
 * for a step first.
 */
function useVigenerePlayback(
  plainText: string,
  step: VigenereStep | null,
  setStep: (step: VigenereStep | null) => void,
) {
  useEffect(() => {
    if (step === null) return;
    const timeout = setTimeout(
      () => {
        if (step.phase === "shift") {
          setStep({ index: step.index, phase: "match" });
          return;
        }
        // After the last letter comes one closing step, at index
        // plainText.length, for the pointer to swing back to A.
        if (step.index >= plainText.length) {
          setStep(null);
          return;
        }
        let next = step.index + 1;
        while (next < plainText.length && !ALPHABET.includes(plainText[next])) next++;
        setStep(
          next < plainText.length
            ? { index: next, phase: "shift" }
            : { index: plainText.length, phase: "match" },
        );
      },
      PLAY_STEP_MS,
    );
    return () => clearTimeout(timeout);
  }, [step, plainText, setStep]);
}

/**
 * The Caesar wheel with a different shift for each character, read off a
 * repeating key: A shifts by 0, B by 1, and so on. Hovering a character turns
 * the wheel to its shift.
 */
export function VigenereCipher() {
  const [key, setKey] = useState(INITIAL_VIGENERE_KEY);
  const plainText = useAtomValue(messageAtom).toUpperCase();
  const keyText = spreadKey(plainText, key);
  const cipherText = vigenere(plainText, keyText);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [step, setStep] = useState<VigenereStep | null>(null);
  useVigenerePlayback(plainText, step, setStep);
  const playing = step !== null;
  // Before the first letter and after the last, playback picks no character.
  const activeIndex = playing
    ? step.index >= 0 && step.index < plainText.length
      ? step.index
      : null
    : hoverIndex;
  // Each character first has its shift set, then is matched on the wheel.
  const matching = !playing || step.phase === "match";
  // While the shift changes, the pointer stays on the previous letter (or at
  // A before the first), and moves over to the new one once it's matched.
  let pointedIndex = activeIndex;
  if (activeIndex !== null && !matching) {
    let previous = activeIndex - 1;
    while (previous >= 0 && !ALPHABET.includes(plainText[previous])) previous--;
    pointedIndex = previous >= 0 ? previous : null;
  }
  // With no character picked, the wheel rests where playback last left it, or
  // at a shift of 0 (key letter A) before it has played. Playback starts at 0.
  const [restingKeyLetter, setRestingKeyLetter] = useState("A");
  const playedKeyLetter = step && step.index >= 0 ? keyText[step.index] : null;
  useEffect(() => {
    if (playedKeyLetter) setRestingKeyLetter(playedKeyLetter);
  }, [playedKeyLetter]);
  const keyLetter =
    activeIndex !== null
      ? keyText[activeIndex]
      : playing && step.index < 0
        ? "A"
        : restingKeyLetter;
  const shift = ALPHABET.indexOf(keyLetter);

  return (
    <div className="grid gap-y-8 justify-items-center w-full">
      <CaesarWheel
        shift={Math.max(shift, 0)}
        animatePointer={playing}
        activeChar={pointedIndex === null ? undefined : plainText[pointedIndex]}
        activeCipherChar={pointedIndex === null || !matching ? undefined : cipherText[pointedIndex]}
      />
      <p className="text-sm text-gray-11">
        Key letter <span className="font-medium text-gray-12">{keyLetter}</span>: shift by{" "}
        <span className="font-medium text-gray-12 tabular-nums">{Math.max(shift, 0)}</span>
      </p>
      <PairRow
        plainText={plainText}
        cipherText={cipherText}
        keyText={keyText}
        activeIndex={activeIndex}
        setActiveIndex={setHoverIndex}
        encodedUpTo={playing ? (matching ? step.index : step.index - 1) : undefined}
      />
      <div className="flex gap-2">
        <PlayButton
          small
          playing={playing}
          onToggle={() => {
            if (!playing) setRestingKeyLetter("A");
            setStep(playing ? null : { index: -1, phase: "match" });
          }}
        />
        <button
          type="button"
          onClick={() => {
            setKey(randomKey());
            setRestingKeyLetter("A");
          }}
          className="h-8 px-3 rounded-md bg-gray-3 ring ring-border text-sm hover:bg-gray-4 focus-visible:outline-2 focus-visible:outline-blue-8"
        >
          New key
        </button>
      </div>
    </div>
  );
}

/** The figure for the stronger ciphers: a substitution, then Vigenère. */
export function StrongerCiphers() {
  return useScroller().activeSection >= 1 ? <VigenereCipher /> : <SubstitutionCipher />;
}
