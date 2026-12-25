import type { ComponentType } from "react";

/** A value the reader can set, on the whole animation or on one state. */
export type Input = { id: string; label: string } & (
  | { type: "text"; default: string; maxLength?: number }
  | { type: "number"; default: number; min: number; max: number }
  | { type: "boolean"; default: boolean }
  | { type: "range"; default: number; min: number; max: number }
  | {
      type: "select";
      default: string;
      options: { value: string; label: string }[];
    }
);

export type Values = Record<string, string | number | boolean>;

export type Easing =
  | { type: "spring"; stiffness: number; damping: number; mass?: number }
  | { type: "ease-out" | "ease-in-out"; duration: number }
  /** A change with no animation. */
  | { type: "instant" };

/** One thing that changes during a transition. Times are in seconds. */
export type Track = {
  target: string;
  change: string;
  delay?: number;
  easing: Easing;
};

export type StateDefinition<Frame> = {
  id: string;
  name: string;
  /** Where the node sits on the canvas. */
  position: { x: number; y: number };
  /** The state's own inputs, which can depend on the animation's. */
  inputs?: (values: Values) => Input[];
  /** What to draw: the preview's props for these inputs. */
  frame: (values: Values, stateValues: Values) => Frame;
};

export type TransitionDefinition<Frame> = {
  from: string;
  to: string;
  label: string;
  /** What makes it happen. */
  trigger: (values: Values) => string;
  /** The side of the node a transition to itself loops out of. */
  side?: "top" | "bottom";
  /**
   * The frames on either end, where they aren't just those of the two states:
   * a transition to itself needs a different value to come from.
   */
  frames?: (
    values: Values,
    from: Frame,
    to: Frame,
  ) => { from: Frame; to: Frame };
  tracks: (values: Values, from: Frame, to: Frame) => Track[];
};

// biome-ignore lint/suspicious/noExplicitAny: each animation has its own frame, and the list holds them all
export type AnimationDefinition<Frame = any> = {
  id: string;
  name: string;
  inputs: Input[];
  states: StateDefinition<Frame>[];
  transitions: TransitionDefinition<Frame>[];
  Preview: ComponentType<{ frame: Frame }>;
  /** How tall the preview draws at its full 500px width, padding included. */
  previewHeight: number;
};
