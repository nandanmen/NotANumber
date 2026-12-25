import { Link, data } from "react-router";
import {
  PostEditor,
  type SaveResponse,
} from "~/components/post-editor/post-editor";
import { requireAdmin } from "~/lib/admin/auth.server";
import { validateMdx } from "~/lib/mdx/parse.server";
import { isStoredPost, postStore } from "~/lib/posts.server";
import { componentNames } from "../encryption/mdx-components";
import type { Route } from "./+types/post";

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  await requireAdmin(request, env);
  if (!isStoredPost(params.slug))
    throw new Response("Not found", { status: 404 });
  const post = await postStore(env, params.slug).read(params.slug);
  if (!post) throw new Response("Not found", { status: 404 });
  return { post, components: componentNames };
}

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

export default function AdminPost({ loaderData }: Route.ComponentProps) {
  const { post, components } = loaderData;
  return (
    <div className="max-w-4xl mx-auto px-5 py-10 grid gap-4">
      <PostEditor
        post={post}
        components={components}
        chrome={({ dirty, saving, version, savedAt, save }) => (
          <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link
              to="/admin"
              className="text-sm text-gray-11 hover:text-gray-12"
            >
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
        )}
      >
        {(editor) => (
          <div className="rounded-lg border border-gray-6 bg-white min-h-[60vh]">
            {editor}
          </div>
        )}
      </PostEditor>
    </div>
  );
}
