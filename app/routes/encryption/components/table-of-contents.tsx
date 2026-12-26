import { useEffect, useState } from "react";
import { cn } from "~/lib/cn";
import source from "../page.mdx?raw";

/** Turns a heading's text into the id it's linked by. */
export function slugify(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-");
}

type Entry = { id: string; text: string; level: 2 | 3 };

/** A heading's text as it reads on the page, without its Markdown. */
const plainText = (markdown: string) =>
  markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|\*|\b_|_\b)/g, "")
    .trim();

/** The article's h2s and h3s, read from its source. */
const ENTRIES: Entry[] = source
  // Lines in code blocks can start with # without being headings.
  .replace(/^```[\s\S]*?^```/gm, "")
  .split("\n")
  .flatMap((line) => {
    const heading = line.match(/^(##|###) (.+)$/);
    if (!heading) return [];
    const text = plainText(heading[2]);
    return [{ id: slugify(text), text, level: heading[1] === "##" ? 2 : 3 }];
  });

// How far below the top of the screen a heading has to scroll before its
// section counts as the one being read: just under the sticky navbar.
const ACTIVE_OFFSET = 120;

/** A list of the article's h2s and h3s, marking the section being read. */
export function TableOfContents() {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const ids = ENTRIES.map((entry) => entry.id);

    const update = () => {
      // The last headings may never scroll up to ACTIVE_OFFSET before the
      // page ends. Over the last screen of scrolling, the line a heading has
      // to pass slides down to the bottom of the screen, so each still gets
      // its turn and the last one is marked at the end of the page.
      const remaining =
        document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      const progress = Math.max(0, 1 - remaining / window.innerHeight);
      const line = ACTIVE_OFFSET + (window.innerHeight - ACTIVE_OFFSET) * progress;
      // Looked up by id each time, in case the headings have been re-rendered
      // since they were read.
      const passed = ids.filter((id) => {
        const heading = document.getElementById(id);
        return heading !== null && heading.getBoundingClientRect().top <= line;
      });
      setActiveId(passed.at(-1) ?? null);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    // pt-[5px] puts the first entry on the baseline of the article's first line
    // (text-base, leading-relaxed) beside it.
    <nav
      aria-label="Table of contents"
      className="pt-[5px] text-sm leading-snug border-l border-border pl-8"
    >
      <ol className="grid gap-y-2.5">
        {ENTRIES.map((entry) => (
          <li key={entry.id} className={cn(entry.level === 3 && "pl-5")}>
            <a
              href={`#${entry.id}`}
              aria-current={entry.id === activeId ? "location" : undefined}
              className={cn(
                "text-gray-10 transition-colors duration-150 hover:text-gray-12",
                entry.id === activeId && "text-gray-12",
              )}
            >
              {entry.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
