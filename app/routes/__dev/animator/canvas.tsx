import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

type View = { x: number; y: number; scale: number };
type Bounds = { x: number; y: number; width: number; height: number };

const MIN_SCALE = 0.1;
const MAX_SCALE = 8;
// A drag shorter than this is still a click.
const DRAG_THRESHOLD = 4;

const clamp = (scale: number) =>
  Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

/** `view` rescaled so the point at (x, y) on screen stays put. */
function zoomAt(view: View, x: number, y: number, scale: number): View {
  const next = clamp(scale);
  const ratio = next / view.scale;
  return {
    scale: next,
    x: x - (x - view.x) * ratio,
    y: y - (y - view.y) * ratio,
  };
}

/**
 * A surface to pan, by dragging or scrolling, and to zoom, by pinching or
 * scrolling with ⌘ or ctrl. Anything under `data-no-pan` keeps its own drags.
 */
export function Canvas({
  bounds,
  header,
  onBackgroundClick,
  children,
}: {
  bounds: Bounds;
  /** What shares the header with the zoom controls. */
  header: ReactNode;
  /** A click on the surface itself, not on anything drawn on it. */
  onBackgroundClick: () => void;
  children: ReactNode;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View | null>(null);
  const drag = useRef<{
    pointer: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const dragged = useRef(false);

  const fit = useCallback((area: Bounds) => {
    const element = surface.current;
    if (!element) return;
    const { width, height } = element.getBoundingClientRect();
    const scale = clamp(Math.min(width / area.width, height / area.height, 1));
    setView({
      scale,
      x: (width - area.width * scale) / 2 - area.x * scale,
      y: (height - area.height * scale) / 2 - area.y * scale,
    });
  }, []);

  // Fitted once, to begin with: after that only the reader moves the view.
  const whole = useRef(bounds);
  useEffect(() => fit(whole.current), [fit]);

  // Zooms around the middle of the surface, for the buttons.
  const zoomBy = (factor: number) => {
    const element = surface.current;
    if (!element) return;
    const { width, height } = element.getBoundingClientRect();
    setView(
      (current) =>
        current &&
        zoomAt(current, width / 2, height / 2, current.scale * factor),
    );
  };

  // Listened to directly: React's wheel listeners are passive, and these have
  // to stop the browser scrolling or zooming the page.
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const local = (event: { clientX: number; clientY: number }) => {
      const box = element.getBoundingClientRect();
      return [event.clientX - box.left, event.clientY - box.top] as const;
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) {
        const [x, y] = local(event);
        // Capped so one notch of a mouse wheel isn't a huge jump.
        const delta = Math.max(-40, Math.min(40, event.deltaY));
        setView(
          (current) =>
            current &&
            zoomAt(current, x, y, current.scale * Math.exp(-delta / 100)),
        );
      } else {
        setView(
          (current) =>
            current && {
              ...current,
              x: current.x - event.deltaX,
              y: current.y - event.deltaY,
            },
        );
      }
    };
    // Safari reports a trackpad pinch as gesture events instead.
    let lastScale = 1;
    const onGesture = (event: Event) => {
      event.preventDefault();
      const gesture = event as Event & {
        scale: number;
        clientX: number;
        clientY: number;
      };
      if (event.type === "gesturestart") lastScale = 1;
      const factor = gesture.scale / lastScale;
      lastScale = gesture.scale;
      const [x, y] = local(gesture);
      setView(
        (current) => current && zoomAt(current, x, y, current.scale * factor),
      );
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    element.addEventListener("gesturestart", onGesture);
    element.addEventListener("gesturechange", onGesture);
    return () => {
      element.removeEventListener("wheel", onWheel);
      element.removeEventListener("gesturestart", onGesture);
      element.removeEventListener("gesturechange", onGesture);
    };
  }, []);

  const button = "h-7 min-w-7 rounded px-2 hover:bg-gray-3 cursor-pointer";

  return (
    <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)]">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-gray-6 px-5 py-2">
        {header}
        <div className="ml-auto flex items-center gap-x-0.5 rounded-md bg-surface p-0.5 text-sm tabular-nums shadow-sm ring ring-border">
          <button
            type="button"
            className={button}
            aria-label="Zoom out"
            onClick={() => zoomBy(1 / 1.25)}
          >
            −
          </button>
          <span className="w-12 text-center">
            {Math.round((view?.scale ?? 1) * 100)}%
          </span>
          <button
            type="button"
            className={button}
            aria-label="Zoom in"
            onClick={() => zoomBy(1.25)}
          >
            +
          </button>
          <button type="button" className={button} onClick={() => fit(bounds)}>
            Fit
          </button>
        </div>
      </header>
      <div className="relative overflow-hidden">
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: Escape does the same from the keyboard */}
        <div
          ref={surface}
          className="absolute inset-0 touch-none select-none cursor-grab active:cursor-grabbing"
          onClick={(event) => {
            if (
              !(event.target as Element).closest(
                "button, g, [data-node], [data-no-pan]",
              )
            )
              onBackgroundClick();
          }}
          onPointerDown={(event) => {
            dragged.current = false;
            if (
              event.button > 1 ||
              (event.target as Element).closest("[data-no-pan]")
            )
              return;
            drag.current = {
              pointer: event.pointerId,
              x: event.clientX,
              y: event.clientY,
              moved: false,
            };
          }}
          onPointerMove={(event) => {
            const current = drag.current;
            if (!current || current.pointer !== event.pointerId) return;
            const dx = event.clientX - current.x;
            const dy = event.clientY - current.y;
            if (!current.moved) {
              if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
              current.moved = true;
              dragged.current = true;
              event.currentTarget.setPointerCapture(event.pointerId);
            }
            current.x = event.clientX;
            current.y = event.clientY;
            setView((v) => v && { ...v, x: v.x + dx, y: v.y + dy });
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          // A drag that ends on a transition isn't a click on it.
          onClickCapture={(event) => {
            if (dragged.current) event.stopPropagation();
            dragged.current = false;
          }}
        >
          {/* Hidden until it has been fitted to the screen. */}
          <div
            className={`absolute top-0 left-0 origin-top-left ${view ? "" : "invisible"}`}
            style={
              view
                ? ({
                    transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
                    "--zoom": view.scale,
                  } as CSSProperties)
                : undefined
            }
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
