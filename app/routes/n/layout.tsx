import "~/app.css";
import { Link, NavLink, Outlet, useLoaderData } from "react-router";
import { listNotes } from "~/lib/notes";
import { NotesLabel } from "./notes-label";

export async function loader() {
  return { notes: await listNotes() };
}

export default function NotesLayout() {
  const { notes } = useLoaderData<typeof loader>();

  return (
    // The page and border colors are the encryption post's, which its paper is drawn for.
    <div className="min-h-screen bg-page [--color-page:hsl(0_0%_96%)] [--color-border:rgb(0_0_0/0.06)]">
      <header className="sticky top-0 z-10 w-full p-0 md:p-2">
        <div className="flex items-center h-16 px-5 bg-page md:bg-transparent">
          <div className="flex items-baseline gap-2">
            <p className="font-serif text-2xl translate-y-0.5 text-gray-11 hover:text-green-9 transition-colors">
              <Link to="/">NaN</Link>
            </p>
            {/* The handwriting's baseline sits ~3px above the SVG's bottom edge, plus the wordmark's 2px nudge. */}
            <NotesLabel className="h-5 w-auto translate-y-[5px] text-gray-9" />
          </div>
        </div>
      </header>
      {/* From lg up, the list sits in the left gutter beside the note's sheet of paper: 60ch of text,
          its padding and two hole margins. */}
      <div className="mt-9 lg:grid lg:grid-cols-[minmax(11rem,1fr)_minmax(0,calc(60ch+11rem))_minmax(1.75rem,1fr)] lg:text-lg">
        <nav aria-label="Notes" className="px-5 md:px-7 text-base lg:col-start-1 lg:row-start-1">
          <ul className="grid gap-y-1">
            {notes.map((note) => (
              <li key={note.slug}>
                <NavLink
                  to={`/n/${note.slug}`}
                  className="text-gray-11 hover:text-gray-12 aria-[current=page]:text-gray-12 aria-[current=page]:font-medium"
                >
                  {note.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="lg:col-start-2 lg:row-start-1">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
