import "~/app.css";
import { useState } from "react";
import { Slider } from "~/components/article/slider";
import { SliderPlayButton } from "~/components/article/slider-play-button";
import { ScrollerMock } from "./scroller-mock";

export function meta() {
  return [{ title: "Components" }];
}

export default function Components() {
  const [value, setValue] = useState(2);
  const [found, setFound] = useState(13);

  const [shift, setShift] = useState(2);

  const [boxed, setBoxed] = useState(2);
  const [boxedFound, setBoxedFound] = useState(13);
  const [variant, setVariant] = useState<"default" | "boxed">("boxed");

  return (
    <main className="min-h-screen text-gray-12 [html:has(&)]:bg-page [body:has(&)]:bg-transparent">
      <div className="grid lg:grid-cols-[35%_65%]">
        <div className="grid content-start gap-y-10 px-5 py-16 lg:px-12">
          <h1 className="text-4xl font-serif">Components</h1>
          <section className="grid gap-y-6">
            <h2 className="text-2xl font-medium">Slider</h2>
            <Slider
              label="Default"
              value={value}
              max={25}
              onChange={setValue}
            />
            <Slider
              label="Highlighted"
              value={found}
              max={25}
              highlighted
              onChange={setFound}
            />
            <Slider
              label="Disabled"
              value={7}
              max={25}
              disabled
              onChange={() => {}}
            />
          </section>
          <section className="grid gap-y-6">
            <h2 className="text-2xl font-medium">Slider, boxed</h2>
            <Slider
              variant="boxed"
              label="Default"
              value={boxed}
              max={25}
              onChange={setBoxed}
            />
            <Slider
              variant="boxed"
              label="Highlighted"
              value={boxedFound}
              max={25}
              highlighted
              onChange={setBoxedFound}
            />
            <Slider
              variant="boxed"
              label="Disabled"
              value={7}
              max={25}
              disabled
              onChange={() => {}}
            />
          </section>
        </div>
        <section
          aria-label="In the scroller"
          className="relative h-screen lg:sticky lg:top-0"
        >
          <div className="absolute top-4 right-4 z-10 flex gap-x-3 rounded-md bg-surface px-3 py-1.5 text-sm ring ring-border shadow-sm">
            {(["default", "boxed"] as const).map((option) => (
              <label
                key={option}
                className="flex items-center gap-x-1.5 capitalize cursor-pointer"
              >
                <input
                  type="radio"
                  name="variant"
                  checked={variant === option}
                  onChange={() => setVariant(option)}
                />
                {option}
              </label>
            ))}
          </div>
          <ScrollerMock>
            <Slider
              action={<SliderPlayButton />}
              variant={variant}
              label="Shift"
              value={shift}
              max={25}
              onChange={setShift}
            />
          </ScrollerMock>
        </section>
      </div>
    </main>
  );
}
