import { useState } from "react";
import { Slider } from "~/components/article/slider";
import { SliderPlayButton } from "~/components/article/slider-play-button";
import { ComponentPage } from "./component-page";

export function SliderEntry() {
  const [value, setValue] = useState(2);
  const [found, setFound] = useState(13);

  const [shift, setShift] = useState(2);

  const [boxed, setBoxed] = useState(2);
  const [boxedFound, setBoxedFound] = useState(13);
  const [variant, setVariant] = useState<"default" | "boxed">("boxed");

  return (
    <ComponentPage
      previewControls={(["default", "boxed"] as const).map((option) => (
        <label key={option} className="flex items-center gap-x-1.5 capitalize cursor-pointer">
          <input type="radio" name="variant" checked={variant === option} onChange={() => setVariant(option)} />
          {option}
        </label>
      ))}
      preview={
        <Slider action={<SliderPlayButton />} variant={variant} label="Shift" value={shift} max={25} onChange={setShift} />
      }
    >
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
    </ComponentPage>
  );
}
