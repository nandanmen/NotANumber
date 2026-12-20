import {
  type ComponentType,
  Suspense,
  lazy,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link, data, useFetcher } from "react-router";
import { requireAdmin } from "~/lib/admin/auth.server";
import { validateMdx } from "~/lib/mdx/parse.server";
import { isStoredPost, postStore } from "~/lib/posts.server";
import { componentNames } from "../encryption/mdx-components";
import type { Route } from "./+types/post";
import type { EditorProps } from "./editor.client";

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  await requireAdmin(request, env);
  if (!isStoredPost(params.slug))
    throw new Response("Not found", { status: 404 });
  const post = await postStore(env, params.slug).read(params.slug);
  if (!post) throw new Response("Not found", { status: 404 });
  return { post, components: componentNames };
}

export type SaveResponse =
  | { ok: true; version: number; updatedAt: number }
  | {
      ok: false;
      error: string;
      problems?: { line?: number; message: string }[];
    };

export async function action({ request, context, params }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  await requireAdmin(request, env);
  if (!isStoredPost(params.slug))
    throw new Response("Not found", { status: 404 });

  const form = await request.formData();
  const content = String(form.get("content") ?? "");
  const baseVersion = Number(form.get("version"));

  const problems = validateMdx(content, new Set(componentNames));
  if (problems.length > 0) {
    return data<SaveResponse>(
      {
        ok: false,
        error: "The post wasn't saved because its MDX has problems.",
        problems,
      },
      { status: 422 },
    );
  }

  const result = await postStore(env, params.slug).save(
    params.slug,
    content,
    baseVersion,
  );
  if (!result.ok) {
    return data<SaveResponse>(
      {
        ok: false,
        error: `The post was saved somewhere else since you opened it (now version ${result.post.version}). Reload to get the latest copy; copy your changes first if you need them.`,
      },
      { status: 409 },
    );
  }
  return data<SaveResponse>({
    ok: true,
    version: result.post.version,
    updatedAt: result.post.updatedAt,
  });
}

// The editor only runs in the browser: it's loaded after the page hydrates.
const Editor = lazy(
  () => import("./editor.client"),
) as unknown as ComponentType<EditorProps>;

export default function AdminPost({ loaderData }: Route.ComponentProps) {
  const { post, components } = loaderData;
  const fetcher = useFetcher<SaveResponse>();
  const [mounted, setMounted] = useState(false);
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
      { method: "post" },
    );
  const result = fetcher.state === "idle" ? fetcher.data : undefined;
  const error = result && "error" in result ? result : null;

  return (
    <div className="max-w-4xl mx-auto px-5 py-10 grid gap-4">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link to="/admin" className="text-sm text-gray-11 hover:text-gray-12">
          ← Posts
        </Link>
        <h1 className="text-xl font-medium">/{post.slug}</h1>
        <span className="text-sm text-gray-11">
          {dirty
            ? "Unsaved changes"
            : `Version ${version} · saved ${new Date(savedAt).toLocaleString()}`}
        </span>
        <div className="ml-auto flex items-center gap-3">
          <a
            href={`/${post.slug}`}
            target="_blank"
            rel="noreferrer"
            className="text-sm underline"
          >
            View post
          </a>
          <button
            type="button"
            onClick={save}
            disabled={!dirty || saving}
            className="rounded-md bg-gray-12 px-3 py-1.5 text-sm font-medium text-gray-1 disabled:opacity-40"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </header>
      {error ? (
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
      ) : null}
      <div className="rounded-lg border border-gray-6 bg-white min-h-[60vh]">
        {mounted ? (
          <Suspense
            fallback={<p className="p-6 text-gray-11">Loading editor…</p>}
          >
            <Editor
              markdown={post.content}
              components={components}
              onChange={(value) => {
                markdown.current = value;
                setDirty(true);
              }}
              onSave={save}
            />
          </Suspense>
        ) : (
          <p className="p-6 text-gray-11">Loading editor…</p>
        )}
      </div>
    </div>
  );
}
