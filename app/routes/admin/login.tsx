import { Form, redirect } from "react-router";
import {
  adminEnabled,
  checkPassword,
  isAdmin,
  sessionCookie,
} from "~/lib/admin/auth.server";
import type { Route } from "./+types/login";

function safeNext(request: Request): string {
  const next = new URL(request.url).searchParams.get("next") ?? "/admin";
  return next.startsWith("/admin") ? next : "/admin";
}

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  if (await isAdmin(request, env)) throw redirect(safeNext(request));
  return { enabled: adminEnabled(env) };
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  if (!(await checkPassword(password, env))) {
    return { error: "That password isn't right." };
  }
  return redirect(safeNext(request), {
    headers: { "Set-Cookie": await sessionCookie(request, env) },
  });
}

export default function Login({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  return (
    <div className="max-w-sm mx-auto px-5 py-24 grid gap-6">
      <h1 className="text-2xl font-medium">Sign in</h1>
      {loaderData.enabled ? (
        <Form method="post" className="grid gap-3">
          <input
            type="password"
            name="password"
            placeholder="Password"
            autoComplete="current-password"
            required
            className="rounded-md border border-gray-7 bg-gray-1 px-3 py-2"
          />
          {actionData?.error ? (
            <p className="text-sm text-red-11">{actionData.error}</p>
          ) : null}
          <button
            type="submit"
            className="rounded-md bg-gray-12 px-3 py-2 text-gray-1 font-medium"
          >
            Sign in
          </button>
        </Form>
      ) : (
        <p className="text-gray-11">
          The admin pages are off. Set the <code>ADMIN_PASSWORD</code> secret to
          turn them on.
        </p>
      )}
    </div>
  );
}
