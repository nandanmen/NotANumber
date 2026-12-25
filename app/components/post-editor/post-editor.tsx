import {
  type ComponentType,
  type ReactNode,
  Suspense,
  lazy,
  useEffect,
  useRef,
  useState,
} from "react";
import { useFetcher } from "react-router";
import type { EditorProps } from "./editor.client";

/** What /admin/posts/:slug's action answers a save with. */
export type SaveResponse =
  | { ok: true; version: number; updatedAt: number }
  | {
      ok: false;
      error: string;
      problems?: { line?: number; message: string }[];
    };

export type EditablePost = {
  slug: string;
  content: string;
  version: number;
  updatedAt: number;
};

// The editor only runs in the browser: it's loaded after the page hydrates.
const Editor = lazy(
  () => import("./editor.client"),
) as unknown as ComponentType<EditorProps>;

export type PostEditorState = {
  dirty: boolean;
  saving: boolean;
  version: number;
  savedAt: number;
  save: () => void;
};

/**
 * The MDX editor plus its save state. Saves go to the /admin/posts/:slug
 * action (which checks the MDX and the version), so the admin page and the
 * inline editor on the post itself behave the same way. `chrome` renders the
 * surrounding controls (status, Save button) from the current state.
 */
export function PostEditor({
  post,
  components,
  contentClassName,
  chrome,
  children,
}: {
  post: EditablePost;
  components: string[];
  contentClassName?: string;
  chrome: (state: PostEditorState) => ReactNode;
  children?: (editor: ReactNode) => ReactNode;
}) {
  const fetcher = useFetcher<SaveResponse>();
  const [mounted, setMounted] = useState(false);
  // The editor reads its starting content once; later loader data (after a
  // save revalidates the page) must not reset what's being edited.
  const [initial] = useState(post.content);
  const [version, setVersion] = useState(post.version);
  const [savedAt, setSavedAt] = useState(post.updatedAt);
  const [dirty, setDirty] = useState(false);
  // Refs, so the editor's Cmd+S handler always saves the latest copy.
  const markdown = useRef(post.content);
  const versionRef = useRef(version);
  versionRef.current = version;

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data && "version" in fetcher.data) {
      setVersion(fetcher.data.version);
      setSavedAt(fetcher.data.updatedAt);
      setDirty(false);
    }
  }, [fetcher.state, fetcher.data]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const saving = fetcher.state !== "idle";
  const save = () =>
    fetcher.submit(
      { content: markdown.current, version: String(versionRef.current) },
      { method: "post", action: `/admin/posts/${post.slug}` },
    );
  const result = fetcher.state === "idle" ? fetcher.data : undefined;
  const error = result && "error" in result ? result : null;

  const loading = <p className="p-6 text-gray-11">Loading editor…</p>;
  const editor = mounted ? (
    <Suspense fallback={loading}>
      <Editor
        markdown={initial}
        components={components}
        contentClassName={contentClassName}
        onChange={(value) => {
          markdown.current = value;
          setDirty(true);
        }}
        onSave={save}
      />
    </Suspense>
  ) : (
    loading
  );

  return (
    <>
      {chrome({ dirty, saving, version, savedAt, save })}
      {error ? <SaveError error={error} /> : null}
      {children ? children(editor) : editor}
    </>
  );
}

function SaveError({
  error,
}: {
  error: Extract<SaveResponse, { ok: false }>;
}) {
  return (
    <div
      role="alert"
      className="rounded-md border border-red-7 bg-red-2 px-4 py-3 text-sm text-red-11"
    >
      <p>{error.error}</p>
      {error.problems?.length ? (
        <ul className="mt-2 list-disc pl-5">
          {error.problems.map((problem, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static list
            <li key={i}>
              {problem.line ? `Line ${problem.line}: ` : ""}
              {problem.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
