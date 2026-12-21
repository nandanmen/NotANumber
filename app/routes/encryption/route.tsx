import "~/app.css";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { type Metadata, toMeta } from "~/lib/meta";
import { Button } from "~/components/article/button";
import { Icon } from "~/components/article/icon";
import { ScrollerButton } from "~/components/article/scroller-button";
import { Scroller } from "~/components/article/scroller";
import { Steps } from "~/components/article/steps";
import { Toolbar } from "~/components/article/toolbar";
import { CodeBlock } from "../internet/code-block";
import { Navbar } from "../(main)/(article-grid)/nav";
import { Provider } from "jotai";
import EncryptionContent from "./page.mdx";
import { TableOfContents, slugify } from "./components/table-of-contents";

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
  Button,
  Icon,
  Scroller,
  ScrollerButton,
  Steps,
  Toolbar,
  h2: ({ children }: { children: ReactNode }) => (
    <h2
      id={slugify(textOf(children))}
      className="text-2xl font-medium mt-12 scroll-mt-28"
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
    <ol className="grid list-decimal gap-y-2 pl-6 tabular-nums marker:text-gray-9">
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
    <CodeBlock
      {...props}
      className="rounded border-border"
    />
  ),
};

export default function Encryption() {
  return (
    <main className="min-h-screen text-gray-12 [html:has(&)]:bg-page [body:has(&)]:bg-transparent [--scroller-hole-color:var(--color-page)] grid content-start gap-y-10 px-5 pb-32">
      <Navbar fullHeightWhenWide />
      <header className="w-full max-w-[60ch] mx-auto mt-6 text-lg grid gap-y-6">
        <h1 className="text-[56px] font-serif max-lg:leading-[1.05]">
          Encryption
        </h1>
      </header>
      <div className="relative text-lg leading-relaxed -mx-5">
        {/* Screens 1840px wide or more, the same width at which the navbar
            fits beside the scrollers: the contents sit in the space left of
            the text, sticking below the navbar. Scrollers are drawn over
            them. */}
        <aside className="absolute inset-y-0 left-0 hidden w-[calc((100%-60ch)/2)] px-8 min-[1840px]:block">
          <div className="sticky top-28 max-w-56">
            <TableOfContents selector="#encryption-article" />
          </div>
        </aside>
        <article id="encryption-article" className="grid grid-cols-[minmax(1.25rem,1fr)_minmax(0,60ch)_minmax(1.25rem,1fr)] gap-y-6 max-lg:[&>[data-scroller]]:px-5 lg:[&>[data-scroller]:not(:first-child)]:mt-6 lg:[&>[data-scroller]:not(:last-child)]:mb-6 [&>*:not([data-full-width])]:col-start-2 [&>*[data-full-width]]:col-span-full [&_:not(pre)>code]:bg-surface [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:ring-1 [&_:not(pre)>code]:ring-border [&_:not(pre)>code]:text-[0.875em] [&_:not(pre)>code]:whitespace-nowrap">
          <Provider>
            <EncryptionContent
              components={components}
            />
          </Provider>
        </article>
      </div>
    </main>
  );
}
