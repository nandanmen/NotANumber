import { DurableObject } from "cloudflare:workers";
import encryptionSeed from "../app/content/encryption.mdx?raw";

/**
 * The MDX each post starts with the first time its store is opened. After
 * that the Durable Object's copy is the source of truth, and editing the file
 * in the repo changes nothing on the site.
 */
const seeds: Record<string, string> = {
  encryption: encryptionSeed,
};

export type StoredPost = {
  slug: string;
  content: string;
  version: number;
  updatedAt: number;
};

export type SaveResult =
  | { ok: true; post: StoredPost }
  | { ok: false; reason: "conflict"; post: StoredPost };

/** How many earlier versions of a post are kept, newest first. */
const REVISIONS_KEPT = 50;

/**
 * One SQLite-backed Durable Object per post, addressed by its slug. It holds
 * the post's current MDX and a short history of earlier saves.
 */
export class PostStore extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS post (
          slug TEXT PRIMARY KEY,
          content TEXT NOT NULL,
          version INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS revision (
          slug TEXT NOT NULL,
          version INTEGER NOT NULL,
          content TEXT NOT NULL,
          saved_at INTEGER NOT NULL,
          PRIMARY KEY (slug, version)
        );
      `);
    });
  }

  read(slug: string): StoredPost | null {
    const row = this.ctx.storage.sql
      .exec<{ content: string; version: number; updated_at: number }>(
        "SELECT content, version, updated_at FROM post WHERE slug = ?",
        slug,
      )
      .toArray()[0];
    if (row) {
      return {
        slug,
        content: row.content,
        version: row.version,
        updatedAt: row.updated_at,
      };
    }

    const seed = seeds[slug];
    if (seed === undefined) return null;
    const now = Date.now();
    this.ctx.storage.sql.exec(
      "INSERT INTO post (slug, content, version, updated_at) VALUES (?, ?, 1, ?)",
      slug,
      seed,
      now,
    );
    return { slug, content: seed, version: 1, updatedAt: now };
  }

  /**
   * Replaces the post's content, unless someone saved since `baseVersion` was
   * read: then nothing changes and the newer copy comes back instead.
   */
  save(slug: string, content: string, baseVersion: number): SaveResult {
    const current = this.read(slug);
    if (!current) throw new Error(`Unknown post: ${slug}`);
    if (current.version !== baseVersion) {
      return { ok: false, reason: "conflict", post: current };
    }

    const sql = this.ctx.storage.sql;
    const now = Date.now();
    const version = current.version + 1;
    this.ctx.storage.transactionSync(() => {
      sql.exec(
        "INSERT OR REPLACE INTO revision (slug, version, content, saved_at) VALUES (?, ?, ?, ?)",
        slug,
        current.version,
        current.content,
        current.updatedAt,
      );
      sql.exec(
        `DELETE FROM revision WHERE slug = ? AND version NOT IN (
          SELECT version FROM revision WHERE slug = ? ORDER BY version DESC LIMIT ?
        )`,
        slug,
        slug,
        REVISIONS_KEPT,
      );
      sql.exec(
        "UPDATE post SET content = ?, version = ?, updated_at = ? WHERE slug = ?",
        content,
        version,
        now,
        slug,
      );
    });
    return { ok: true, post: { slug, content, version, updatedAt: now } };
  }

  revisions(slug: string): { version: number; savedAt: number }[] {
    return this.ctx.storage.sql
      .exec<{ version: number; saved_at: number }>(
        "SELECT version, saved_at FROM revision WHERE slug = ? ORDER BY version DESC",
        slug,
      )
      .toArray()
      .map((row) => ({ version: row.version, savedAt: row.saved_at }));
  }

  revision(slug: string, version: number): string | null {
    const row = this.ctx.storage.sql
      .exec<{ content: string }>(
        "SELECT content FROM revision WHERE slug = ? AND version = ?",
        slug,
        version,
      )
      .toArray()[0];
    return row?.content ?? null;
  }
}
