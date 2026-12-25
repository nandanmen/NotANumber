import { type Icon, WarningCircleIcon } from "@phosphor-icons/react";
import { type ReactNode, useId } from "react";
import { cn } from "~/lib/cn";

/*
  Small stand-ins for the parts of Kumo, Cloudflare's design system, that the
  mocks use: https://github.com/cloudflare/kumo. They follow its class names and
  tokens (kumo.css), but only draw the light, resting state. Kumo's base text
  size is 14px, which is `text-sm` here.
*/

/**
 * Kumo's layered card: a tinted title bar with a white sheet laid over it.
 * `aside` sits at the end of the title bar.
 */
export function LayerCard({
  title,
  icon: TitleIcon,
  aside,
  className,
  children,
}: {
  title: ReactNode;
  icon?: Icon;
  aside?: ReactNode;
  /** For the white sheet, such as to drop its padding. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex w-full min-w-0 grow flex-col overflow-hidden rounded-lg bg-kumo-elevated text-kumo-default ring ring-kumo-hairline">
      <div className="flex min-h-11 shrink-0 items-center gap-2 px-4 py-2 font-medium text-kumo-subtle">
        {TitleIcon && <TitleIcon className="size-4 shrink-0" />}
        <p className="min-w-0 truncate">{title}</p>
        {aside && <div className="ml-auto shrink-0">{aside}</div>}
      </div>
      <div
        className={cn(
          "flex grow flex-col overflow-hidden rounded-lg bg-kumo-base p-4 ring ring-kumo-fill",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** Unlike Kumo's, a label that doesn't fit wraps. */
export function Button({
  primary,
  icon: ButtonIcon,
  children,
}: {
  primary?: boolean;
  icon?: Icon;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-9 max-w-full items-center gap-1.5 rounded-lg px-3 py-1.5 text-left leading-5 font-medium shadow-xs ring",
        ButtonIcon && "pl-2.5",
        primary
          ? "bg-linear-to-b from-[color-mix(in_oklch,var(--color-kumo-brand),white_15%)] to-kumo-brand text-white inset-shadow-[0_1px_0_0_color-mix(in_oklch,var(--color-kumo-brand),white_30%)] ring-[color-mix(in_oklch,var(--color-kumo-brand),black_10%)]"
          : "bg-kumo-base text-kumo-default ring-kumo-line",
      )}
    >
      {ButtonIcon && <ButtonIcon className="size-4 shrink-0" />}
      {children}
    </button>
  );
}

const BADGE = "flex w-fit shrink-0 items-center rounded-full px-2 py-0.5 text-xs/4 font-medium";

/** What state something is in, as a colored dot and a label. */
export function StatusBadge({
  tone,
  children,
}: {
  tone: "error" | "warning";
  children: ReactNode;
}) {
  return (
    <span className={cn(BADGE, "gap-1.5 bg-kumo-base text-kumo-default ring ring-kumo-hairline")}>
      <span
        className={cn(
          "size-1.75 rounded-full",
          tone === "error" ? "bg-kumo-badge-red" : "bg-kumo-badge-orange",
        )}
      />
      {children}
    </span>
  );
}

export function ErrorBadge({ children }: { children: ReactNode }) {
  return <span className={cn(BADGE, "bg-kumo-danger-tint text-kumo-danger")}>{children}</span>;
}

export function Banner({
  tone,
  title,
  children,
}: {
  tone: "error" | "warning";
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg px-4 py-3",
        tone === "error"
          ? "bg-kumo-danger-tint text-kumo-danger"
          : "bg-kumo-warning-tint text-kumo-warning",
      )}
    >
      <WarningCircleIcon weight="fill" className="h-[1.375em] w-4 shrink-0" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="leading-snug font-medium">{title}</p>
        {children && <p className="text-[13px] leading-snug">{children}</p>}
      </div>
    </div>
  );
}

/** A metric's name and latest value, as in the legends of Kumo's charts. */
export function Legend({ name, value, unit }: { name: string; value: string; unit?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-center gap-2 text-xs">
        <span className="size-2 rounded-full bg-kumo-chart" />
        {name}
      </p>
      <p className="flex items-baseline gap-1 tabular-nums">
        <span className="text-lg leading-none font-medium">{value}</span>
        {unit && <span className="text-xs leading-none text-kumo-subtle">{unit}</span>}
      </p>
    </div>
  );
}

/**
 * A metric over the last hour, with a labeled line at one of its samples. The
 * labels are HTML so they keep their size when the chart shrinks.
 */
export function Chart({
  values,
  max,
  marker,
  width = 400,
  height = 100,
  className,
}: {
  values: number[];
  max: number;
  marker: { index: number; label: string };
  width?: number;
  height?: number;
  className?: string;
}) {
  const fillId = useId();
  const x = (index: number) => (index / (values.length - 1)) * width;
  const y = (value: number) => height - (value / max) * height;
  const line = values.map((value, i) => `${x(i)},${y(value)}`).join(" ");

  return (
    <div className={cn("text-xs text-kumo-subtle", className)}>
      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="var(--color-kumo-chart)" stopOpacity="0.4" />
              <stop offset="1" stopColor="var(--color-kumo-chart)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 0.5, 1].map((position) => (
            <line
              key={position}
              x2={width}
              y1={position * height}
              y2={position * height}
              strokeDasharray="4 4"
              className="stroke-kumo-fill"
            />
          ))}
          <polygon points={`0,${height} ${line} ${width},${height}`} fill={`url(#${fillId})`} />
          <line
            x1={x(marker.index)}
            x2={x(marker.index)}
            y2={height}
            strokeDasharray="4 4"
            className="stroke-kumo-badge-red"
          />
          <polyline
            points={line}
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-kumo-chart"
          />
        </svg>
        <p
          className="absolute top-1 mr-1.5 rounded-md bg-kumo-danger-tint px-1 text-kumo-danger"
          style={{ right: `${100 - (x(marker.index) / width) * 100}%` }}
        >
          {marker.label}
        </p>
      </div>
      <div className="mt-1.5 flex justify-between">
        <span>1 hour ago</span>
        <span>Now</span>
      </div>
    </div>
  );
}
