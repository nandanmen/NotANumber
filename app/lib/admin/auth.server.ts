import { createRemoteJWKSet, jwtVerify } from "jose";

/**
 * /admin sits behind a Cloudflare Access application. Access signs in the
 * visitor before the request reaches the worker and adds a signed JWT in the
 * `Cf-Access-Jwt-Assertion` header. The worker checks that token's signature
 * against the team's public keys, plus its audience (the application's AUD
 * tag) and issuer, so a request that skipped Access, or came through another
 * Access app, is refused.
 *
 * Config, set on the worker (see .dev.vars.example):
 * - ACCESS_TEAM_DOMAIN: e.g. `nanda.cloudflareaccess.com`
 * - ACCESS_AUD: the Access application's "Application Audience (AUD) Tag"
 *
 * Without both, every admin request is refused.
 */

export type Admin = { email: string };

// Cached per isolate; jose refetches the keys when Access rotates them.
const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function teamOrigin(domain: string): string {
  const host = domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  return `https://${host}`;
}

function keySet(origin: string) {
  let keys = keySets.get(origin);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${origin}/cdn-cgi/access/certs`));
    keySets.set(origin, keys);
  }
  return keys;
}

/**
 * For `wrangler dev` only, where there's no Access in front of the worker:
 * with ACCESS_DEV_BYPASS=true in .dev.vars, requests to localhost are let in.
 * Both have to hold, so setting the variable on a deployed worker does nothing.
 */
function devBypass(request: Request, env: Env): Admin | null {
  if (env.ACCESS_DEV_BYPASS !== "true") return null;
  const { hostname } = new URL(request.url);
  if (
    hostname !== "localhost" &&
    hostname !== "127.0.0.1" &&
    hostname !== "[::1]"
  )
    return null;
  return { email: "local-dev" };
}

function forbidden(message: string): Response {
  return new Response(message, {
    status: 403,
    headers: { "Content-Type": "text/plain" },
  });
}

export async function requireAdmin(request: Request, env: Env): Promise<Admin> {
  const bypass = devBypass(request, env);
  if (bypass) return bypass;

  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) {
    throw forbidden(
      "Admin is off: ACCESS_TEAM_DOMAIN and ACCESS_AUD aren't set on this worker.",
    );
  }

  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token)
    throw forbidden(
      "Sign in through Cloudflare Access to use the admin pages.",
    );

  const origin = teamOrigin(env.ACCESS_TEAM_DOMAIN);
  try {
    const { payload } = await jwtVerify(token, keySet(origin), {
      issuer: origin,
      audience: env.ACCESS_AUD,
    });
    return {
      email: typeof payload.email === "string" ? payload.email : "unknown",
    };
  } catch {
    throw forbidden("Your Cloudflare Access token isn't valid for this app.");
  }
}

/** Like `requireAdmin`, but answers null instead of refusing the request. */
export async function getAdmin(
  request: Request,
  env: Env,
): Promise<Admin | null> {
  try {
    return await requireAdmin(request, env);
  } catch (error) {
    if (error instanceof Response) return null;
    throw error;
  }
}

/** Ends the Access session for every app on the team domain. */
export const signOutUrl = "/cdn-cgi/access/logout";
