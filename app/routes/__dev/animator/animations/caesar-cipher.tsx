import {
  CaesarVisual,
  encrypt,
  lettersOf,
} from "../../../encryption/components/caesar-cipher";
import {
  CAESAR_STEP_MS,
  DRAW_DURATION,
  DRAW_SPRING,
  FILL_STAGGER,
  LETTER_SLIDE_MS,
  PULSE,
  PULSE_RADIUS,
  SPRING,
  introSeconds,
} from "../../../encryption/components/timing";
import type { AnimationDefinition, Track, Values } from "../types";

type Frame = {
  message: string;
  shift: number;
  solved: boolean;
  playIndex: number | null;
  /** The character hovered, when not playing. */
  hoverIndex: number | null;
};

const MAX_SHIFT = 25;

function frameOf(values: Values, at: Partial<Frame> = {}): Frame {
  return {
    message: String(values.message).toUpperCase(),
    shift: Number(values.shift),
    solved: Boolean(values.solved),
    playIndex: null,
    hoverIndex: null,
    ...at,
  };
}

/** Where the message's letters are: the steps playback and hovering can be on. */
function letterIndexes(values: Values) {
  return [...String(values.message).toUpperCase()].flatMap((char, index) =>
    /[A-Z]/.test(char) ? [index] : [],
  );
}

/** A state input choosing one of the message's letters. */
function letterInput(
  values: Values,
  id: string,
  label: string,
  fallback: number,
) {
  const message = String(values.message).toUpperCase();
  const options = letterIndexes(values).map((index) => ({
    value: String(index),
    label: `${index + 1}. ${message[index]}`,
  }));
  return [
    {
      id,
      label,
      type: "select" as const,
      options,
      default: options[Math.min(fallback, options.length - 1)]?.value ?? "",
    },
  ];
}

/** The chosen letter, or the first one if the message no longer has it there. */
function chosenIndex(values: Values, chosen: Values[string] | undefined) {
  const indexes = letterIndexes(values);
  const index = Number(chosen);
  return indexes.includes(index) ? index : (indexes[0] ?? null);
}

const instant = (target: string, change: string): Track => ({
  target,
  change,
  easing: { type: "instant" },
});

const DRAW = DRAW_SPRING;
const SLIDE = { type: "ease-out", duration: LETTER_SLIDE_MS / 1000 } as const;

/** What happens as playback reads the letter at `frame.playIndex`. */
function readTracks(frame: Frame): Track[] {
  const index = frame.playIndex ?? 0;
  const char = frame.message[index];
  const cipher = encrypt(char, frame.shift);
  const first = frame.message.indexOf(char) === index;
  const chips = instant("Message chips", `highlight moves to ${char}`);
  if (!first) {
    return [
      chips,
      {
        target: "Shifted dot",
        change: `${cipher} swells to ${PULSE_RADIUS} and back`,
        easing: { type: "ease-in-out", duration: PULSE.duration },
      },
      { target: "Cipher letter", change: `${cipher} scales in`, easing: SLIDE },
    ];
  }
  return [
    chips,
    {
      target: "Pair line",
      change: `draws from ${char} to ${cipher}`,
      easing: DRAW,
    },
    { target: "Band edge", change: "opens a break for the line", easing: DRAW },
    {
      target: "Shifted dot",
      change: `${cipher} fills`,
      delay: DRAW_DURATION,
      easing: DRAW,
    },
    {
      target: "Cipher letter",
      change: `${cipher} scales in`,
      delay: DRAW_DURATION,
      easing: SLIDE,
    },
  ];
}

export const caesarCipher: AnimationDefinition<Frame> = {
  id: "caesar-cipher",
  name: "Caesar cipher",
  inputs: [
    {
      id: "message",
      label: "message",
      type: "text",
      default: "Not a Number",
      maxLength: 14,
    },
    {
      id: "shift",
      label: "shift",
      type: "number",
      default: 2,
      min: -MAX_SHIFT,
      max: MAX_SHIFT,
    },
    { id: "solved", label: "solved", type: "boolean", default: false },
  ],
  // The message (80px), a 22px gap and the wheel (500px), with 48px above and
  // 54px below to make a whole number of grid cells.
  previewHeight: 704,
  Preview: ({ frame }) => (
    // Spaced as on the post: the message's chips sit in the grid's cells and
    // the wheel's center lands on a crossing.
    <div className="pt-12">
      <CaesarVisual
        plainText={frame.message}
        shift={frame.shift}
        playIndex={frame.playIndex}
        activeIndex={
          frame.playIndex === null
            ? frame.hoverIndex
            : frame.playIndex >= 0
              ? frame.playIndex
              : null
        }
        setActiveIndex={() => {}}
        solved={frame.solved}
        style={{ rowGap: 22 }}
      />
    </div>
  ),
  states: [
    {
      id: "pointed",
      name: "Pointing",
      position: { x: 0, y: 0 },
      inputs: (values) => letterInput(values, "letter", "letter", 0),
      frame: (values, state) =>
        frameOf(values, { hoverIndex: chosenIndex(values, state.letter) }),
    },
    {
      id: "rest",
      name: "Rest",
      position: { x: 700, y: 0 },
      frame: (values) => frameOf(values),
    },
    {
      id: "intro",
      name: "Intro",
      position: { x: 1400, y: 0 },
      frame: (values) => frameOf(values, { playIndex: -1 }),
    },
    {
      id: "reading",
      name: "Reading",
      position: { x: 1050, y: 740 },
      // Steps as on the post's dev toolbar: 0 is before the first letter, then
      // one per letter, since playback skips everything else.
      inputs: (values) => [
        {
          id: "step",
          label: "step",
          type: "range",
          min: 0,
          max: letterIndexes(values).length,
          default: Math.min(2, letterIndexes(values).length),
        },
      ],
      frame: (values, state) => {
        const indexes = letterIndexes(values);
        const step = Math.min(Number(state.step), indexes.length);
        return frameOf(values, {
          playIndex: step === 0 ? -1 : indexes[step - 1],
        });
      },
    },
  ],
  transitions: [
    {
      from: "rest",
      to: "rest",
      side: "top",
      label: "shift changes",
      trigger: () =>
        "The shift slider moves. Changes less than 200ms apart swap the letters without sliding.",
      // From three steps back, or forward at the low end of the range.
      frames: (_, from, to) => ({
        from: {
          ...from,
          shift: to.shift - 3 < -MAX_SHIFT ? to.shift + 3 : to.shift - 3,
        },
        to,
      }),
      tracks: (_, from, to) => {
        const turn = `${from.shift} → ${to.shift}`;
        return [
          {
            target: "Inner ring and band",
            change: `turns, ${turn}`,
            easing: { type: "spring", ...SPRING },
          },
          {
            target: "Shift arc and hand",
            change: `sweeps and recounts, ${turn}`,
            easing: { type: "spring", ...SPRING },
          },
          {
            target: "Cipher letters",
            change: "old slide out left, new slide in from the right",
            easing: SLIDE,
          },
        ];
      },
    },
    {
      from: "rest",
      to: "pointed",
      label: "hover",
      trigger: () => "A letter in the message is hovered or focused.",
      tracks: (_, __, to) => [
        instant("Resting pairs", "lines and filled dots removed"),
        instant(
          "Pointer",
          `jumps to ${to.message[to.hoverIndex ?? 0]}, with its line and dots`,
        ),
        instant("Message chips", "pair highlights"),
      ],
    },
    {
      from: "pointed",
      to: "pointed",
      side: "top",
      label: "another letter",
      trigger: () => "The mouse or focus moves to another letter.",
      frames: (values, from, to) => {
        const indexes = letterIndexes(values);
        const other =
          indexes[(indexes.indexOf(to.hoverIndex ?? 0) + 1) % indexes.length] ??
          null;
        return { from: { ...from, hoverIndex: other }, to };
      },
      tracks: (_, from, to) => [
        instant(
          "Pointer",
          `jumps from ${from.message[from.hoverIndex ?? 0]} to ${to.message[to.hoverIndex ?? 0]}`,
        ),
        instant("Message chips", "highlight moves"),
      ],
    },
    {
      from: "pointed",
      to: "rest",
      label: "leave",
      trigger: () => "The mouse leaves the message, or focus moves away.",
      tracks: () => [
        instant("Pointer", "removed"),
        instant("Resting pairs", "every line and dot is back"),
        instant("Message chips", "highlight clears"),
      ],
    },
    {
      from: "rest",
      to: "intro",
      label: "play",
      trigger: () => "The play button is pressed.",
      tracks: (_, __, to) => [
        instant("Resting pairs", "lines and shifted dots removed"),
        instant("Cipher letters", "cleared"),
        ...lettersOf(to.message).map(
          (char, order): Track => ({
            target: `Plain dot ${char}`,
            change: "fills",
            delay: order * FILL_STAGGER,
            easing: DRAW,
          }),
        ),
      ],
    },
    {
      from: "intro",
      to: "rest",
      label: "stop",
      trigger: () => "The stop button is pressed during the intro.",
      tracks: () => [
        instant("Resting pairs", "every line and dot is drawn"),
        instant("Cipher letters", "filled in"),
      ],
    },
    {
      from: "intro",
      to: "reading",
      label: "first letter",
      trigger: (values) =>
        `${Math.round(introSeconds(lettersOf(String(values.message).toUpperCase()).length) * 1000)}ms after play, once the dots have filled.`,
      frames: (values, from, to) => ({
        from,
        to: { ...to, playIndex: letterIndexes(values)[0] ?? null },
      }),
      tracks: (_, __, to) => readTracks(to),
    },
    {
      from: "reading",
      to: "reading",
      side: "bottom",
      label: "next letter",
      trigger: () =>
        `${CAESAR_STEP_MS}ms after the last letter. A letter read before pulses instead of drawing.`,
      // The first letter has none before it, so show the step to the second.
      frames: (values, from, to) => {
        const indexes = letterIndexes(values);
        const step = Math.max(indexes.indexOf(to.playIndex ?? 0), 1);
        return {
          from: { ...from, playIndex: indexes[step - 1] ?? null },
          to: { ...to, playIndex: indexes[step] ?? indexes[0] ?? null },
        };
      },
      tracks: (_, __, to) => readTracks(to),
    },
    {
      from: "reading",
      to: "rest",
      label: "end or stop",
      trigger: () =>
        `${CAESAR_STEP_MS}ms after the last letter, or when stop is pressed.`,
      tracks: () => [
        instant("Resting pairs", "any letters not yet read are joined"),
        instant("Cipher letters", "any not yet encoded appear"),
        instant("Message chips", "highlight clears"),
      ],
    },
  ],
};
