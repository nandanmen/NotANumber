import { useEffect, useState } from "react";
import { StepList } from "~/routes/encryption/components/step-list";
import { ComponentPage } from "./component-page";

const DURATION = 750;

/** A letter set as the article sets inline code. */
function Code({ children }: { children: string }) {
  return (
    <code className="crop-marks [--crop-mark-overhang:2px] [--crop-mark-color:var(--color-gray-12)] bg-white px-1 py-0.5 text-[15px]">
      {children}
    </code>
  );
}

const ITEMS = [
  <>
    Map <Code>S</Code> to the first letter of the key <Code>B</Code>;
  </>,
  <>
    Shift <Code>S</Code> by the position of <Code>B</Code> in the alphabet (one, counting from zero);
  </>,
  <>
    <Code>S</Code> is now replaced by <Code>T</Code>.
  </>,
];

/** A StepList that steps and plays on its own, from the given step. */
function Stepper({ initialStep = 0, disabled }: { initialStep?: number; disabled?: boolean }) {
  const [step, setStep] = useState(initialStep);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timeout = setTimeout(() => {
      if (step < ITEMS.length) setStep(step + 1);
      else setPlaying(false);
    }, DURATION);
    return () => clearTimeout(timeout);
  }, [playing, step]);

  return (
    <StepList
      items={ITEMS}
      step={step}
      playing={playing}
      duration={DURATION}
      disabled={disabled}
      onSelect={(next) => {
        if (disabled || next === step) return;
        setPlaying(false);
        setStep(next);
      }}
      onToggle={(from) => {
        if (!playing) setStep(from);
        setPlaying(!playing);
      }}
    />
  );
}

const STATES = [
  { name: "At rest" },
  { name: "On a step", initialStep: 2 },
  { name: "Disabled", disabled: true },
];

export function StepperEntry() {
  return (
    <ComponentPage preview={<Stepper />}>
      {STATES.map(({ name, ...props }) => (
        <section key={name} className="grid gap-y-6">
          <h2 className="text-2xl font-medium">{name}</h2>
          <Stepper {...props} />
        </section>
      ))}
    </ComponentPage>
  );
}
