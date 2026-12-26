import { AnimatePresence, motion, useInView } from "motion/react";
import { memo, useRef, useState } from "react";
import { useIsWide, useScroller } from "~/components/article/scroller";
import { MIX, SBOX, addKey, mixColumns, shiftRows, substituteBytes } from "./aes";
import { useSnapToGrid } from "./caesar-cipher";

// The article's example: a message and a key of one block each.
const MESSAGE = "MEET ME AT SEVEN";
const KEY = "UNDER THE BRIDGE";

const bytesOf = (text: string) => [...text].map((char) => char.charCodeAt(0));
const hex = (byte: number) => byte.toString(16).toUpperCase().padStart(2, "0");
const bits = (byte: number) => byte.toString(2).padStart(8, "0").replace(/^(.{4})/, "$1 ");

const PLAIN = bytesOf(MESSAGE);
const KEY_BYTES = bytesOf(KEY);
const KEYED = addKey(PLAIN, KEY_BYTES);
const SUBSTITUTED = substituteBytes(KEYED);
const SHIFTED = shiftRows(SUBSTITUTED);
const MIXED = mixColumns(SHIFTED);

/** The figure's steps, one for each of the text's sections. */
const STEP = { bytes: 0, block: 1, key: 2, substitute: 3, shift: 4, mix: 5 };
const BLOCKS = [PLAIN, PLAIN, KEYED, SUBSTITUTED, SHIFTED, MIXED];
// How much of the drawing each step uses. On small screens, where each step
// has its own figure, it's no taller than that.
const HEIGHTS = [256, 256, 448, 512, 256, 416];

// The drawing is 12 of the paper's 32px cells wide, the block in the middle 8.
const WIDTH = 384;
const CELL = 64;
const LEFT = (WIDTH - 4 * CELL) / 2;
const PANEL = 288;
// A byte of the message before it's grouped: all 16 in a row.
const SLOT = WIDTH / 16;
const ROW_TOP = 116;

const HAIRLINE = { strokeWidth: 1, vectorEffect: "non-scaling-stroke" } as const;
const MOVE = { type: "spring", stiffness: 200, damping: 26 } as const;

function Text({ x, y, size = 16, className = "fill-gray-12", children }: { x: number; y: number; size?: number; className?: string; children: string }) {
  return (
    <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={size} className={className}>
      {children}
    </text>
  );
}

/** A square of the paper's grid with a byte in it. */
function Box({ x, y, size = 32, value, dark = false }: { x: number; y: number; size?: number; value: string; dark?: boolean }) {
  return (
    <>
      <rect x={x} y={y} width={size} height={size} className={`stroke-gray-12 ${dark ? "fill-gray-12" : "fill-surface"}`} {...HAIRLINE} />
      <Text x={x + size / 2} y={y + size / 2} size={13} className={dark ? "fill-gray-1" : "fill-gray-12"}>
        {value}
      </Text>
    </>
  );
}

/**
 * One byte of the message, followed through every step: in the row, then in the
 * block, where its value changes and, shifting rows, its place does.
 */
function Byte({ index, step, from, active, onPick }: { index: number; step: number; from: number; active: boolean; onPick: (place: number) => void }) {
  const row = index % 4;
  const column = Math.floor(index / 4);
  const columnAt = (at: number) => (at >= STEP.shift ? (column - row + 4) % 4 : column);
  const place = columnAt(step) * 4 + row;
  const value = BLOCKS[step][place];
  const grouped = step >= STEP.block;
  const pickable = step === STEP.key || step === STEP.substitute || step === STEP.mix;

  const x = grouped ? LEFT + columnAt(step) * CELL : index * SLOT;
  const y = grouped ? row * CELL : ROW_TOP;
  const width = grouped ? CELL : SLOT;
  // A byte shifted off one end of its row comes back in at the other.
  const wraps = grouped && from >= STEP.block && Math.abs(columnAt(step) - columnAt(from)) > 0 && column < row;
  const forwards = step > from;
  // Values change one after another through the block, or a column at a time.
  const delay = step === STEP.mix ? columnAt(step) * 0.25 : step === STEP.block ? index * 0.02 : place * 0.04;

  return (
    <motion.g
      initial={false}
      animate={
        wraps
          ? {
              x: [null, LEFT + (forwards ? -CELL : 4 * CELL), LEFT + (forwards ? 4 * CELL : -CELL), x],
              opacity: [null, 0, 0, 1],
              y,
            }
          : { x, y, opacity: 1 }
      }
      transition={wraps ? { duration: 0.7, times: [0, 0.5, 0.5, 1], ease: "easeInOut" } : { ...MOVE, delay: step === STEP.block ? delay : 0 }}
      tabIndex={pickable ? 0 : undefined}
      aria-label={`Byte ${hex(value)}`}
      onMouseEnter={() => pickable && onPick(place)}
      onFocus={() => pickable && onPick(place)}
      className="outline-blue-8"
    >
      <motion.rect
        initial={false}
        animate={{ width, height: grouped ? CELL : 28 }}
        transition={MOVE}
        className={`stroke-gray-12 transition-[fill] ${active ? "fill-gray-12" : "fill-surface"}`}
        {...HAIRLINE}
      />
      {/* The letter the byte stands for, until the key scrambles it. */}
      <motion.text
        initial={false}
        animate={{ x: width / 2, y: grouped ? 14 : -16, opacity: step <= STEP.block ? 1 : 0 }}
        transition={MOVE}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={13}
        className="fill-gray-11"
      >
        {MESSAGE[index] === " " ? "␣" : MESSAGE[index]}
      </motion.text>
      <motion.g initial={false} animate={{ x: width / 2, y: grouped ? CELL / 2 : 14 }} transition={MOVE}>
        <AnimatePresence initial={false}>
          <motion.text
            key={value}
            textAnchor="middle"
            dominantBaseline="central"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1, fontSize: grouped ? 18 : 12, transition: { ...MOVE, delay: delay + 0.1 } }}
            exit={{ scale: 0, opacity: 0, transition: { duration: 0.1, delay } }}
            className={active ? "fill-gray-1" : "fill-gray-12"}
          >
            {hex(value)}
          </motion.text>
        </AnimatePresence>
      </motion.g>
    </motion.g>
  );
}

/** The key's block, and the picked byte XORed with the key's, bit by bit. */
function KeyPanel({ picked }: { picked: number }) {
  const lines = [
    { sign: "", byte: PLAIN[picked], y: PANEL + 16 },
    { sign: "⊕", byte: KEY_BYTES[picked], y: PANEL + 48 },
    { sign: "=", byte: KEYED[picked], y: PANEL + 96 },
  ];
  return (
    <>
      {KEY_BYTES.map((byte, index) => (
        <Box
          // biome-ignore lint/suspicious/noArrayIndexKey: bytes repeat
          key={index}
          x={Math.floor(index / 4) * 32}
          y={PANEL + (index % 4) * 32}
          value={hex(byte)}
          dark={index === picked}
        />
      ))}
      <Text x={64} y={PANEL + 144} size={13} className="fill-gray-11">
        key
      </Text>
      {lines.map(({ sign, byte, y }) => (
        <g key={sign}>
          <Text x={176} y={y}>{sign}</Text>
          <Text x={208} y={y}>{hex(byte)}</Text>
          <Text x={304} y={y}>{bits(byte)}</Text>
        </g>
      ))}
      <line x1={160} x2={WIDTH} y1={PANEL + 72} y2={PANEL + 72} className="stroke-gray-12" {...HAIRLINE} />
    </>
  );
}

const TABLE = { label: 16, width: 23, height: 13, header: 14 };

/** The substitution table: the byte's first digit picks a row, its second a column. */
const SubstitutionTable = memo(function SubstitutionTable({ byte }: { byte: number }) {
  const row = byte >> 4;
  const column = byte & 15;
  const top = PANEL + TABLE.header;
  const cellX = (i: number) => TABLE.label + i * TABLE.width;
  const cellY = (i: number) => top + i * TABLE.height;
  const digits = [..."0123456789ABCDEF"];
  return (
    <>
      <Text x={WIDTH / 2} y={PANEL - 16}>{`${hex(byte)} → ${hex(SBOX[byte])}`}</Text>
      <rect x={TABLE.label} y={cellY(row)} width={16 * TABLE.width} height={TABLE.height} className="fill-gray-4" />
      <rect x={cellX(column)} y={top} width={TABLE.width} height={16 * TABLE.height} className="fill-gray-4" />
      <rect x={cellX(column)} y={cellY(row)} width={TABLE.width} height={TABLE.height} className="fill-gray-12" />
      {digits.map((digit, i) => (
        <g key={digit}>
          <Text x={cellX(i) + TABLE.width / 2} y={PANEL + TABLE.header / 2} size={9} className={i === column ? "fill-gray-12 font-bold" : "fill-gray-9"}>
            {digit}
          </Text>
          <Text x={TABLE.label / 2} y={cellY(i) + TABLE.height / 2} size={9} className={i === row ? "fill-gray-12 font-bold" : "fill-gray-9"}>
            {digit}
          </Text>
        </g>
      ))}
      {SBOX.map((value, i) => (
        <Text
          // biome-ignore lint/suspicious/noArrayIndexKey: the table is fixed
          key={i}
          x={cellX(i % 16) + TABLE.width / 2}
          y={cellY(i >> 4) + TABLE.height / 2}
          size={9}
          className={i === byte ? "fill-gray-1" : "fill-gray-11"}
        >
          {hex(value)}
        </Text>
      ))}
    </>
  );
});

/** The picked column, multiplied by the fixed square every column is. */
function MixPanel({ column }: { column: number }) {
  return (
    <>
      {[0, 1, 2, 3].map((row) => (
        <g key={row}>
          {MIX[row].map((factor, i) => (
            <Box
              // biome-ignore lint/suspicious/noArrayIndexKey: factors repeat
              key={i}
              x={LEFT + i * 32}
              y={PANEL + row * 32}
              value={hex(factor)}
            />
          ))}
          <Box x={LEFT + 160} y={PANEL + row * 32} value={hex(SHIFTED[column * 4 + row])} />
          <Box x={LEFT + 224} y={PANEL + row * 32} value={hex(MIXED[column * 4 + row])} dark />
        </g>
      ))}
      <Text x={LEFT + 144} y={PANEL + 64}>×</Text>
      <Text x={LEFT + 208} y={PANEL + 64}>=</Text>
    </>
  );
}

/**
 * The first round of a block cipher, one step for each section of the text: the
 * message as bytes, grouped into a block, then keyed, substituted, shifted and
 * mixed. Hovering a byte shows how its new value is worked out.
 */
export function BlockCipher() {
  const { activeSection } = useScroller();
  const isWide = useIsWide();
  const figure = useRef<HTMLDivElement>(null);
  const inView = useInView(figure, { amount: 0.6, once: true });
  const offset = useSnapToGrid(figure);
  // On small screens each figure is its step's own, and plays into it from the
  // one before as it comes into view.
  const own = Math.min(activeSection, STEP.mix);
  const step = isWide || inView ? own : Math.max(own - 1, 0);
  // What's drawn around the block. A small screen's figure is only as tall as
  // its own step's, so it has that one from the start.
  const panel = isWide ? step : own;
  const [steps, setSteps] = useState({ step, from: step });
  if (steps.step !== step) setSteps({ step, from: steps.step });
  const [picked, setPicked] = useState(0);
  const column = Math.floor(picked / 4);

  return (
    <div
      ref={figure}
      className="w-[384px] max-w-[calc(100%-2rem)] mx-auto font-mono select-none"
      style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
    >
      <svg
        viewBox={`0 0 ${WIDTH} ${isWide ? Math.max(...HEIGHTS) : HEIGHTS[own]}`}
        className="block w-full h-auto overflow-visible"
        role="group"
        aria-label={`One round of a block cipher on the message ${MESSAGE}`}
      >
        {PLAIN.map((_, index) => {
          const row = index % 4;
          const first = Math.floor(index / 4);
          const place = (step >= STEP.shift ? (first - row + 4) % 4 : first) * 4 + row;
          const active =
            step === STEP.mix
              ? Math.floor(place / 4) === column
              : (step === STEP.key || step === STEP.substitute) && place === picked;
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: a byte is its place in the message
            <Byte key={index} index={index} step={step} from={steps.from} active={active} onPick={setPicked} />
          );
        })}
        <AnimatePresence initial={false}>
          <motion.g key={panel} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {panel === STEP.key && <KeyPanel picked={picked} />}
            {panel === STEP.substitute && <SubstitutionTable byte={KEYED[picked]} />}
            {panel === STEP.shift &&
              [0, 1, 2, 3].map((row) => (
                <Text key={row} x={LEFT / 2} y={row * CELL + CELL / 2} size={13} className="fill-gray-11">
                  {`← ${row}`}
                </Text>
              ))}
            {panel === STEP.mix && <MixPanel column={column} />}
          </motion.g>
        </AnimatePresence>
      </svg>
    </div>
  );
}
