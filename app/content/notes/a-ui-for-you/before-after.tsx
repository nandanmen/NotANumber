import { type KeyboardEvent, type PointerEvent, type ReactNode, useRef, useState } from "react";

const clamp = (percent: number) => Math.min(100, Math.max(0, percent));

/**
 * One screen split into a before and an after, with a handle to move the split.
 * Both versions fill the whole screen, one on top of the other, and the split
 * decides how much of each shows.
 */
export function BeforeAfter({ before, after }: { before: ReactNode; after: ReactNode }) {
  const [split, setSplit] = useState(50);
  const drag = useRef<{ x: number; split: number; width: number } | null>(null);

  // The split moves by as much as the pointer does, rather than jumping to it,
  // so a tap or the start of a scroll on a phone leaves it where it is.
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, split, width: event.currentTarget.offsetWidth };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const { x, split: from, width } = drag.current;
    setSplit(clamp(from + ((event.clientX - x) / width) * 100));
  };
  const endDrag = () => {
    drag.current = null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = {
      ArrowLeft: split - 5,
      ArrowDown: split - 5,
      ArrowRight: split + 5,
      ArrowUp: split + 5,
      Home: 0,
      End: 100,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setSplit(clamp(next));
  };

  return (
    <div className="mx-auto text-sm leading-normal max-md:max-w-md">
      <div className="mb-2 flex justify-between font-medium text-gray-11">
        <p>Before</p>
        <p>After</p>
      </div>
      <div
        className="relative cursor-ew-resize touch-pan-y select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          inert
          className="grid overflow-hidden rounded-lg bg-kumo-canvas text-kumo-default shadow-xs ring ring-kumo-line *:[grid-area:1/1]"
        >
          <div className="flex min-w-0 flex-col">{before}</div>
          <div
            className="flex min-w-0 flex-col bg-kumo-canvas"
            style={{ clipPath: `inset(0 0 0 ${split}%)` }}
          >
            {after}
          </div>
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label="Split between before and after"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(split)}
          aria-valuetext={`${Math.round(split)}% before, ${Math.round(100 - split)}% after`}
          onKeyDown={onKeyDown}
          className="group absolute inset-y-0 w-0.5 -translate-x-1/2 bg-kumo-contrast outline-none"
          style={{ left: `${split}%` }}
        >
          <span className="absolute top-1/2 left-1/2 grid size-8 -translate-1/2 place-items-center rounded-full bg-kumo-contrast text-white shadow-md ring-kumo-brand group-focus-visible:ring-4">
            <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
              <path
                d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </div>
      </div>
    </div>
  );
}
