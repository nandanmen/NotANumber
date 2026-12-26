import {
  Children,
  Fragment,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import cn from "clsx";

type Section = {
  index: number;
  // Listeners for each of the section's own copies of the figure, shown beside
  // its controls on small screens.
  inlineListeners: (slot: number) => Set<ScrollerEventListener>;
};

export type ScrollerEvent = {
  type: string;
  [parameter: string]: unknown;
};

type ScrollerEventListener = (event: ScrollerEvent, index: number) => void;

type AvailableEvents = { index: number; types: string[] } | null;

type FigureState = {
  activeSection: number;
  // Whether the text has got as far as the first section. Always true on small
  // screens.
  reached: boolean;
  // Which of its section's small-screen copies this figure is, in order. A
  // section with several controls shows a copy next to each, and later copies
  // can start from where the earlier ones leave off. The sticky figure is 0.
  slot: number;
  listeners: Set<ScrollerEventListener>;
  availableEvents: AvailableEvents;
  setAvailableEvents: Dispatch<SetStateAction<AvailableEvents>>;
};

const ScrollerContext = createContext<FigureState | null>(null);
const SectionProvider = createContext<Section | null>(null);
// The small-screen figure copy that the controls inside drive.
const FigureSlotContext = createContext(0);

/**
 * How Scrollers inside draw themselves on large screens. "card" (the default):
 * a raised surface of their own, with a hole margin down each side. "inset":
 * flat, with an empty column between the text and the figure, for a page that
 * draws the surface and its hole margins itself, and dashed lines between
 * sections.
 */
export const ScrollerLayoutContext = createContext<"card" | "inset">("card");

type ScrollerProps = {
  children: ReactNode;
  figure: ReactNode;
  /** Controls for putting the figure in any of its states. Dev only. */
  devToolbar?: ReactNode;
};

// Matches Tailwind's `lg` breakpoint, where the figure sits beside the text.
const WIDE_QUERY = "(min-width: 64rem)";

function subscribeToWide(onChange: () => void) {
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Whether the Scroller shows one sticky figure beside the text, rather than a figure per section. */
export function useIsWide() {
  return useSyncExternalStore(
    subscribeToWide,
    () => window.matchMedia(WIDE_QUERY).matches,
    () => false,
  );
}

function isSectionDivider(child: ReactNode) {
  if (!isValidElement(child)) return false;

  if (child.type === "hr") return true;

  if (typeof child.type !== "function") return false;

  const component = child.type as { displayName?: string; name?: string };
  return component.displayName === "hr" || component.name === "hr";
}

function splitSections(children: ReactNode) {
  return Children.toArray(children).reduce<ReactNode[][]>(
    (sections, child) => {
      if (isSectionDivider(child)) {
        sections.push([]);
      } else {
        sections.at(-1)?.push(child);
      }

      return sections;
    },
    [[]],
  );
}

/** Returns the state of a surrounding Scroller. */
export function useScroller() {
  const scroller = useContext(ScrollerContext);

  if (scroller === null) {
    throw new Error("useScroller must be used inside a Scroller figure.");
  }

  return scroller;
}

export function useSection() {
  const section = useContext(SectionProvider);

  if (section === null) {
    throw new Error("useSection must be used inside a SectionProvider.");
  }

  return section;
}

const ACTIVE_THRESHOLD = 0.55;

function PaperGutter() {
  return (
    <div aria-hidden="true" className="relative hidden lg:block">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(circle, var(--scroller-hole-color, var(--olive-2)) 5px, var(--color-border) 5.5px, transparent 6px)",
          backgroundSize: "100% var(--scroller-gutter-size)",
          backgroundRepeat: "repeat-y",
        }}
      />
    </div>
  );
}

export function useScrollerDispatch() {
  const { index, inlineListeners } = useSection();
  const slot = useContext(FigureSlotContext);
  const scroller = useScroller();
  const listeners = useIsWide() ? scroller.listeners : inlineListeners(slot);
  return useCallback(
    (event: ScrollerEvent) => {
      for (const listener of listeners) listener(event, index);
    },
    [index, listeners],
  );
}

export function useScrollerCanSend(event: ScrollerEvent) {
  const { index } = useSection();
  const scroller = useScroller();
  // On small screens every section has its own figure, so its controls always work.
  if (!useIsWide()) return true;
  const { activeSection, availableEvents } = scroller;
  return (
    index === activeSection &&
    availableEvents?.index === index &&
    availableEvents.types.includes(event.type)
  );
}

/**
 * Whether the surrounding section is the one the figure shows. Always true on
 * small screens, where every section has its own copy of the figure.
 */
export function useIsSectionActive() {
  const { index } = useSection();
  const { activeSection } = useScroller();
  const isWide = useIsWide();
  return !isWide || index === activeSection;
}

export function useScrollerEvent(listener: ScrollerEventListener) {
  const { listeners } = useScroller();
  useEffect(() => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [listeners, listener]);
}

/** Keeps a figure's dev toolbar at the bottom of the screen, within its Scroller. */
function DevToolbar({ children }: { children: ReactNode }) {
  return (
    // Over the whole Scroller, so it takes no room in its grid and gives the
    // toolbar all of its height to stick in.
    <div className="pointer-events-none absolute inset-0 z-50 flex flex-col justify-end items-center pb-4">
      <div className="pointer-events-auto sticky bottom-4 w-max max-w-[calc(100vw-2rem)]">
        {children}
      </div>
    </div>
  );
}

/**
 * Presents MDX sections beside a sticky figure. Horizontal rules in children
 * delimit sections, so MDX's `---` syntax can be used as the separator.
 */
export function Scroller({ children, figure, devToolbar }: ScrollerProps) {
  const inset = useContext(ScrollerLayoutContext) === "inset";
  const sections = useMemo(() => splitSections(children), [children]);
  const sectionElements = useRef<Array<HTMLElement | null>>([]);

  const [activeSection, setActiveSection] = useState(0);
  const [reached, setReached] = useState(false);
  const [availableEvents, setAvailableEvents] = useState<AvailableEvents>(null);
  const listenersRef = useRef(new Set<ScrollerEventListener>());

  // biome-ignore lint/correctness/useExhaustiveDependencies: <explanation>
  useEffect(() => {
    let frame: number | undefined;

    const updateActiveSection = () => {
      frame = undefined;
      const activationLine = window.innerHeight * (1 - ACTIVE_THRESHOLD);
      let nextActiveSection = 0;

      for (const [index, section] of sectionElements.current.entries()) {
        if (section && section.getBoundingClientRect().top <= activationLine) {
          nextActiveSection = index;
        }
      }

      setActiveSection(nextActiveSection);
      const first = sectionElements.current[0];
      setReached(!!first && first.getBoundingClientRect().top <= activationLine);
    };

    const requestUpdate = () => {
      if (frame === undefined)
        frame = requestAnimationFrame(updateActiveSection);
    };

    updateActiveSection();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);

    return () => {
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [sections.length]);

  return (
    <ScrollerContext
      value={{
        activeSection,
        reached,
        slot: 0,
        listeners: listenersRef.current,
        availableEvents,
        setAvailableEvents,
      }}
    >
      <div
        className={cn(
          "[--scroller-gutter-size:32px] [--scroller-padding:calc(var(--spacing)*8)] [--scroller-figure-padding:calc(var(--scroller-padding)*2)]",
          "relative grid grid-cols-1 w-full",
          inset
            ? "lg:grid-cols-[minmax(0,1fr)_var(--scroller-gutter-size)_minmax(0,1fr)]"
            : "lg:grid-cols-[var(--scroller-gutter-size)_minmax(0,1fr)_minmax(0,1fr)_var(--scroller-gutter-size)] lg:my-18 first:mt-0 last:mb-0 [&:has(+_[data-scroller])]:mb-0 [[data-scroller]+&]:-mt-2 lg:relative lg:z-1 lg:bg-gray-1 lg:divide-x lg:divide-border lg:shadow max-w-[calc(120ch+var(--scroller-padding)*4+var(--scroller-gutter-size)*2)] mx-auto",
        )}
        data-scroller
        data-full-width
      >
        {!inset && <PaperGutter />}
        <div
          className={cn(
            "grid grid-cols-[minmax(0,60ch)] justify-center gap-y-12",
            inset
              ? "lg:justify-start lg:gap-y-16 lg:px-14 lg:py-16"
              : "lg:grid-cols-[minmax(0,1fr)_minmax(0,60ch)] lg:gap-y-24 lg:p-12 xl:gap-y-32 xl:p-16",
          )}
        >
          {sections.map((section, index) => (
            <Fragment
              // biome-ignore lint/suspicious/noArrayIndexKey: <explanation>
              key={index}
            >
              {inset && index > 0 && (
                <hr className="hidden lg:block border-0 border-t border-dashed border-black/10" />
              )}
              <ScrollerSection
                figure={figure}
                index={index}
                inset={inset}
                sectionRef={(element) => {
                  sectionElements.current[index] = element;
                }}
              >
                {section}
              </ScrollerSection>
            </Fragment>
          ))}
        </div>
        {/* The page draws the hole margin that runs down this column. */}
        {inset && <div aria-hidden="true" className="hidden lg:block" />}
        <figure
          className={cn(
            "hidden lg:block min-w-0 p-(--scroller-padding)",
            inset ? "lg:py-16" : "lg:py-12 xl:py-16",
          )}
          style={{ containerType: "inline-size" }}
        >
          {/* Sticks while the text scrolls, and comes to rest the same
              distance from the bottom as it starts from the top. */}
          <div className="[--grid-size:12.5cqw] xl:[--grid-size:6.25cqw] sticky h-fit top-[calc(var(--grid-size)*3)]">
            {figure}
          </div>
        </figure>
        {!inset && <PaperGutter />}
        {import.meta.env.DEV && devToolbar && <DevToolbar>{devToolbar}</DevToolbar>}
      </div>
    </ScrollerContext>
  );
}

/**
 * Where a section's small-screen figure goes relative to a control that drives
 * it. Components that drive the figure set this as a static `figurePlacement`.
 */
export type FigurePlacement = "before" | "after";

/**
 * Marks where a section's small-screen figure goes, in text with no control to
 * put it by. It draws nothing itself.
 */
export function FigureHere() {
  return null;
}
FigureHere.figurePlacement = "before" satisfies FigurePlacement;

function figurePlacementOf(node: ReactNode): FigurePlacement | null {
  if (!isValidElement<{ children?: ReactNode }>(node)) return null;

  const type = node.type as { figurePlacement?: FigurePlacement };
  if (type.figurePlacement) return type.figurePlacement;

  // Controls can be wrapped, e.g. buttons grouped in a toolbar.
  for (const child of Children.toArray(node.props.children)) {
    const placement = figurePlacementOf(child);
    if (placement) return placement;
  }
  return null;
}

/**
 * Puts a copy of the section's small-screen figure next to each control that
 * drives it, so the result of pressing it shows up right there, or one at the
 * end of the section if nothing drives it. `renderFigure` draws the copy for a
 * given slot; controls are wrapped so they drive their own copy.
 */
function placeInlineFigures(
  children: ReactNode,
  renderFigure: (slot: number) => ReactNode,
) {
  const placed: ReactNode[] = [];
  let slot = 0;
  for (const node of Children.toArray(children)) {
    const placement = figurePlacementOf(node);
    if (!placement) {
      placed.push(node);
      continue;
    }
    const control = (
      <FigureSlotContext key={`control-${slot}`} value={slot}>
        {node}
      </FigureSlotContext>
    );
    const figure = renderFigure(slot);
    placed.push(
      ...(placement === "before" ? [figure, control] : [control, figure]),
    );
    slot++;
  }
  if (slot === 0) placed.push(renderFigure(0));
  return placed;
}

/** One of a section's small-screen figure copies, with its own state. */
function InlineFigure({
  figure,
  index,
  slot,
  listeners,
}: {
  figure: ReactNode;
  index: number;
  slot: number;
  listeners: Set<ScrollerEventListener>;
}) {
  const [availableEvents, setAvailableEvents] = useState<AvailableEvents>(null);
  const state = useMemo(
    () => ({
      activeSection: index,
      reached: true,
      slot,
      listeners,
      availableEvents,
      setAvailableEvents,
    }),
    [index, slot, listeners, availableEvents],
  );

  // A Scroller with an empty figure has nothing to show between its text.
  if (!figure) return null;

  return (
    <ScrollerContext value={state}>
      {/* Stretched to the screen's edges on a darker background. */}
      <div className="lg:hidden [container-type:inline-size] mx-[calc(50%-50vw)] bg-gray-1 py-8">
        {/* flow-root keeps a figure's negative margins (trimming empty space)
            from pulling this box up over the text around it. */}
        <div className="relative flow-root [--grid-size:12.5cqw]">{figure}</div>
      </div>
    </ScrollerContext>
  );
}

function ScrollerSection({
  children,
  figure,
  index,
  inset,
  sectionRef,
}: {
  children: ReactNode;
  figure: ReactNode;
  index: number;
  inset: boolean;
  sectionRef: (element: HTMLElement | null) => void;
}) {
  const listenersBySlot = useRef(
    new Map<number, Set<ScrollerEventListener>>(),
  ).current;
  const inlineListeners = useCallback(
    (slot: number) => {
      let listeners = listenersBySlot.get(slot);
      if (!listeners) {
        listeners = new Set();
        listenersBySlot.set(slot, listeners);
      }
      return listeners;
    },
    [listenersBySlot],
  );

  return (
    <SectionProvider value={{ index, inlineListeners }}>
      <section
        className={cn(
          "grid gap-y-6 auto-rows-min",
          // Room for the figure to be seen beside the section, if there is one.
          figure && "lg:min-h-[45vh]",
          !inset && "lg:col-start-2",
        )}
        ref={sectionRef}
      >
        {placeInlineFigures(children, (slot) => (
          <InlineFigure
            key={`inline-figure-${slot}`}
            figure={figure}
            index={index}
            slot={slot}
            listeners={inlineListeners(slot)}
          />
        ))}
      </section>
    </SectionProvider>
  );
}
