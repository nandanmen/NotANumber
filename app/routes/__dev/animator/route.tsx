import "~/app.css";
import { data, useNavigate } from "react-router";
import type { Route } from "./+types/route";
import { ANIMATIONS } from "./animations";
import { Graph } from "./graph";

export function loader({ params }: Route.LoaderArgs) {
  if (!ANIMATIONS.some((animation) => animation.id === params.animation)) {
    throw data(null, { status: 404 });
  }
  return null;
}

export function meta() {
  return [{ title: "Animator" }];
}

export default function Animator({ params }: Route.ComponentProps) {
  const navigate = useNavigate();
  const animation =
    ANIMATIONS.find((a) => a.id === params.animation) ?? ANIMATIONS[0];

  return (
    <main className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] text-gray-12 [html:has(&)]:bg-page [body:has(&)]:bg-transparent">
      <header className="flex items-center gap-x-4 border-b border-gray-6 px-5 py-3">
        <h1 className="text-2xl font-serif">Animator</h1>
        <select
          aria-label="Animation"
          className="h-8 rounded-md border border-gray-7 bg-surface px-2 text-sm"
          value={animation.id}
          onChange={(event) =>
            navigate(`/__dev/animator/${event.target.value}`)
          }
        >
          {ANIMATIONS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </header>
      {/* Keyed so switching animations starts it from its own defaults. */}
      <Graph key={animation.id} animation={animation} />
    </main>
  );
}
