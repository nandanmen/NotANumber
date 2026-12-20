import type { PostStore } from "../../workers/post-store";

/** Slugs whose content lives in the `PostStore` Durable Object. */
export const storedPosts = ["encryption"] as const;
export type StoredPostSlug = (typeof storedPosts)[number];

export function isStoredPost(slug: string | undefined): slug is StoredPostSlug {
  return storedPosts.includes(slug as StoredPostSlug);
}

/** Each post gets its own Durable Object, named after its slug. */
export function postStore(
  env: Env,
  slug: StoredPostSlug,
): DurableObjectStub<PostStore> {
  return env.POSTS.get(env.POSTS.idFromName(slug));
}
