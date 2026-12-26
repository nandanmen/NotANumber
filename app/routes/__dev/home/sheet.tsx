import { type SVGMotionProps, motion, useReducedMotion } from "motion/react";
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";

/** A cell of the paper's grid, which every figure is measured in. */
export const U = 32;

/** The size of the stage the figures share, in cells. */
export const STAGE = { width: 16, height: 15 };

export const HAIRLINE = { strokeWidth: 1, vectorEffect: "non-scaling-stroke" } as const;
export const SWIFT = { type: "spring", stiffness: 280, damping: 26, mass: 0.6 } as const;

/**
 * Counts from 0 to `last`, one step every `ms`, and stays there. Figures mount
 * when their post is picked, so each plays through once and comes to rest.
 */
export function useSteps(last: number, ms = 700) {
  const still = useReducedMotion();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= last) return;
    const timeout = setTimeout(() => setStep(step + 1), step === 0 ? 500 : ms);
    return () => clearTimeout(timeout);
  }, [step, last, ms]);
  return still ? last : step;
}

/**
 * A drawing on the stage, in cells. `box` is the part it fills: on the paper it
 * sits there at full size, so its lines fall on the grid's, and on small
 * screens it's scaled to fit the strip above the posts.
 */
export function Sheet({
  box: [x, y, width, height],
  children,
}: {
  box: [x: number, y: number, width: number, height: number];
  children: ReactNode;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`${x * U} ${y * U} ${width * U} ${height * U}`}
      className="absolute inset-0 size-full overflow-visible select-none lg:inset-auto lg:left-(--x) lg:top-(--y) lg:w-(--w) lg:h-(--h)"
      style={
        {
          "--x": `${x * U}px`,
          "--y": `${y * U}px`,
          "--w": `${width * U}px`,
          "--h": `${height * U}px`,
        } as CSSProperties
      }
    >
      {children}
    </svg>
  );
}

const TONES = {
  paper: { box: "fill-surface stroke-gray-12", text: "fill-gray-12" },
  shade: { box: "fill-gray-4 stroke-gray-12", text: "fill-gray-12" },
  ink: { box: "fill-gray-12 stroke-gray-12", text: "fill-gray-1" },
  blue: { box: "fill-blue-9 stroke-gray-12", text: "fill-white" },
  faded: { box: "fill-gray-2 stroke-gray-7", text: "fill-gray-9" },
};
export type Tone = keyof typeof TONES;

/** Text centred on a point, in cells. */
export function Label({
  x,
  y,
  children,
  className = "fill-gray-11",
  size = 13,
  anchor = "middle",
}: {
  x: number;
  y: number;
  children: ReactNode;
  className?: string;
  size?: number;
  anchor?: "start" | "middle";
}) {
  return (
    <text
      x={x * U}
      y={y * U}
      dy="0.35em"
      textAnchor={anchor}
      className={`font-mono whitespace-pre ${className}`}
      fontSize={size}
    >
      {children}
    </text>
  );
}

/** A box of whole cells with its text in the middle. */
export function Cell({
  x = 0,
  y = 0,
  width = 1,
  height = 1,
  tone = "paper",
  size = 15,
  children,
}: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  tone?: Tone;
  size?: number;
  children?: ReactNode;
}) {
  return (
    <>
      <rect
        x={x * U}
        y={y * U}
        width={width * U}
        height={height * U}
        className={`transition-colors duration-200 ${TONES[tone].box}`}
        {...HAIRLINE}
      />
      {children !== undefined && (
        <Label x={x + width / 2} y={y + height / 2} size={size} className={`transition-colors duration-200 ${TONES[tone].text}`}>
          {children}
        </Label>
      )}
    </>
  );
}

/** A round chip, like the letters on the cipher wheel. */
export function Chip({ x, y, tone = "paper", children }: { x: number; y: number; tone?: Tone; children: ReactNode }) {
  return (
    <>
      <circle cx={x * U} cy={y * U} r={U / 2} className={`transition-colors duration-200 ${TONES[tone].box}`} {...HAIRLINE} />
      <text
        x={x * U}
        y={y * U}
        dy="0.35em"
        textAnchor="middle"
        fontSize={15}
        className={`font-medium transition-colors duration-200 ${TONES[tone].text}`}
      >
        {children}
      </text>
    </>
  );
}

/** A group moved by whole cells. */
export function Move({ x = 0, y = 0, children, ...props }: { x?: number; y?: number; children: ReactNode } & Omit<SVGMotionProps<SVGGElement>, "x" | "y" | "children">) {
  return (
    <motion.g initial={false} animate={{ x: x * U, y: y * U }} transition={SWIFT} {...props}>
      {children}
    </motion.g>
  );
}

/** The cipher wheel's band of dots, as a fill for boxes. */
export function Dots({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={id} patternUnits="userSpaceOnUse" width={8} height={8}>
        <circle cx={4} cy={4} r={1} className="fill-gray-9" />
      </pattern>
    </defs>
  );
}
