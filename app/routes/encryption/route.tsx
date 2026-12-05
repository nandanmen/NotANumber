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
import { ThemeProvider } from "~/components/theme";
import EncryptionContent from "./page.mdx";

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

const themeClassNames = { dark: "dark", light: "light" };

// Runs while the page is parsed, so a dark system never flashes the light
// theme before ThemeProvider takes over. Mirrors ThemeProvider's choice.
const applyThemeBeforePaint = `try{var t=localStorage.getItem("theme");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.add(d?"dark":"light")}catch(e){}`;

export default function Encryption() {
  return (
    <ThemeProvider classNames={themeClassNames}>
    {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static inline script */}
    <script dangerouslySetInnerHTML={{ __html: applyThemeBeforePaint }} />
    <main className="min-h-screen text-gray-12 [html:has(&)]:bg-page [body:has(&)]:bg-transparent [--scroller-hole-color:var(--color-page)] grid content-start gap-y-10 px-5 pb-32">
      <Navbar />
      <header className="w-full max-w-[60ch] mx-auto mt-6 text-lg grid gap-y-6">
        <h1 className="text-[56px] font-serif max-lg:leading-[1.05]">
          Encryption
        </h1>
      </header>
      <div className="text-lg leading-relaxed -mx-5">
        <article className="grid grid-cols-[minmax(1.25rem,1fr)_minmax(0,60ch)_minmax(1.25rem,1fr)] gap-y-6 max-lg:[&>[data-scroller]]:px-5 lg:[&>[data-scroller]:not(:first-child)]:mt-6 lg:[&>[data-scroller]:not(:last-child)]:mb-6 [&>*:not([data-full-width])]:col-start-2 [&>*[data-full-width]]:col-span-full [&_:not(pre)>code]:bg-surface [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:ring-1 [&_:not(pre)>code]:ring-border [&_:not(pre)>code]:text-[0.875em] [&_:not(pre)>code]:whitespace-nowrap">
          <Provider>
            <EncryptionContent
              components={{
                Button,
                Icon,
                Scroller,
                ScrollerButton,
                Steps,
                Toolbar,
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
                    className="rounded border-border dark:bg-surface dark:[&_span]:text-gray-12!"
                  />
                ),
              }}
            />
          </Provider>
        </article>
      </div>
    </main>
    </ThemeProvider>
  );
}
