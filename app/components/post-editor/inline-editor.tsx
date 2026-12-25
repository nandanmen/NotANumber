import { type EditablePost, PostEditor } from "./post-editor";

// Mirrors the article's own typography (see the post route's components), so
// editing in place looks like the page.
const articleClassName = [
  "max-w-none font-sans text-lg leading-relaxed text-gray-12 px-0!",
  "[&_p]:my-6 [&_h2]:text-2xl [&_h2]:font-medium [&_h2]:mt-12 [&_h3]:text-xl [&_h3]:font-medium",
  "[&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&_li]:my-2",
  "[&_strong]:font-medium [&_a]:underline",
].join(" ");

/**
 * Swaps the rendered post for the editor, in the article column. Components
 * show as editable blocks rather than running, and "Done" goes back to the
 * rendered post, which reloads with whatever was last saved.
 */
export function InlineEditor({
  post,
  components,
  onDone,
}: {
  post: EditablePost;
  components: string[];
  onDone: () => void;
}) {
  return (
    <div
      className="grid gap-4 min-w-0 [&_.mdxeditor]:min-w-0 [&_.mdxeditor-toolbar]:flex-wrap [&_.mdxeditor-toolbar]:h-auto [&_.mdxeditor-toolbar]:sticky [&_.mdxeditor-toolbar]:top-20 [&_.mdxeditor-toolbar]:z-40"
      data-inline-editor
    >
      <PostEditor
        post={post}
        components={components}
        contentClassName={articleClassName}
        chrome={({ dirty, saving, version, save }) => (
          <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-gray-12 py-1.5 pl-4 pr-1.5 text-sm text-gray-1 shadow-lg">
            <span className="whitespace-nowrap opacity-80">
              {saving
                ? "Saving…"
                : dirty
                  ? "Unsaved changes"
                  : `Saved · version ${version}`}
            </span>
            <button
              type="button"
              onClick={save}
              disabled={!dirty || saving}
              className="rounded-full bg-gray-1 px-3 py-1 font-medium text-gray-12 disabled:opacity-40"
            >
              Save
            </button>
            <button
              type="button"
              onClick={onDone}
              disabled={dirty || saving}
              title={dirty ? "Save first" : undefined}
              className="rounded-full px-3 py-1 font-medium hover:bg-gray-11 disabled:opacity-40"
            >
              Done
            </button>
          </div>
        )}
      />
    </div>
  );
}
