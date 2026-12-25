import { Link } from "react-router";
import { requireAdmin, signOutUrl } from "~/lib/admin/auth.server";
import { postStore, storedPosts } from "~/lib/posts.server";
import type { Route } from "./+types/index";

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const admin = await requireAdmin(request, env);
  const posts = await Promise.all(
    storedPosts.map(async (slug) => {
      const post = await postStore(env, slug).read(slug);
      return {
        slug,
        version: post?.version ?? 0,
        updatedAt: post?.updatedAt ?? 0,
      };
    }),
  );
  return { posts, email: admin.email, signOutUrl };
}

export default function AdminIndex({ loaderData }: Route.ComponentProps) {
  return (
    <div className="max-w-xl mx-auto px-5 py-16 grid gap-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-medium">Posts</h1>
        <div className="flex items-center gap-3 text-sm text-gray-11">
          <span>{loaderData.email}</span>
          <a href={loaderData.signOutUrl} className="hover:text-gray-12">
            Sign out
          </a>
        </div>
      </header>
      <ul className="grid gap-2">
        {loaderData.posts.map((post) => (
          <li key={post.slug}>
            <Link
              to={`/admin/posts/${post.slug}`}
              className="flex items-center justify-between rounded-lg border border-gray-6 bg-gray-1 px-4 py-3 hover:border-gray-8"
            >
              <span className="font-medium">/{post.slug}</span>
              <span className="text-sm text-gray-11">
                Version {post.version} ·{" "}
                {new Date(post.updatedAt).toLocaleString()}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
