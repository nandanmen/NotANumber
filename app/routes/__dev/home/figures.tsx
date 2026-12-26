import { motion, useReducedMotion } from "motion/react";
import { type ComponentType, type PointerEvent, useEffect, useRef, useState } from "react";
import { CaesarVisual, lettersOf } from "~/routes/encryption/components/caesar-cipher";
import { CAESAR_STEP_MS, introSeconds } from "~/routes/encryption/components/timing";
import { Cell, Chip, Dots, HAIRLINE, Label, Move, STAGE, SWIFT, Sheet, U, useSteps } from "./sheet";

const range = (length: number) => Array.from({ length }, (_, index) => index);

/* Encryption: the post's own wheel, encrypting the site's name. */

const NAME = "NOT A NUMBER";

function Encryption() {
  const still = useReducedMotion();
  const [playIndex, setPlayIndex] = useState<number | null>(-1);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  useEffect(() => {
    if (playIndex === null) return;
    // Settled here rather than while rendering, as the server can't know.
    if (still) return setPlayIndex(null);
    let next = playIndex + 1;
    while (NAME[next] === " ") next++;
    const timeout = setTimeout(
      () => setPlayIndex(next < NAME.length ? next : null),
      playIndex < 0 ? introSeconds(lettersOf(NAME).length) * 1000 : CAESAR_STEP_MS,
    );
    return () => clearTimeout(timeout);
  }, [playIndex, still]);

  return (
    <CaesarVisual
      plainText={NAME}
      shift={2}
      playIndex={playIndex}
      activeIndex={playIndex === null ? activeIndex : playIndex >= 0 ? playIndex : null}
      setActiveIndex={setActiveIndex}
      solved={false}
      // The wheel at 5/7 of its size in the post, so its rim is five cells from
      // its center, and the gap that puts that center on a crossing. On small
      // screens the strip only has room for the wheel.
      className="h-full content-center lg:content-start lg:gap-y-[29.4px] max-lg:[&>div]:hidden [&>svg]:max-w-[240px] lg:[&>svg]:max-w-[357.14px]"
    />
  );
}

/* Database: an append-only log, and an index of each key's latest record. */

const RECORDS = [
  { key: "1", value: "lorem" },
  { key: "7", value: "ipsum" },
  { key: "4", value: "dolor" },
  { key: "1", value: "sit" },
  { key: "4", value: "amet" },
  { key: "7", value: "elit" },
  { key: "1", value: "sed" },
];
const KEYS = ["1", "4", "7"];

function Database() {
  const written = useSteps(RECORDS.length, 650);
  const latest = (key: string) => RECORDS.slice(0, written).map((record) => record.key).lastIndexOf(key);
  const rowY = (row: number) => 3 + row;

  return (
    <Sheet box={[3, 2, 11, 9]}>
      <Dots id="home-db-dots" />
      {KEYS.map((key, index) => {
        const row = latest(key);
        return (
          <g key={key}>
            {row >= 0 && (
              <motion.line
                x1={3.5 * U}
                y1={(4.5 + index * 2) * U}
                x2={7 * U}
                initial={{ y2: (rowY(row) + 0.5) * U, opacity: 0 }}
                animate={{ y2: (rowY(row) + 0.5) * U, opacity: 1 }}
                transition={SWIFT}
                className="stroke-gray-12"
                {...HAIRLINE}
              />
            )}
            <Chip x={3.5} y={4.5 + index * 2} tone={row === written - 1 ? "ink" : "paper"}>
              {key}
            </Chip>
          </g>
        );
      })}
      {RECORDS.slice(0, written).map((record, row) => {
        const stale = latest(record.key) !== row;
        return (
          <motion.g
            // biome-ignore lint/suspicious/noArrayIndexKey: the log only grows
            key={row}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SWIFT}
          >
            <Cell x={7} y={rowY(row)} tone={stale ? "faded" : "shade"}>
              {record.key}
            </Cell>
            <Cell x={8} y={rowY(row)} width={6} tone={stale ? "faded" : "paper"}>
              {record.value}
            </Cell>
            {stale && (
              <rect x={7 * U} y={rowY(row) * U} width={7 * U} height={U} fill="url(#home-db-dots)" opacity={0.5} />
            )}
          </motion.g>
        );
      })}
    </Sheet>
  );
}

/* SVG paths: a curve whose points can be dragged from crossing to crossing. */

const CURVE = [
  { x: 2, y: 10 },
  { x: 3, y: 2 },
  { x: 13, y: 12 },
  { x: 14, y: 4 },
];

function SvgPaths() {
  const [points, setPoints] = useState(CURVE);
  const dragged = useRef<number | null>(null);
  const [start, c1, c2, end] = points;
  const at = ({ x, y }: { x: number; y: number }) => `${x * U} ${y * U}`;

  const drag = (event: PointerEvent<SVGCircleElement>) => {
    if (dragged.current === null) return;
    const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const snap = (value: number, max: number) => Math.max(1, Math.min(Math.round(value / U), max - 1));
    const next = { x: snap(x, STAGE.width), y: snap(y, 13) };
    setPoints((current) => current.map((point, index) => (index === dragged.current ? next : point)));
  };

  return (
    <Sheet box={[1, 1, 14, 13]}>
      {[
        [start, c1],
        [end, c2],
      ].map(([from, to], index) => (
        <line
          // biome-ignore lint/suspicious/noArrayIndexKey: always the two handles
          key={index}
          x1={from.x * U}
          y1={from.y * U}
          x2={to.x * U}
          y2={to.y * U}
          className="stroke-gray-12"
          strokeDasharray="4 3"
          {...HAIRLINE}
        />
      ))}
      <motion.path
        d={`M ${at(start)} C ${at(c1)} ${at(c2)} ${at(end)}`}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.2, ease: "easeInOut", delay: 0.2 }}
        className="fill-none stroke-blue-9"
        strokeWidth={3}
      />
      {points.map((point, index) => {
        const handle = index === 1 || index === 2;
        return (
          <g key={["M", "C1", "C2", "end"][index]}>
            <circle cx={point.x * U} cy={point.y * U} r={handle ? 6 : 8} className={handle ? "fill-surface stroke-gray-12" : "fill-gray-12"} {...HAIRLINE} />
            {/* A bigger target than the point itself. */}
            <circle
              cx={point.x * U}
              cy={point.y * U}
              r={20}
              className="fill-transparent cursor-grab active:cursor-grabbing touch-none"
              onPointerDown={(event) => {
                dragged.current = index;
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={drag}
              onPointerUp={() => {
                dragged.current = null;
              }}
              onPointerCancel={() => {
                dragged.current = null;
              }}
            />
          </g>
        );
      })}
      <Label x={8} y={13.5} size={15} className="fill-gray-12">
        {`M ${start.x} ${start.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${end.x} ${end.y}`}
      </Label>
    </Sheet>
  );
}

/* Keys: a new key means a new element, so the old one leaves as it arrives. */

function Keys() {
  const step = useSteps(2, 1000);
  return (
    <Sheet box={[1, 2, 14, 8]}>
      {range(4).map((index) => {
        const offset = index - step;
        return (
          <motion.g
            key={index}
            initial={false}
            animate={{ x: (8 + offset * 5) * U, opacity: Math.abs(offset) > 1 ? 0 : 1 }}
            transition={SWIFT}
          >
            <rect
              x={-2 * U}
              y={3 * U}
              width={4 * U}
              height={4 * U}
              strokeDasharray={offset === 0 ? undefined : "4 3"}
              className={offset === 0 ? "fill-surface stroke-gray-12" : "fill-gray-2 stroke-gray-9"}
              {...HAIRLINE}
            />
            <Label x={0} y={5} size={40} className={offset === 0 ? "fill-gray-12" : "fill-gray-8"}>
              {index + 1}
            </Label>
          </motion.g>
        );
      })}
      <Label x={8} y={8.5} size={15} className="fill-gray-12">
        {`<motion.div key={${step + 1}} />`}
      </Label>
    </Sheet>
  );
}

/* Magic motion: the box is played from where it was first to where it is last. */

const FIRST = { x: 2, y: 2, size: 3 };
const LAST = { x: 7, y: 5, size: 7 };

function MagicMotion() {
  const step = useSteps(1);
  const box = step === 0 ? FIRST : LAST;
  const corners = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ];
  return (
    <Sheet box={[1, 1, 14, 12]}>
      <Dots id="home-flip-dots" />
      {[FIRST, LAST].map(({ x, y, size }) => (
        <rect key={x} x={x * U} y={y * U} width={size * U} height={size * U} strokeDasharray="4 3" className="fill-none stroke-gray-12" {...HAIRLINE} />
      ))}
      <rect x={FIRST.x * U} y={FIRST.y * U} width={FIRST.size * U} height={FIRST.size * U} fill="url(#home-flip-dots)" />
      {corners.map(([x, y]) => (
        <line
          key={`${x}${y}`}
          x1={(FIRST.x + x * FIRST.size) * U}
          y1={(FIRST.y + y * FIRST.size) * U}
          x2={(LAST.x + x * LAST.size) * U}
          y2={(LAST.y + y * LAST.size) * U}
          className="stroke-gray-12"
          {...HAIRLINE}
        />
      ))}
      <motion.rect
        initial={false}
        animate={{ x: box.x * U, y: box.y * U, width: box.size * U, height: box.size * U }}
        transition={{ type: "spring", stiffness: 50, damping: 13 }}
        className="fill-surface stroke-gray-12"
        {...HAIRLINE}
      />
      {[FIRST, LAST].flatMap(({ x, y, size }) =>
        corners.map(([cx, cy]) => (
          <circle key={`${x}${cx}${cy}`} cx={(x + cx * size) * U} cy={(y + cy * size) * U} r={3} className="fill-gray-12" />
        )),
      )}
    </Sheet>
  );
}

/* Tokenizer: a cursor reads the source, dropping a token as each one ends. */

const SOURCE = "const n = 42";
const TOKENS = [
  { text: "const", type: "keyword", start: 0 },
  { text: "n", type: "name", start: 6 },
  { text: "=", type: "equals", start: 8 },
  { text: "42", type: "number", start: 10 },
];

function Tokenizer() {
  // One step past the last character, when the cursor has gone.
  const cursor = useSteps(SOURCE.length, 260);
  return (
    <Sheet box={[2, 3, 12, 7]}>
      {[...SOURCE].map((char, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: characters repeat
        <Cell key={index} x={2 + index} y={3} tone={index === cursor ? "ink" : index < cursor ? "shade" : "paper"}>
          {char}
        </Cell>
      ))}
      {TOKENS.filter((token) => token.start + token.text.length <= cursor).map(({ text, type, start }) => (
        <g key={type}>
          <motion.line
            x1={(2 + start + text.length / 2) * U}
            x2={(2 + start + text.length / 2) * U}
            y1={4 * U}
            initial={{ y2: 4 * U }}
            animate={{ y2: 7 * U }}
            transition={SWIFT}
            className="stroke-gray-12"
            {...HAIRLINE}
          />
          <motion.g initial={{ y: -3 * U, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={SWIFT}>
            <Cell x={2 + start} y={7} width={text.length}>
              {text}
            </Cell>
            <Label x={2 + start + text.length / 2} y={8.6} size={12}>
              {type}
            </Label>
          </motion.g>
        </g>
      ))}
    </Sheet>
  );
}

/* Arrays: making room for a new item means moving every one after it. */

const ITEMS = ["A", "B", "C", "D"];
const INSERT_AT = 1;

function Arrays() {
  // The items after the gap move last first, then the new one drops in.
  const step = useSteps(ITEMS.length - INSERT_AT + 1, 600);
  const inserted = step > ITEMS.length - INSERT_AT;
  return (
    <Sheet box={[2, 2, 12, 7]}>
      <Dots id="home-array-dots" />
      {range(6).map((index) => (
        <g key={index}>
          <rect x={(2 + index * 2) * U} y={6 * U} width={2 * U} height={2 * U} className="fill-gray-1 stroke-gray-12" {...HAIRLINE} />
          <rect x={(2 + index * 2) * U} y={6 * U} width={2 * U} height={2 * U} fill="url(#home-array-dots)" />
          <Label x={3 + index * 2} y={8.6}>
            {index}
          </Label>
        </g>
      ))}
      {ITEMS.map((item, index) => {
        const moved = index >= INSERT_AT && step >= ITEMS.length - index;
        return (
          <Move key={item} x={2 + (index + (moved ? 1 : 0)) * 2} y={6}>
            <Cell width={2} height={2} size={20} tone={moved ? "shade" : "paper"}>
              {item}
            </Cell>
          </Move>
        );
      })}
      <Move x={2 + INSERT_AT * 2} y={inserted ? 6 : 2}>
        <Cell width={2} height={2} size={20} tone="ink">
          X
        </Cell>
      </Move>
    </Sheet>
  );
}

/* Debugger: stepping through a loop, with its variables beside it. */

const CODE = ["let sum = 0", "for (n of [1, 2, 3]) {", "  sum += n", "}", "print(sum)"];
const TRACE = [
  { line: 0, sum: "–", n: "–" },
  { line: 1, sum: 0, n: 1 },
  { line: 2, sum: 1, n: 1 },
  { line: 1, sum: 1, n: 2 },
  { line: 2, sum: 3, n: 2 },
  { line: 1, sum: 3, n: 3 },
  { line: 2, sum: 6, n: 3 },
  { line: 4, sum: 6, n: "–" },
];

function Debugger() {
  const { line, sum, n } = TRACE[useSteps(TRACE.length - 1, 650)];
  return (
    <Sheet box={[2, 2, 12, 9]}>
      <Cell x={2} y={2} width={12} height={5} />
      <Move x={2} y={2 + line}>
        <rect width={12 * U} height={U} className="fill-gray-12" />
      </Move>
      {CODE.map((text, index) => (
        <g key={text}>
          <Label x={2.5} y={2.5 + index} className={index === line ? "fill-gray-8" : "fill-gray-10"}>
            {index + 1}
          </Label>
          <Label x={3.5} y={2.5 + index} size={15} anchor="start" className={index === line ? "fill-gray-1" : "fill-gray-12"}>
            {text}
          </Label>
        </g>
      ))}
      {Object.entries({ sum, n }).map(([name, value], index) => (
        <g key={name}>
          <Cell x={2 + index * 6} y={9} width={3} tone="shade">
            {name}
          </Cell>
          <Cell x={5 + index * 6} y={9} width={3}>
            {value}
          </Cell>
        </g>
      ))}
    </Sheet>
  );
}

/* Sliding window: the sum of every three neighbours, a step at a time. */

const VALUES = [4, 2, 7, 1, 8, 3];
const WINDOW = 3;

function SlidingWindow() {
  const start = useSteps(VALUES.length - WINDOW, 900);
  const inside = (index: number) => index >= start && index < start + WINDOW;
  const sum = VALUES.slice(start, start + WINDOW).reduce((total, value) => total + value, 0);
  // Its edges run past its corners, like the crop marks on the site's buttons.
  const past = 0.5;
  return (
    <Sheet box={[1, 3, 14, 7]}>
      {VALUES.map((value, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the values never move
        <Cell key={index} x={2 + index * 2} y={4} width={2} height={2} size={20} tone={inside(index) ? "paper" : "faded"}>
          {value}
        </Cell>
      ))}
      <Move x={2 + start * 2} y={4}>
        <path
          d={[
            `M ${-past * U} 0 H ${(WINDOW * 2 + past) * U}`,
            `M ${-past * U} ${2 * U} H ${(WINDOW * 2 + past) * U}`,
            `M 0 ${-past * U} V ${(2 + past) * U}`,
            `M ${WINDOW * 2 * U} ${-past * U} V ${(2 + past) * U}`,
          ].join(" ")}
          className="fill-none stroke-blue-9"
          strokeWidth={2}
        />
        <line x1={3 * U} x2={3 * U} y1={2 * U} y2={4 * U} className="stroke-gray-12" {...HAIRLINE} />
        <Cell x={2} y={4} width={2} height={1} tone="ink">
          {sum}
        </Cell>
      </Move>
    </Sheet>
  );
}

/** Each post's figure, by its slug in posts.tsx. */
export const FIGURES: Record<string, ComponentType> = {
  encryption: Encryption,
  database: Database,
  "svg-paths": SvgPaths,
  "keys-in-framer-motion": Keys,
  "magic-motion": MagicMotion,
  tokenizer: Tokenizer,
  "https://nan-archive.vercel.app/how-arrays-work": Arrays,
  "https://nan-archive.vercel.app/debugger": Debugger,
  "https://nan-archive.vercel.app/sliding-window": SlidingWindow,
};
