import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { ScrollerMock } from "./scroller-mock";

export const COMPONENTS = ["slider", "stepper"] as const;

/**
 * One component's page: its states down the left, and it in a mock of the
 * Scroller on the right.
 */
export function ComponentPage({
  children,
  preview,
  previewControls,
}: {
  children: ReactNode;
  preview: ReactNode;
  /** Settings for the preview, set on its corner. */
  previewControls?: ReactNode;
}) {
  return (
    <main className="min-h-screen text-gray-12 [html:has(&)]:bg-page [body:has(&)]:bg-transparent">
      <div className="grid lg:grid-cols-[35%_65%]">
        <div className="grid content-start gap-y-10 px-5 py-16 lg:px-12">
          <header className="grid gap-y-4">
            <h1 className="text-4xl font-serif">Components</h1>
            <nav className="flex gap-x-4 capitalize">
              {COMPONENTS.map((name) => (
                <NavLink
                  key={name}
                  to={`/__dev/components/${name}`}
                  className={({ isActive }) =>
                    isActive ? "text-gray-12 underline underline-offset-4" : "text-gray-10 hover:text-gray-12"
                  }
                >
                  {name}
                </NavLink>
              ))}
            </nav>
          </header>
          {children}
        </div>
        <section aria-label="In the scroller" className="relative h-screen lg:sticky lg:top-0">
          {previewControls && (
            <div className="absolute top-4 right-4 z-10 flex gap-x-3 rounded-md bg-surface px-3 py-1.5 text-sm ring ring-border shadow-sm">
              {previewControls}
            </div>
          )}
          <ScrollerMock>{preview}</ScrollerMock>
        </section>
      </div>
    </main>
  );
}
