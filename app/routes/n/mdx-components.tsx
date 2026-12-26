import type { ComponentProps, ReactNode } from "react";
import { Button } from "~/components/article/button";
import { Toolbar } from "~/components/article/toolbar";
import { CodeBlock } from "~/routes/internet/code-block";

/** Components available to every note, on top of the site-wide ones in `app/mdx-components.tsx`. */
export const noteComponents = {
  h2: (props: ComponentProps<"h2">) => <h2 className="text-2xl font-medium" {...props} />,
  h3: (props: ComponentProps<"h3">) => <h3 className="text-xl font-medium" {...props} />,
  ol: ({ children }: { children?: ReactNode }) => (
    <ol className="grid list-decimal gap-y-2 pl-6 tabular-nums marker:text-gray-9">{children}</ol>
  ),
  ul: ({ children }: { children?: ReactNode }) => (
    <ul className="grid list-disc gap-y-2 pl-6 [li>&]:mt-2">{children}</ul>
  ),
  a: ({ children, href }: { children?: ReactNode; href?: string }) => (
    <a className="underline [overflow-wrap:anywhere]" href={href}>
      {children}
    </a>
  ),
  strong: ({ children }: { children?: ReactNode }) => (
    <strong className="font-medium">{children}</strong>
  ),
  // The site-wide hr spans the article grid's three columns, which notes don't have.
  hr: () => <hr className="my-4 border-dashed border-black/10 lg:my-10" />,
  pre: CodeBlock,
  Button,
  Toolbar,
};
