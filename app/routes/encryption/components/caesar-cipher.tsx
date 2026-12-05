import { Slider } from "@base-ui/react/slider";
import { atom, useAtom, useAtomValue } from "jotai";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { playLockTicks } from "./lock-tick";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
const LETTER_STEP = 360 / ALPHABET.length;
const DIGIT_STEP = 360 / DIGITS.length;
const CENTER = 50;
const MAX_MESSAGE_LENGTH = 32;

const messageAtom = atom("123 Not a Number Rd");
const shiftAtom = atom(2);

const SPRING = { type: "spring", stiffness: 200, damping: 24 } as const;

function mod(n: number, m: number) {
  return ((n % m) + m) % m;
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

function wedge(innerRadius: number, outerRadius: number, step: number) {
  const a = polar(-step / 2, outerRadius);
  const b = polar(step / 2, outerRadius);
  const c = polar(step / 2, innerRadius);
  const d = polar(-step / 2, innerRadius);
  return `M ${a.x} ${a.y} A ${outerRadius} ${outerRadius} 0 0 1 ${b.x} ${b.y} L ${c.x} ${c.y} A ${innerRadius} ${innerRadius} 0 0 0 ${d.x} ${d.y} Z`;
}

function Ring({
  symbols,
  radius,
  fontSize,
  className,
}: {
  symbols: string;
  radius: number;
  fontSize: number;
  className: string;
}) {
  const step = 360 / symbols.length;
  return (
    <g className={className}>
      {[...symbols].map((symbol, index) => {
        const { x, y } = polar(index * step, radius);
        return (
          <text
            key={symbol}
            x={x}
            y={y}
            transform={`rotate(${index * step} ${x} ${y})`}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={fontSize}
            fill="currentColor"
          >
            {symbol}
          </text>
        );
      })}
    </g>
  );
}

function Dividers({ count, from, to }: { count: number; from: number; to: number }) {
  const step = 360 / count;
  return (
    <g className="stroke-border" strokeWidth={0.3}>
      {Array.from({ length: count }, (_, index) => {
        const start = polar((index + 0.5) * step, from);
        const end = polar((index + 0.5) * step, to);
        // biome-ignore lint/suspicious/noArrayIndexKey: dividers are static
        return <line key={index} x1={start.x} y1={start.y} x2={end.x} y2={end.y} />;
      })}
    </g>
  );
}

function Spin({ angle, children }: { angle: number; children: ReactNode }) {
  return (
    <motion.g
      animate={{ rotate: angle }}
      initial={false}
      transition={SPRING}
      style={{ transformOrigin: `${CENTER}px ${CENTER}px`, transformBox: "view-box" }}
    >
      {children}
    </motion.g>
  );
}

export function CaesarCipher() {
  const shift = useAtomValue(shiftAtom);
  const plainText = useAtomValue(messageAtom).toUpperCase();
  const cipherText = encrypt(plainText, shift);

  return (
    <div className="grid gap-y-8 justify-items-center w-full">
      <svg
        aria-label={`Caesar cipher wheel with a shift of ${shift}: A becomes ${ALPHABET[mod(shift, ALPHABET.length)]} and 0 becomes ${DIGITS[mod(shift, DIGITS.length)]}`}
        className="block w-full max-w-[420px] h-auto aspect-square overflow-visible font-medium select-none"
        role="img"
        viewBox="0 0 100 100"
      >
        {/* Letters: plain outside, shifted inside. */}
        <circle cx={CENTER} cy={CENTER} r={47} className="fill-surface stroke-border" strokeWidth={0.3} />
        <path d={wedge(22, 47, LETTER_STEP)} className="fill-blue-3 stroke-blue-7" strokeWidth={0.3} />
        <Dividers count={ALPHABET.length} from={35} to={47} />
        <Ring symbols={ALPHABET} radius={41} fontSize={4.5} className="text-gray-12" />
        <circle cx={CENTER} cy={CENTER} r={35} className="fill-gray-2 stroke-border" strokeWidth={0.3} />
        <path d={wedge(22, 35, LETTER_STEP)} className="fill-blue-4" />
        <Spin angle={-shift * LETTER_STEP}>
          <Dividers count={ALPHABET.length} from={22} to={35} />
          <Ring symbols={ALPHABET} radius={29} fontSize={4.5} className="text-blue-11" />
        </Spin>

        {/* Digits: the same, on two smaller rings in the middle. */}
        <circle cx={CENTER} cy={CENTER} r={22} className="fill-surface stroke-border" strokeWidth={0.3} />
        <path d={wedge(6, 22, DIGIT_STEP)} className="fill-blue-3 stroke-blue-7" strokeWidth={0.3} />
        <Dividers count={DIGITS.length} from={14} to={22} />
        <Ring symbols={DIGITS} radius={18} fontSize={4} className="text-gray-12" />
        <circle cx={CENTER} cy={CENTER} r={14} className="fill-gray-2 stroke-border" strokeWidth={0.3} />
        <path d={wedge(6, 14, DIGIT_STEP)} className="fill-blue-4" />
        <Spin angle={-shift * DIGIT_STEP}>
          <Dividers count={DIGITS.length} from={6} to={14} />
          <Ring symbols={DIGITS} radius={10} fontSize={4} className="text-blue-11" />
        </Spin>
        <circle cx={CENTER} cy={CENTER} r={6} className="fill-surface stroke-border" strokeWidth={0.3} />
      </svg>

      <div className="flex flex-wrap justify-center gap-x-4 gap-y-3 font-mono text-sm sm:text-base max-w-[420px]">
        {toWords(plainText).map(({ word, start }) => (
          <span key={start} className="flex gap-1">
            {[...word].map((char, offset) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: characters repeat
              <span key={offset} className="grid gap-y-1">
                <span className="grid place-items-center size-7 sm:size-8 rounded bg-surface ring ring-border">
                  {char}
                </span>
                <span className="grid place-items-center size-7 sm:size-8 rounded bg-blue-3 ring ring-blue-7 text-blue-11">
                  {cipherText[start + offset]}
                </span>
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}

export function CaesarControls() {
  const [message, setMessage] = useAtom(messageAtom);
  const [shift, setShift] = useAtom(shiftAtom);

  return (
    <div className="grid gap-y-4 rounded bg-surface ring ring-border shadow p-4 text-base">
      <label className="grid gap-y-1.5">
        <span className="text-sm text-gray-11">Message</span>
        <input
          type="text"
          value={message}
          maxLength={MAX_MESSAGE_LENGTH}
          spellCheck={false}
          onChange={(event) => setMessage(event.target.value)}
          className="h-10 px-3 rounded bg-gray-2 ring ring-border font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-8"
        />
      </label>
      <ShiftSlider
        value={shift}
        onChange={(next) => {
          playLockTicks(next - shift);
          setShift(next);
        }}
      />
    </div>
  );
}

const MAX_SHIFT = ALPHABET.length - 1;

function ShiftSlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const percent = `${(value / MAX_SHIFT) * 100}%`;
  // Hide an end label once the value badge would cover it.
  const nearStart = value <= 2;
  const nearEnd = value >= MAX_SHIFT - 2;

  return (
    <Slider.Root
      value={value}
      onValueChange={(next) => onChange(next as number)}
      min={0}
      max={MAX_SHIFT}
      step={1}
      className="grid gap-y-1.5"
    >
      <Slider.Label className="text-sm text-gray-11">Shift</Slider.Label>
      <Slider.Control className="h-12 p-1 rounded-lg bg-gray-2 ring ring-border touch-none select-none cursor-pointer">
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
          0
        </span>
        <span
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-md bg-gray-12 text-gray-1"
          style={{ left: percent }}
        >
          {value}
        </span>
        <span
          className={`absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 text-gray-10 transition-opacity ${nearEnd ? "opacity-0" : ""}`}
        >
          {MAX_SHIFT}
        </span>
      </div>
    </Slider.Root>
  );
}
