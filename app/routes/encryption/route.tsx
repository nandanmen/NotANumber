import "~/app.css";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { type Metadata, toMeta } from "~/lib/meta";
import { Button } from "~/components/article/button";
import { Icon } from "~/components/article/icon";
import { ScrollerButton } from "~/components/article/scroller-button";
import { Steps } from "~/components/article/steps";
import { Toolbar } from "~/components/article/toolbar";
import { CodeBlock } from "../internet/code-block";
import { Navbar } from "../(main)/(article-grid)/nav";
import { Provider } from "jotai";
import EncryptionContent from "./page.mdx";
import { slugify } from "./components/table-of-contents";
import {
  Introduction,
  PaperScroller,
  ScrollerGroup,
} from "./components/paper";

/** The plain text of a heading's children, for its id. */
const textOf = (node: ReactNode): string =>
  typeof node === "string" || typeof node === "number"
    ? String(node)
    : Array.isArray(node)
      ? node.map(textOf).join("")
      : node && typeof node === "object" && "props" in node
        ? textOf((node.props as { children?: ReactNode }).children)
        : "";

const metadata: Metadata = {
  title: "Encryption",
  description: "An interactive guide to how encryption works.",
  authors: [
    {
      name: "Nanda Syahrasyad",
      url: "https://twitter.com/nandafyi",
    },
  ],
  twitter: {
    card: "summary_large_image",
    title: "Encryption",
    description: "An interactive guide to how encryption works.",
    creator: "@nandafyi",
  },
  openGraph: {
    title: "Encryption",
    description: "An interactive guide to how encryption works.",
    url: "https://nan.fyi/encryption",
    siteName: "Not a Number",
  },
};

export function meta() {
  return toMeta(metadata);
}

// Defined once, outside the component: a new object (with new inline
// components) on every render would remount every heading, list and code
// block each time the page re-renders, such as when the URL's hash changes.
const components = {
  Introduction,
  Button,
  Icon,
  Scroller: PaperScroller,
  ScrollerGroup,
  ScrollerButton,
  Steps,
  Toolbar,
  h2: ({ children }: { children: ReactNode }) => (
    <h2
      id={slugify(textOf(children))}
      className="text-2xl font-medium mt-12 first:mt-0 scroll-mt-28"
    >
      {children}
    </h2>
  ),
  h3: ({ children }: { children: ReactNode }) => (
    <h3
      id={slugify(textOf(children))}
      className="text-xl font-medium scroll-mt-28"
    >
      {children}
    </h3>
  ),
  ol: ({ children }: { children: ReactNode }) => (
    // The numbers are drawn rather than left as markers, to start on the text's
    // left edge.
    <ol className="grid list-none gap-y-1.5 [&>li]:relative [&>li]:pl-6 [&>li]:before:absolute [&>li]:before:left-0 [&>li]:before:text-gray-9 [&>li]:before:tabular-nums [&>li]:before:content-[counter(list-item)'.']">
      {children}
    </ol>
  ),
  ul: ({ children }: { children: ReactNode }) => (
    <ul className="grid list-disc gap-y-2 pl-6">{children}</ul>
  ),
  a: ({
    children,
    href,
  }: {
    children: ReactNode;
    href?: string;
  }) => (
    <a className="underline [overflow-wrap:anywhere]" href={href}>
      {children}
    </a>
  ),
  strong: ({ children }: { children: ReactNode }) => (
    <strong className="font-medium">{children}</strong>
  ),
  pre: (props: ComponentPropsWithoutRef<"pre">) => (
    // The wrapper draws the crop marks, since the block itself scrolls and
    // would clip them.
    <div className="crop-marks [--crop-mark-color:var(--color-gray-12)]">
      <CodeBlock
        {...props}
        // ! because the shared block's own border, background and size
        // come later in the stylesheet.
        className="border-0! bg-white! text-[15px]!"
      />
    </div>
  ),
};

export default function Encryption() {
  return (
    <main className="min-h-screen text-gray-12 [html:has(&)]:bg-page [body:has(&)]:bg-transparent [--scroller-hole-color:var(--color-page)] grid content-start gap-y-10 px-5 pb-32">
      <Navbar />
      {/* Below lg: one column of text, with figures and Scrollers full width.
          From lg: hole margin, text, hole margin, figures (see Paper), edge to
          edge up to the width the Scrollers used to be capped at (120ch of
          text and figures in their 18px type, which is 135ch at this 16px,
          their padding, and two hole margins). */}
      <article
        id="encryption-article"
        className="-mx-5 lg:mx-0 lg:w-[calc(100%+2.5rem)] lg:max-w-[calc(135ch+var(--spacing)*32+64px)] lg:justify-self-center mt-6 text-base leading-relaxed grid grid-cols-[minmax(1.25rem,1fr)_minmax(0,60ch)_minmax(1.25rem,1fr)] lg:grid-cols-[32px_minmax(0,1fr)_32px_minmax(0,1fr)] gap-y-6 [&>*:not([data-full-width])]:col-start-2 lg:[&>*:not([data-full-width])]:mx-14 lg:[&>*:not([data-full-width])]:max-w-[60ch] [&>*[data-full-width]]:col-span-full [&_:not(pre)>code]:bg-white [&_:not(pre)>code]:ring-0 [&_:not(pre)>code]:rounded-none [&_:not(pre)>code]:crop-marks [&_:not(pre)>code]:[--crop-mark-overhang:2px] [&_:not(pre)>code]:[--crop-mark-color:var(--color-gray-12)] [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:text-[15px] [&_:not(pre)>code]:whitespace-nowrap"
      >
        <header className="pb-4">
          <h1 className="text-[56px] font-serif max-lg:leading-[1.05]">
            Encryption
          </h1>
        </header>
        <Provider>
          <EncryptionContent components={components} />
        </Provider>
      </article>
    </main>
  );
}
