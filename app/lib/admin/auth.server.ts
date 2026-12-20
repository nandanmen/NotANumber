import { redirect } from "react-router";

const COOKIE = "nan_admin";
const SESSION_SECONDS = 60 * 60 * 24 * 30;

/**
 * A single-password admin login. The session cookie is `<expiry>.<hmac>`,
 * signed with ADMIN_PASSWORD, so changing the password signs everyone out.
 * With no ADMIN_PASSWORD set, the admin pages are off.
 */
export function adminEnabled(env: Env): boolean {
  return Boolean(env.ADMIN_PASSWORD);
}

async function sign(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(value),
  );
  return btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

// Workers add `timingSafeEqual` to SubtleCrypto; the DOM types don't know it.
const subtle = crypto.subtle as SubtleCrypto & {
  timingSafeEqual(a: ArrayBufferView, b: ArrayBufferView): boolean;
};

function timingSafeEqual(a: string, b: string): boolean {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  if (left.length !== right.length) return false;
  return subtle.timingSafeEqual(left, right);
}

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("Cookie") ?? "";
  for (const part of header.split(/;\s*/)) {
    const [key, ...rest] = part.split("=");
    if (key === name) return rest.join("=");
  }
  return undefined;
}

export async function isAdmin(request: Request, env: Env): Promise<boolean> {
  const secret = env.ADMIN_PASSWORD;
  if (!secret) return false;
  const cookie = readCookie(request, COOKIE);
  if (!cookie) return false;
  const [expires, signature] = cookie.split(".");
  if (!expires || !signature || Number(expires) < Date.now() / 1000)
    return false;
  return timingSafeEqual(signature, await sign(expires, secret));
}

/** Sends anyone who isn't signed in to the login page. */
export async function requireAdmin(request: Request, env: Env): Promise<void> {
  if (await isAdmin(request, env)) return;
  const url = new URL(request.url);
  throw redirect(`/admin/login?next=${encodeURIComponent(url.pathname)}`);
}

export async function checkPassword(
  password: string,
  env: Env,
): Promise<boolean> {
  const secret = env.ADMIN_PASSWORD;
  if (!secret) return false;
  // Compare digests so the comparison doesn't leak the password's length.
  const digest = async (value: string) =>
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    );
  return subtle.timingSafeEqual(await digest(password), await digest(secret));
}

export async function sessionCookie(
  request: Request,
  env: Env,
): Promise<string> {
  const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  const value = `${expires}.${await sign(expires, env.ADMIN_PASSWORD as string)}`;
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_SECONDS}${secure}`;
}

export function clearSessionCookie(): string {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
