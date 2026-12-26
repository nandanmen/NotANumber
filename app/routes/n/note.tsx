import type { MDXProps } from "mdx/types";
import { type ComponentType, type ReactNode, Suspense, lazy } from "react";
import { data, isRouteErrorResponse, useLoaderData } from "react-router";
import { articleMetadata, toMeta } from "~/lib/meta";
import { loadNote } from "~/lib/notes";
import ogImage from "../(main)/opengraph-image.png";
import type { Route } from "./+types/note";
import { noteComponents } from "./mdx-components";
import { Paper } from "./paper";

const lazyNotes = new Map<string, ComponentType<MDXProps>>();

function getNoteComponent(slug: string) {
  let Note = lazyNotes.get(slug);
  if (!Note) {
    // biome-ignore lint/style/noNonNullAssertion: the loader has already 404ed for unknown notes
    Note = lazy(loadNote(slug)!);
    lazyNotes.set(slug, Note);
  }
  return Note;
}

export async function loader({ params }: Route.LoaderArgs) {
  const load = loadNote(params.note);
  if (!load) throw data("Note not found", { status: 404 });

  const { metadata } = await load();
  return {
    slug: params.note,
    title: metadata?.title ?? params.note,
    description: metadata?.description,
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return toMeta({ title: "Note not found" });

  const { slug, title, description = "" } = loaderData;
  return toMeta(articleMetadata({ title, description, path: `/n/${slug}` }), { image: ogImage });
}

/**
 * The note's sheet of paper. From lg up it reaches past the column it's in, on
 * both sides, and moves up so its top edge lines up with the top of the "NaN" in
 * the header. The paper's top padding then puts the title on the same baseline as
 * the first note in the list beside it, so change the two together.
 */
function NoteMain({ children }: { children: ReactNode }) {
  return (
    <main className="text-base leading-relaxed mx-auto pt-9 pb-16 max-lg:max-w-[calc(60ch+8rem)] lg:-mx-16 lg:-mt-[87px] lg:pt-0 lg:pb-32 xl:-mx-41">
      <Paper>{children}</Paper>
    </main>
  );
}

// Rendered inside the notes layout, so the list of notes stays around a bad link.
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <NoteMain>
      <div className="max-w-[60ch] mx-auto grid gap-y-6">
        <h1 className="text-4xl font-serif">{notFound ? "Note not found" : "Oops"}</h1>
        <p>
          {notFound
            ? "There's no note at this address."
            : "Something went wrong loading this note."}
        </p>
      </div>
    </NoteMain>
  );
}

export default function Note() {
  const { slug, title } = useLoaderData<typeof loader>();
  const Content = getNoteComponent(slug);

  return (
    <NoteMain>
      <article className="max-w-[60ch] mx-auto grid grid-cols-[minmax(0,1fr)] gap-y-6 [&_:not(pre)>code]:bg-white [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:ring-1 [&_:not(pre)>code]:ring-black/15 [&_:not(pre)>code]:text-[0.875em]">
        <h1 className="text-4xl font-serif">{title}</h1>
        <Suspense>
          <Content components={noteComponents} />
        </Suspense>
      </article>
    </NoteMain>
  );
}
