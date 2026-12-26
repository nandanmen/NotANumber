import "~/app.css";
import { useParams } from "react-router";
import { COMPONENTS } from "./component-page";
import { SliderEntry } from "./slider";
import { StepperEntry } from "./stepper";

const ENTRIES = {
  slider: SliderEntry,
  stepper: StepperEntry,
} satisfies Record<(typeof COMPONENTS)[number], unknown>;

const isComponent = (name = ""): name is keyof typeof ENTRIES => Object.hasOwn(ENTRIES, name);

export function loader({ params }: { params: { component?: string } }) {
  if (!isComponent(params.component)) throw new Response("Not found", { status: 404 });
  return null;
}

export function meta({ params }: { params: { component?: string } }) {
  return [{ title: `${params.component} · Components` }];
}

export default function Components() {
  const { component } = useParams();
  if (!isComponent(component)) return null;
  const Entry = ENTRIES[component];
  return <Entry />;
}
