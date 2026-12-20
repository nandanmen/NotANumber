import "~/app.css";
import { Provider } from "jotai";
import { useState } from "react";
import { InlineEditor } from "~/components/post-editor/inline-editor";
import { ThemeProvider } from "~/components/theme";
import { getAdmin } from "~/lib/admin/auth.server";
import { mdxToHast } from "~/lib/mdx/parse.server";
import { renderMdx } from "~/lib/mdx/render";
import { type Metadata, toMeta } from "~/lib/meta";
import { postStore } from "~/lib/posts.server";
import { Navbar } from "../(main)/(article-grid)/nav";
import type { Route } from "./+types/route";
import { componentNames, mdxComponents } from "./mdx-components";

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

/**
 * The post's MDX lives in the `PostStore` Durable Object (edited at
 * /admin/encryption). It's parsed here, on the server, and the parsed tree is
 * what reaches the browser.
 */
export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const post = await postStore(env, "encryption").read("encryption");
  if (!post) throw new Response("Not found", { status: 404 });
  // Signed-in admins (locally, anyone on localhost with ACCESS_DEV_BYPASS)
  // also get the raw MDX, so they can edit the post in place.
  const admin = await getAdmin(request, env);
  return {
    tree: await mdxToHast(post.content),
    editable: admin ? { post, components: componentNames } : null,
  };
}

export default function Encryption({ loaderData }: Route.ComponentProps) {
  const [editing, setEditing] = useState(false);
  const { editable } = loaderData;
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
            {editable && editing ? (
              <InlineEditor
                post={editable.post}
                components={editable.components}
                onDone={() => setEditing(false)}
              />
            ) : (
              <Provider>{renderMdx(loaderData.tree, mdxComponents)}</Provider>
            )}
          </article>
        </div>
        {editable && !editing ? (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="fixed bottom-6 right-6 z-50 rounded-full bg-gray-12 px-4 py-2 text-sm font-medium text-gray-1 shadow-lg"
          >
            Edit post
          </button>
        ) : null}
      </main>
    </ThemeProvider>
  );
}
