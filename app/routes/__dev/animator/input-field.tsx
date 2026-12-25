import { Slider } from "~/components/article/slider";
import type { Input, Values } from "./types";

const field = "h-7 rounded border border-gray-7 bg-surface px-2 text-gray-12";

export function InputField({
  input,
  value = input.default,
  onChange,
}: {
  input: Input;
  value?: Values[string];
  onChange: (value: Values[string]) => void;
}) {
  // The post's slider, which labels itself.
  if (input.type === "range") {
    const current = Math.max(input.min, Math.min(Number(value), input.max));
    return (
      <div className="w-64 font-mono text-xs">
        <Slider
          variant="boxed"
          label={`${input.label} ${current}/${input.max}`}
          value={current}
          min={input.min}
          max={input.max}
          onChange={onChange}
        />
      </div>
    );
  }

  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: every input type renders its control inside
    <label className="flex items-center gap-x-1.5 font-mono text-xs text-gray-11">
      {input.label}
      {input.type === "text" && (
        <input
          className={`${field} w-40`}
          value={String(value)}
          maxLength={input.maxLength}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {input.type === "number" && (
        <input
          type="number"
          className={`${field} w-16`}
          value={Number(value)}
          min={input.min}
          max={input.max}
          onChange={(e) =>
            onChange(
              Math.max(
                input.min,
                Math.min(Math.round(Number(e.target.value)), input.max),
              ),
            )
          }
        />
      )}
      {input.type === "boolean" && (
        <input
          type="checkbox"
          className="size-4 accent-blue-9"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
        />
      )}
      {input.type === "select" && (
        <select
          className={field}
          // A choice that's no longer offered shows as the first one.
          value={
            input.options.some((option) => option.value === value)
              ? String(value)
              : input.options[0]?.value
          }
          onChange={(e) => onChange(e.target.value)}
        >
          {input.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </label>
  );
}
