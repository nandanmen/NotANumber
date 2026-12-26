export type Color = "yellow" | "green";

export type SvgBackgroundGradientProps = {
  id: string;
  color?: Color;
};

export const getFillFromId = (id: string) => `url('#${id}')`;

const stopStart = {
  blue: "[stop-color:var(--color-blue4)]",
  green:
    "[stop-color:var(--color-green4)]",
  yellow:
    "[stop-color:var(--color-yellow4)]",
  red: "[stop-color:var(--color-red4)]",
};

const stopEnd = {
  blue: "[stop-color:var(--color-blue6)]",
  green:
    "[stop-color:var(--color-green6)]",
  yellow:
    "[stop-color:var(--color-yellow6)]",
  red: "[stop-color:var(--color-red6)]",
};

export function SvgBackgroundGradient({
  id,
  color,
}: SvgBackgroundGradientProps) {
  return (
    <defs>
      <linearGradient id={id} gradientTransform="rotate(45)">
        <stop offset="0%" className={stopStart[color ?? "blue"]} />
        <stop offset="100%" className={stopEnd[color ?? "blue"]} />
      </linearGradient>
    </defs>
  );
}
