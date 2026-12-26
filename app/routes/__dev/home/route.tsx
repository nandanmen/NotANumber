import "~/app.css";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { FaGithub, FaTwitter } from "react-icons/fa";
import { Link } from "react-router";
import { cn } from "~/lib/cn";
import { Subscribe } from "~/routes/(main)/(content)/subscribe";
import { posts } from "~/routes/(main)/posts";
import { GRID_SIZE, GRID_STYLE, Paper } from "~/routes/encryption/components/paper";
import { FIGURES } from "./figures";
import { SWIFT } from "./sheet";

/*
  A prototype of a new homepage in the style of the encryption post: the posts
  are the text of one sheet of paper, and each has a figure on its grid. To
  ship it, point the index route in routes.ts at this file.
*/

export function meta() {
  return [{ title: "Not a Number" }];
}

const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(date));

/**
 * The post whose figure is shown: the last one pointed at or focused, until
 * scrolling brings another up to be read.
 */
function useActivePost(list: RefObject<HTMLElement | null>, stage: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState(0);
  const scrolledTo = useRef(0);

  useEffect(() => {
    const update = () => {
      const rows = [...(list.current?.children ?? [])];
      const strip = stage.current?.parentElement;
      if (!list.current || !strip) return;
      // Rows pass a line that slides down to the bottom of the screen as the
      // page scrolls, so each gets its turn. It starts at the top of the list,
      // or on small screens once the list meets the strip stuck above it.
      const listTop = list.current.getBoundingClientRect().top + window.scrollY;
      const wide = window.matchMedia("(min-width: 1024px)").matches;
      const from = wide ? listTop : strip.offsetHeight;
      const start = wide ? 0 : listTop - from;
      const end = document.documentElement.scrollHeight - window.innerHeight;
      const progress = Math.max(0, Math.min(1, (window.scrollY - start) / Math.max(1, end - start)));
      const line = from + (window.innerHeight - from) * progress;
      const row = Math.max(0, rows.filter((element) => element.getBoundingClientRect().top <= line).length - 1);
      if (row === scrolledTo.current) return;
      scrolledTo.current = row;
      // A mouse resting on the list has the say over which is picked.
      if (!list.current?.matches(":hover")) setActive(row);
    };
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [list, stage]);

  return [active, setActive] as const;
}

/**
 * The stuck figure slides over the grid, which scrolls with the paper. Once
 * the scrolling stops, this settles it back onto the nearest lines.
 */
function useSettleOnGrid(stage: RefObject<HTMLElement | null>) {
  const y = useMotionValue(0);
  const still = useReducedMotion();
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const settle = () => {
      const grid = stage.current?.closest("[data-paper]")?.querySelector<HTMLElement>("[data-paper-grid]");
      const sticky = stage.current?.parentElement;
      if (!grid || !sticky || grid.offsetParent === null) return y.set(0);
      // The parent sticks and never moves on its own; the stage tops it.
      const top = sticky.getBoundingClientRect().top - grid.getBoundingClientRect().top - (GRID_SIZE / 2 + 0.5);
      const target = Math.round(top / GRID_SIZE) * GRID_SIZE - top;
      if (still) y.set(target);
      else animate(y, target, SWIFT);
    };
    const onScroll = () => {
      clearTimeout(timeout);
      timeout = setTimeout(settle, 120);
    };
    settle();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [stage, y, still]);
  return y;
}

const HOVER_DELAY_MS = 90;

function PostRow({
  post,
  active,
  onActivate,
}: {
  post: (typeof posts)[number];
  active: boolean;
  onActivate: () => void;
}) {
  const external = post.slug.startsWith("https");
  const entering = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(entering.current), []);
  return (
    // Not positioned, and neither is anything in it, so the line it draws to
    // its figure passes under the holes, which are.
    <li>
      <Link
        to={external ? post.slug : `/${post.slug}`}
        // After a moment, so the mouse can cross other rows on its way to the
        // figure without changing it.
        onMouseEnter={() => {
          entering.current = setTimeout(onActivate, HOVER_DELAY_MS);
        }}
        onMouseLeave={() => clearTimeout(entering.current)}
        onFocus={onActivate}
        // Four cells tall with its border, and so its title's middle is on a
        // line of the grid too.
        className="block lg:min-h-32 max-lg:py-5 lg:pt-3.5 lg:pb-4 lg:px-8 xl:px-14 border-b border-border focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-blue-8"
      >
        <span className="flex items-center gap-x-4">
          <h2 className="font-serif text-[26px] leading-9 text-balance">{post.title}</h2>
          <span
            aria-hidden="true"
            // Across the margin and on to the grid's second line down. The grid
            // is centred in a column as wide as this one, which here is 100%
            // and the link's padding.
            className="max-lg:hidden grow self-start mt-[17px] h-px flex items-center justify-end [--inset:32px] xl:[--inset:56px] mr-[calc(-65px-var(--inset)-mod(50%+var(--inset),32px))] transition-[background-size] duration-300 ease-out motion-reduce:transition-none"
            style={{
              backgroundImage: "linear-gradient(var(--color-gray-12), var(--color-gray-12))",
              backgroundRepeat: "no-repeat",
              backgroundSize: active ? "100% 1px" : "0% 1px",
            }}
          >
            <span
              className={cn(
                "shrink-0 size-[7px] -mr-[3px] rounded-full bg-gray-12",
                active ? "transition-opacity delay-200 duration-100" : "opacity-0",
              )}
            />
          </span>
          {/* On small screens, where the figure is above, just the dot. */}
          <span
            aria-hidden="true"
            className={cn("lg:hidden shrink-0 size-[7px] rounded-full bg-gray-12", !active && "opacity-0")}
          />
        </span>
        <span className="mt-1 flex items-baseline justify-between gap-x-6 text-[15px] leading-6 text-gray-11">
          <span className="max-w-[44ch]">{post.shortDescription}</span>
          <time dateTime={post.editedAt} className="shrink-0 text-sm">
            {formatDate(post.editedAt)}
          </time>
        </span>
      </Link>
    </li>
  );
}

export default function Home() {
  const list = useRef<HTMLUListElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [active, setActive] = useActivePost(list, stage);
  const y = useSettleOnGrid(stage);
  const slug = posts[active].slug;
  const Figure = FIGURES[slug];

  return (
    <main className="min-h-screen text-gray-12 [html:has(&)]:bg-page [body:has(&)]:bg-transparent">
      {/* The encryption post's columns: hole margin, text, hole margin, figures. */}
      <div className="mx-auto lg:max-w-[calc(135ch+var(--spacing)*32+64px)] grid grid-cols-[1.25rem_minmax(0,1fr)_1.25rem] lg:grid-cols-[32px_minmax(0,1fr)_32px_minmax(0,1fr)]">
        <header className="col-span-full grid grid-cols-subgrid gap-y-8 pt-8 lg:pt-14 pb-2 lg:pb-6">
          <div className="col-start-2 lg:px-8 xl:px-14 grid gap-y-5 content-start">
            <h1 className="font-serif text-[56px] xl:text-[72px] leading-none -ml-0.5">Not a Number</h1>
            <p className="max-w-[44ch] leading-relaxed">
              Interactive blog posts on computer science and web development by{" "}
              <a className="underline underline-offset-2" href="https://twitter.com/nandafyi">
                Nanda Syahrasyad
              </a>
              .
            </p>
          </div>
          {/* Where the post has its table of contents. */}
          <div className="col-start-2 lg:col-start-4 lg:-ml-px lg:border-l border-border lg:pl-8 lg:pr-8 flex flex-wrap items-start justify-between gap-6">
            <a href="https://svg-animations.how" className="group text-sm leading-relaxed text-gray-11 max-w-[34ch]">
              <span className="block font-medium text-gray-12 underline underline-offset-2 decoration-gray-8 group-hover:decoration-gray-12">
                Interactive SVG Animations
              </span>
              An interactive course on making whimsical SVGs and SVG animations.
            </a>
            <Subscribe />
          </div>
        </header>

        <Paper>
          {/* Below lg, a strip of the grid stuck above the posts. */}
          <div className="col-span-full max-lg:sticky top-0 z-10 max-lg:bg-gray-1 max-lg:border-y border-border lg:col-start-4 lg:col-end-5 lg:row-start-1 lg:pt-[48.5px] lg:pb-8">
            <div aria-hidden="true" className="absolute inset-0 lg:hidden" style={GRID_STYLE} />
            <div className="lg:sticky lg:top-[max(48px,50vh-240px)] h-72 lg:h-[480px] overflow-x-clip">
              <motion.div
                ref={stage}
                style={{ y }}
                className="relative h-full max-lg:p-6 lg:w-[512px] lg:left-1/2 lg:-ml-[255.5px]"
              >
                <AnimatePresence initial={false}>
                  <motion.div
                    key={slug}
                    className="absolute inset-x-5 inset-y-6 lg:inset-0"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    <Figure />
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </div>
          </div>
          <ul ref={list} className="col-start-2 lg:row-start-1 lg:pt-[17px] [&>li:last-child>a]:border-b-transparent">
            {posts.map((post, index) => (
              <PostRow key={post.slug} post={post} active={index === active} onActivate={() => setActive(index)} />
            ))}
          </ul>
        </Paper>

        <footer className="col-start-2 lg:px-8 xl:px-14 pb-12 flex items-center gap-x-5 text-gray-11">
          <a href="https://github.com/nandanmen" aria-label="GitHub" className="hover:text-gray-12">
            <FaGithub />
          </a>
          <a href="https://twitter.com/nandafyi" aria-label="Twitter" className="hover:text-gray-12">
            <FaTwitter />
          </a>
          <p className="ml-auto text-sm">© 2021–{new Date().getFullYear()}</p>
        </footer>
      </div>
    </main>
  );
}
