import type {
  ComponentProps,
  ComponentPropsWithoutRef,
  ReactNode,
} from "react";
import { Button } from "~/components/article/button";
import { Icon } from "~/components/article/icon";
import { Scroller } from "~/components/article/scroller";
import { ScrollerButton } from "~/components/article/scroller-button";
import { Steps } from "~/components/article/steps";
import { Toolbar } from "~/components/article/toolbar";
import type { MdxComponents } from "~/lib/mdx/render";
import { CodeBlock } from "../internet/code-block";
import {
  CaesarBreakControls,
  CaesarCipher,
  CaesarControls,
  CaesarDecryptControls,
  CaesarDevToolbar,
  OneTimePad,
  OneTimePadControls,
  StrongerCiphers,
  StrongerCiphersDevToolbar,
  SubstitutionCipher,
  SubstitutionControls,
  VigenereCipher,
} from "./components/caesar-cipher";
import { EncryptedText } from "./components/encrypted-text";
import { Introduction, Paper } from "./components/paper";
import { slugify } from "./components/table-of-contents";

/** The plain text of a heading's children, for its id. */
const textOf = (node: ReactNode): string =>
  typeof node === "string" || typeof node === "number"
    ? String(node)
    : Array.isArray(node)
      ? node.map(textOf).join("")
      : node && typeof node === "object" && "props" in node
        ? textOf((node.props as { children?: ReactNode }).children)
        : "";

/**
 * The components the encryption post's MDX can use. The post is stored in a
 * Durable Object rather than bundled, so it can't import anything itself:
 * a component has to be listed here to be usable.
 */
export const customComponents = {
  Introduction,
  Button,
  Icon,
  // Each Scroller lies on its own sheet of paper.
  Scroller: (props: ComponentProps<typeof Scroller>) => (
    <Paper>
      <Scroller {...props} />
    </Paper>
  ),
  ScrollerButton,
  Steps,
  Toolbar,
  CaesarCipher,
  CaesarControls,
  CaesarDecryptControls,
  CaesarBreakControls,
  CaesarDevToolbar,
  SubstitutionCipher,
  SubstitutionControls,
  VigenereCipher,
  OneTimePad,
  OneTimePadControls,
  StrongerCiphers,
  StrongerCiphersDevToolbar,
  EncryptedText,
} satisfies MdxComponents;

export const componentNames = Object.keys(
  customComponents,
) as (keyof typeof customComponents)[];

// Defined once, outside any component: a new object (with new inline
// components) on every render would remount every heading, list and code
// block each time the page re-renders, such as when the URL's hash changes.
export const mdxComponents: MdxComponents = {
  ...customComponents,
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
    <ol className="grid list-decimal gap-y-2 pl-6 tabular-nums marker:text-gray-9">
      {children}
    </ol>
  ),
  ul: ({ children }: { children: ReactNode }) => (
    <ul className="grid list-disc gap-y-2 pl-6">{children}</ul>
  ),
  a: ({ children, href }: { children: ReactNode; href?: string }) => (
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
