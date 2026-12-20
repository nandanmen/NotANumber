import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Button } from "~/components/article/button";
import { Icon } from "~/components/article/icon";
import { Scroller } from "~/components/article/scroller";
import { ScrollerButton } from "~/components/article/scroller-button";
import { Steps } from "~/components/article/steps";
import { Toolbar } from "~/components/article/toolbar";
import type { MdxComponents } from "~/lib/mdx/render";
import { CodeBlock } from "../internet/code-block";
import {
  CaesarCipher,
  CaesarControls,
  CaesarDecryptControls,
  StrongerCiphers,
  SubstitutionCipher,
  VigenereCipher,
} from "./components/caesar-cipher";
import { EncryptedText } from "./components/encrypted-text";

/**
 * The components the encryption post's MDX can use. The post is stored in a
 * Durable Object rather than bundled, so it can't import anything itself:
 * a component has to be listed here (and in `componentNames`) to be usable.
 */
export const customComponents = {
  Button,
  Icon,
  Scroller,
  ScrollerButton,
  Steps,
  Toolbar,
  CaesarCipher,
  CaesarControls,
  CaesarDecryptControls,
  StrongerCiphers,
  SubstitutionCipher,
  VigenereCipher,
  EncryptedText,
} satisfies MdxComponents;

export const componentNames = Object.keys(
  customComponents,
) as (keyof typeof customComponents)[];

export const mdxComponents: MdxComponents = {
  ...customComponents,
  h2: ({ children }: { children: ReactNode }) => (
    <h2 className="text-2xl font-medium mt-12">{children}</h2>
  ),
  h3: ({ children }: { children: ReactNode }) => (
    <h3 className="text-xl font-medium">{children}</h3>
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
    <CodeBlock
      {...props}
      className="rounded border-border dark:bg-surface dark:[&_span]:text-gray-12!"
    />
  ),
};
