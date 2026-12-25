import type { ComponentPropsWithoutRef } from "react";
import cn from "clsx";

/**
 * A secondary button drawn like the boxed slider: a white box with crop marks
 * running past its corners.
 */
export function CropButton({ className, ...props }: ComponentPropsWithoutRef<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "crop-marks [--crop-mark-color:var(--color-gray-12)] h-8 px-3 grid place-items-center bg-surface text-sm text-gray-12 cursor-pointer hover:bg-gray-3 focus-visible:outline-2 focus-visible:outline-blue-8 disabled:text-gray-10 disabled:cursor-not-allowed disabled:hover:bg-surface disabled:[--crop-mark-color:var(--color-gray-10)]",
        className,
      )}
      {...props}
    />
  );
}
