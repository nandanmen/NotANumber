import { delay } from "motion/react";
import { useEffect, useState } from "react";
import { GRID_SIZE } from "../../encryption/components/paper";
import { Canvas } from "./canvas";
import { type Box, NODE_WIDTH, edgePath } from "./edges";
import { InputField } from "./input-field";
import { Timeline } from "./timeline";
import type {
  AnimationDefinition,
  TransitionDefinition,
  Values,
} from "./types";
import { useClockSpeed } from "./use-clock-speed";

// How long a replay shows where it starts from, long enough for that frame's
// own animations to finish.
const REPLAY_HOLD_MS = 900;
// The visual is drawn at its full 500px and scaled down into the node.
const PREVIEW_SCALE = 0.62;

// The post's figure grid: a line every 32px, one down the middle. The lines
// stay at least 1px on screen however far the node is scaled down.
const LINE = `max(1px, calc(1px / (var(--zoom) * ${PREVIEW_SCALE})))`;
const lines = (direction: string) =>
  `linear-gradient(${direction}, transparent 16px, var(--color-border) 16px calc(16px + ${LINE}), transparent calc(16px + ${LINE}))`;
const PREVIEW_GRID = {
  backgroundImage: `${lines("to right")}, ${lines("to bottom")}`,
  backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
  backgroundPosition: "50% 0",
};

// The border of nodes and labels: crop marks that stay the same size on screen
// at any zoom, drawn over whatever the box holds.
const MARKS =
  "crop-marks before:z-10 [--crop-mark-width:max(1px,calc(1px/var(--zoom)))]";

// Undoes the camera's zoom, for what should stay one size on screen.
const UNZOOMED = { scale: "calc(1 / var(--zoom))" };

const defaults = (inputs: { id: string; default: Values[string] }[]) =>
  Object.fromEntries(inputs.map((input) => [input.id, input.default]));

const idOf = (transition: { from: string; to: string }) =>
  `${transition.from}-${transition.to}`;

/** The area the states' nodes cover, with room around them for the loops. */
function boundsOf(boxes: Box[], margin: number) {
  const left = Math.min(...boxes.map((box) => box.x)) - margin;
  const top = Math.min(...boxes.map((box) => box.y)) - margin;
  return {
    x: left,
    y: top,
    width: Math.max(...boxes.map((box) => box.x)) + NODE_WIDTH + margin - left,
    height: Math.max(...boxes.map((box) => box.y + box.height)) + margin - top,
  };
}

/** An animation's states and transitions, with its inputs above and timeline below. */
export function Graph({ animation }: { animation: AnimationDefinition }) {
  const { Preview } = animation;
  const [values, setValues] = useState<Values>(() =>
    defaults(animation.inputs),
  );
  const [stateValues, setStateValues] = useState<Record<string, Values>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [node, setNode] = useState<string | null>(null);
  const [speed, setSpeed] = useState(1);
  // `run` tells replays apart; `playing` is false while showing the start.
  const [replay, setReplay] = useState<{
    run: number;
    playing: boolean;
  } | null>(null);

  const stateOf = (id: string) => {
    const state = animation.states.find((s) => s.id === id);
    if (!state) throw new Error(`${animation.id} has no state "${id}"`);
    return state;
  };
  const inputsOf = (id: string) => stateOf(id).inputs?.(values) ?? [];
  const valuesOf = (id: string) => ({
    ...defaults(inputsOf(id)),
    ...stateValues[id],
  });
  const frameOf = (id: string) => stateOf(id).frame(values, valuesOf(id));
  const framesOf = (transition: TransitionDefinition<unknown>) => {
    const from = frameOf(transition.from);
    const to = frameOf(transition.to);
    return transition.frames?.(values, from, to) ?? { from, to };
  };

  const previewHeight = animation.previewHeight * PREVIEW_SCALE;
  const boxOf = (id: string): Box => ({
    ...stateOf(id).position,
    height: previewHeight,
  });

  // The one picked, or else the selected node's transition to itself.
  const transition = animation.transitions.find((t) =>
    node ? t.from === node && t.to === node : idOf(t) === selected,
  );
  const frames = transition && framesOf(transition);

  useEffect(() => {
    if (!replay || replay.playing) return;
    return delay(() => setReplay({ ...replay, playing: true }), REPLAY_HOLD_MS);
  }, [replay]);

  // Only slowed while the timeline, which says so, is open.
  useClockSpeed(transition ? speed : 1);

  const select = (id: string | null) => {
    setSelected(id);
    setNode(null);
    setReplay(null);
  };
  const selectNode = (id: string) => {
    select(null);
    setNode(id);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelected(null);
        setNode(null);
        setReplay(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const bounds = boundsOf(
    animation.states.map((state) => boxOf(state.id)),
    180,
  );

  const edges = animation.transitions.map((t) => ({
    transition: t,
    id: idOf(t),
    active: t === transition,
    ...edgePath(boxOf(t.from), boxOf(t.to), {
      loop: t.from === t.to,
      paired: animation.transitions.some(
        (other) => other.from === t.to && other.to === t.from,
      ),
      side: t.side,
    }),
  }));

  return (
    <div className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto]">
      <Canvas
        bounds={bounds}
        onBackgroundClick={() => select(null)}
        header={animation.inputs.map((input) => (
          <InputField
            key={input.id}
            input={input}
            value={values[input.id]}
            onChange={(value) => {
              setValues({ ...values, [input.id]: value });
              setReplay(null);
            }}
          />
        ))}
      >
        <svg
          aria-hidden="true"
          className="absolute top-0 left-0 overflow-visible"
          width={1}
          height={1}
        >
          <defs>
            {["black", "blue"].map((color) => (
              <marker
                key={color}
                id={`arrow-${color}`}
                viewBox="0 0 10 10"
                refX={9}
                refY={5}
                markerWidth={14}
                markerHeight={14}
                markerUnits="userSpaceOnUse"
                orient="auto-start-reverse"
              >
                <path
                  d="M 2 1 L 9 5 L 2 9"
                  className={`fill-none ${color === "blue" ? "stroke-blue-9" : "stroke-gray-12"}`}
                  // Markers ignore non-scaling-stroke, so this undoes the zoom and
                  // the marker's own 1.4 to match the line.
                  style={{ strokeWidth: "calc(1px / var(--zoom) / 1.4)" }}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </marker>
            ))}
          </defs>
          {edges.map((edge) => (
            // The labels below are the buttons; the lines take clicks too.
            // biome-ignore lint/a11y/useKeyWithClickEvents: each line has a label button for the keyboard
            <g
              key={edge.id}
              className="group cursor-pointer"
              onClick={() => select(edge.id)}
            >
              <path
                d={edge.d}
                className="fill-none stroke-transparent"
                strokeWidth={24}
              />
              <path
                d={edge.d}
                className={`fill-none ${edge.active ? "stroke-blue-9" : "stroke-gray-12"}`}
                strokeWidth={edge.active ? 2 : 1}
                vectorEffect="non-scaling-stroke"
                markerEnd={`url(#arrow-${edge.active ? "blue" : "black"})`}
              />
            </g>
          ))}
        </svg>

        {animation.states.map((state) => {
          const replayed =
            replay !== null && transition?.to === state.id && frames;
          const frame = replayed
            ? replay.playing
              ? frames.to
              : frames.from
            : frameOf(state.id);
          const target = transition?.to === state.id;
          const source = transition?.from === state.id;
          const clicked = node === state.id;
          const inputs = inputsOf(state.id);
          return (
            // Positioned by a wrapper: `crop-marks` needs the node to be relative.
            <div
              key={state.id}
              data-node
              className={`absolute ${clicked ? "z-10" : ""}`}
              style={{
                left: state.position.x,
                top: state.position.y,
                width: NODE_WIDTH,
                height: boxOf(state.id).height,
              }}
            >
              <h3
                className={`absolute bottom-full left-0 origin-bottom-left pb-1.5 text-xs whitespace-nowrap ${clicked ? "text-blue-9" : "text-gray-10"}`}
                style={UNZOOMED}
              >
                <button
                  type="button"
                  aria-pressed={clicked}
                  className="cursor-pointer"
                  onClick={() => selectNode(state.id)}
                >
                  {state.name}
                </button>
              </h3>
              {/* biome-ignore lint/a11y/useKeyWithClickEvents: the title is the button for the keyboard */}
              <article
                aria-label={state.name}
                onClick={() => selectNode(state.id)}
                // The marks stay the same size on screen at any zoom.
                className={`grid size-full content-start cursor-pointer bg-surface ${MARKS} [--crop-mark-overhang:calc(4px/var(--zoom))] ${target || source || clicked ? "[--crop-mark-color:var(--color-blue-9)]" : "[--crop-mark-color:var(--color-gray-12)]"}`}
              >
                {/* Inert: hovering a preview mustn't change what it shows. */}
                <div
                  inert
                  className="relative overflow-hidden bg-gray-1"
                  style={{ height: previewHeight }}
                >
                  {/* The grid is scaled with the visual, so the two line up as
                    they do on the post. */}
                  <div
                    className="absolute top-0 left-1/2 origin-top -translate-x-1/2"
                    style={{
                      ...PREVIEW_GRID,
                      scale: PREVIEW_SCALE,
                      width: NODE_WIDTH / PREVIEW_SCALE,
                      height: animation.previewHeight,
                    }}
                  >
                    <div className="mx-auto w-[500px]">
                      {/* Mounted afresh for each replay. */}
                      <Preview
                        key={replayed ? replay.run : "still"}
                        frame={frame}
                      />
                    </div>
                  </div>
                </div>
              </article>
              {clicked && inputs.length > 0 && (
                // Kept the same size on screen at any zoom.
                <div
                  data-no-pan
                  className="absolute top-0 left-full ml-3 origin-top-left cursor-auto"
                  style={UNZOOMED}
                >
                  <div
                    role="toolbar"
                    aria-label={`${state.name} inputs`}
                    className="flex w-max flex-col gap-2 bg-surface p-2 crop-marks [--crop-mark-overhang:2px] [--crop-mark-color:var(--color-blue-9)]"
                  >
                    {inputs.map((input) => (
                      <InputField
                        key={input.id}
                        input={input}
                        value={valuesOf(state.id)[input.id]}
                        onChange={(value) => {
                          setStateValues({
                            ...stateValues,
                            [state.id]: {
                              ...stateValues[state.id],
                              [input.id]: value,
                            },
                          });
                          setReplay(null);
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {edges.map((edge) => (
          <div
            key={edge.id}
            className="absolute -translate-1/2"
            style={{ left: edge.label.x, top: edge.label.y, ...UNZOOMED }}
          >
            <button
              type="button"
              aria-pressed={edge.active}
              aria-label={`${stateOf(edge.transition.from).name} to ${stateOf(edge.transition.to).name}: ${edge.transition.label}`}
              className={`block px-2 py-0.5 text-xs whitespace-nowrap cursor-pointer crop-marks before:z-10 [--crop-mark-overhang:2px] ${edge.active ? "bg-blue-9 text-white [--crop-mark-color:var(--color-blue-9)]" : "bg-surface hover:bg-gray-3 [--crop-mark-color:var(--color-gray-12)]"}`}
              onClick={() => select(edge.id)}
            >
              {edge.transition.label}
            </button>
          </div>
        ))}
      </Canvas>

      {transition && frames ? (
        <Timeline
          title={`${stateOf(transition.from).name} → ${stateOf(transition.to).name}`}
          trigger={transition.trigger(values)}
          tracks={transition.tracks(values, frames.from, frames.to)}
          replaying={replay?.playing ? replay.run : null}
          speed={speed}
          onSpeedChange={(next) => {
            setSpeed(next);
            setReplay(null);
          }}
          onReplay={() =>
            setReplay((current) => ({
              run: (current?.run ?? 0) + 1,
              playing: false,
            }))
          }
          onClose={() => select(null)}
        />
      ) : (
        <div />
      )}
    </div>
  );
}
