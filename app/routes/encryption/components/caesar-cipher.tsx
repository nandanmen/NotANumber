import { Slider } from "@base-ui/react/slider";
import { atom, useAtom, useAtomValue } from "jotai";
import { AnimatePresence, type MotionValue, motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { type ReactNode, useEffect, useId, useState } from "react";
import { useIsSectionActive, useScroller } from "~/components/article/scroller";
import { playLockTicks } from "./lock-tick";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
const LETTER_STEP = 360 / ALPHABET.length;
const DIGIT_STEP = 360 / DIGITS.length;
const SIZE = 120;
const CENTER = SIZE / 2;

const messageAtom = atom("123 Not a Number");
const shiftAtom = atom(2);
// The receiver's shift, counted backwards from 0 to -25.
const decryptShiftAtom = atom(0);

const SPRING = { stiffness: 200, damping: 24 };

function mod(n: number, m: number) {
  return ((n % m) + m) % m;
}

/** Whether shifting back by `decryptShift` gets every letter and digit back. */
function isUndone(encryptShift: number, decryptShift: number) {
  const total = encryptShift + decryptShift;
  return mod(total, ALPHABET.length) === 0 && mod(total, DIGITS.length) === 0;
}

function shiftWithin(symbols: string, char: string, shift: number) {
  const index = symbols.indexOf(char);
  return index === -1 ? null : symbols[mod(index + shift, symbols.length)];
}

function encrypt(text: string, shift: number) {
  return [...text.toUpperCase()]
    .map(
      (char) =>
        shiftWithin(ALPHABET, char, shift) ??
        shiftWithin(DIGITS, char, shift) ??
        char,
    )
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
  /** Fade every symbol but `keep`. */
  faded?: boolean;
  keep?: string;
};

function Ring({ symbols, radius, angle, variant, faded = false, keep, ...symbol }: RingProps) {
  const step = 360 / symbols.length;
  return (
    <g>
      {[...symbols].map((char, index) => (
        <Placed key={char} offset={index * step} radius={radius} angle={angle}>
          <Symbol
            char={char}
            styles={(faded && char !== keep ? FADED_STYLES : DOT_STYLES)[variant]}
            {...symbol}
          />
        </Placed>
      ))}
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
}: Omit<RingProps, "symbols" | "radius" | "angle" | "variant" | "faded" | "keep"> & {
  char: string;
  styles: (typeof DOT_STYLES)[keyof typeof DOT_STYLES];
}) {
  return (
    <>
      {part !== "text" && <circle r={dotRadius} className={styles.dot} strokeWidth={0.3} />}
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
function useJumpingValue(value: number) {
  const motionValue = useMotionValue(value);
  // Set during render, not in an effect, so anything mounting in the same
  // render (like the pair drawn over the pointer) starts at the new value.
  if (motionValue.get() !== value) motionValue.jump(value);
  return motionValue;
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
 * The blue dot at the pointer on a shifted ring: the ring's symbols turn white
 * while they pass beneath it. The white copy follows the same spring as the
 * ring, so it stays exactly on top of the symbols underneath.
 */
function Lens({
  angle,
  pointer,
  ...ring
}: Omit<RingProps, "part" | "textClassName" | "faded" | "keep"> & {
  angle: MotionValue<number>;
  /** The angle the pointer is turned to. */
  pointer: MotionValue<number>;
}) {
  const clipId = `lens${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const x = useTransform(pointer, (a) => polar(a, ring.radius).x);
  const y = useTransform(pointer, (a) => polar(a, ring.radius).y);
  return (
    <>
      <clipPath id={clipId}>
        <motion.circle cx={x} cy={y} r={ring.dotRadius} />
      </clipPath>
      <motion.circle cx={x} cy={y} r={ring.dotRadius} className="fill-blue-9 stroke-gray-12" strokeWidth={0.5} />
      <g clipPath={`url(#${clipId})`}>
        <Ring {...ring} angle={angle} part="text" textClassName="fill-white" />
      </g>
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

  // The message character being hovered or focused, if any. The pointer turns
  // to it so the wheel shows that pair; otherwise it rests on A and 0.
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const activeChar = activeIndex === null ? undefined : plainText[activeIndex];
  const activeCipherChar = activeIndex === null ? undefined : cipherText[activeIndex];
  const faded = activeIndex !== null;
  const letterIndex = activeChar ? ALPHABET.indexOf(activeChar) : -1;
  const digitIndex = activeChar ? DIGITS.indexOf(activeChar) : -1;
  const pointerTarget =
    letterIndex >= 0 ? letterIndex * LETTER_STEP : digitIndex >= 0 ? digitIndex * DIGIT_STEP : 0;
  const pointer = useJumpingValue(pointerTarget);
  // A digit's pair sits on the inner rings, so the line stops at the digits.
  const lineLength = useJumpingValue(digitIndex >= 0 ? 27 : 53);
  const letterAngle = useFollowingSpring(-shift * LETTER_STEP);
  const digitAngle = useFollowingSpring(-shift * DIGIT_STEP);
  // The pair on each kind of ring stays highlighted unless the other kind is active.
  const showLetterPair = !faded || letterIndex >= 0;
  const showDigitPair = !faded || digitIndex >= 0;
  const lineX = useTransform([pointer, lineLength], ([a, r]: number[]) => polar(a, r).x);
  const lineY = useTransform([pointer, lineLength], ([a, r]: number[]) => polar(a, r).y);

  return (
    <div className="grid gap-y-8 justify-items-center w-full">
      <svg
        aria-label={`Caesar cipher wheel with a shift of ${shift}: A becomes ${ALPHABET[mod(shift, ALPHABET.length)]} and 0 becomes ${DIGITS[mod(shift, DIGITS.length)]}`}
        className="block w-full max-w-[500px] h-auto aspect-square overflow-visible font-medium select-none"
        role="img"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
      >
        {/* A gray band under each shifted ring, as wide as the gap between them. */}
        <circle cx={CENTER} cy={CENTER} r={40} className="fill-none stroke-gray-3" strokeWidth={12.5} />
        <circle cx={CENTER} cy={CENTER} r={15} className="fill-none stroke-gray-3" strokeWidth={12.5} />

        {/* Letters: plain outside, shifted inside. */}
        <Ring symbols={ALPHABET} radius={53} dotRadius={3.8} fontSize={4} variant="dark" faded={faded} keep={activeChar} />
        <Ring symbols={ALPHABET} radius={40} dotRadius={3.2} fontSize={3.6} variant="light" angle={letterAngle} faded={faded} keep={activeCipherChar} />

        {/* Digits: the same, on two smaller rings in the middle. */}
        <Ring symbols={DIGITS} radius={27} dotRadius={3.4} fontSize={3.6} variant="dark" faded={faded} keep={activeChar} />
        <Ring symbols={DIGITS} radius={15} dotRadius={2.8} fontSize={3.2} variant="light" angle={digitAngle} faded={faded} keep={activeCipherChar} />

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
        {showDigitPair && (
          <>
            <PointedSymbol char={digitIndex >= 0 ? DIGITS[digitIndex] : "0"} pointer={pointer} radius={27} dotRadius={3.4} fontSize={3.6} />
            <Lens symbols={DIGITS} radius={15} dotRadius={2.8} fontSize={3.2} variant="light" angle={digitAngle} pointer={pointer} />
          </>
        )}
      </svg>

      {/* Moving between pairs keeps the pointer on the last one; it goes back
          to A and 0 only once the mouse leaves the message entirely. */}
      <div
        className="flex flex-wrap justify-center gap-x-4 gap-y-6 font-medium text-sm sm:text-base max-w-[500px]"
        onMouseLeave={() => setActiveIndex(null)}
      >
        {toWords(plainText).map(({ word, start }) => (
          <span key={start} className="flex gap-1">
            {[...word].map((char, offset) => {
              const index = start + offset;
              const active = index === activeIndex;
              return (
                // biome-ignore lint/a11y/noNoninteractiveTabindex: focusing a pair shows it on the wheel
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: characters repeat
                  key={offset}
                  tabIndex={0}
                  aria-label={`${char} becomes ${cipherText[index]}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onFocus={() => setActiveIndex(index)}
                  onBlur={() => setActiveIndex((current) => (current === index ? null : current))}
                  className="relative grid gap-y-2.5 rounded-full cursor-default outline-offset-4 focus-visible:outline-2 focus-visible:outline-blue-8"
                >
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
                      active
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
                    </AnimatePresence>
                  </span>
                </span>
              );
            })}
          </span>
        ))}
      </div>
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
        onChange={(next) => {
          playLockTicks(next - shift);
          setShift(next);
        }}
      />
    </div>
  );
}

const MAX_SHIFT = ALPHABET.length - 1;

function ShiftSlider({
  value,
  min = 0,
  max = MAX_SHIFT,
  disabled = false,
  highlighted = false,
  onChange,
}: {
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
      className="grid gap-y-1.5 transition-opacity data-[disabled]:opacity-50"
    >
      <Slider.Label className="text-sm text-gray-11">Shift</Slider.Label>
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
      <div className="relative h-7 mx-[1.125rem] text-sm tabular-nums">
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
